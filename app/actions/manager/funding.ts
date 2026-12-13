"use server";

// Manager ko Funding page ko sabai backend yehi ek file ma:
//   getFundingPageData (list herne), addFunding (naya funding halne)
// Types tala chha, page.tsx ma `import type { ... } from "@/app/actions/funding"` garera use hunchha.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

/* ================================================================== */
/* Types                                                              */
/* ================================================================== */

export type FundingConfirmationStatus = "Confirmed" | "Waiting" | "Disputed" | "Withdrawn";

export type PaymentMethod =
  | "Bank Transfer"
  | "Cheque Deposit"
  | "Digital Wallet"
  | "Direct Cash";

export type FundingRecord = {
  id: string;
  code: string; // FND-001
  trancheLabel?: string; // Tranche 1
  donorName: string;
  donorEmail: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  amount: number; // NPR
  dateReceived: string; // "18 Nov 2026"
  dateReceivedIso: string; // "2026-11-18"
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentProofFileName: string;
  notes?: string;
  addedBy: string; // "Project Manager"
  status: FundingConfirmationStatus;
  confirmationDate?: string;
  donorResponseText?: string;
};

export type FundingProjectOption = { id: string; code: string; name: string };
export type FundingDonorOption = { name: string; email: string };

export type FundingPageData = {
  records: FundingRecord[];
  projects: FundingProjectOption[];
  donors: FundingDonorOption[];
  currentUser: { name: string; role: string };
};

export type NewFundingInput = {
  projectId: string;
  donorName: string;
  donorEmail: string;
  amount: number;
  dateReceived: string; // yyyy-mm-dd
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentProofFileName: string;
  notes: string;
};

export type AddFundingResult =
  | { ok: true; record: FundingRecord }
  | { ok: false; error: string };

export type DeleteFundingResult =
  | { ok: true }
  | { ok: false; error: string };

/* ================================================================== */
/* Shared helpers (private)                                           */
/* ================================================================== */

// Kun role le manager-side funding herna/halna paune. BRD anusar milaunus.
const FUNDING_ROLES: readonly string[] = [
  "PROJECT_MANAGER",
  "FINANCE_MANAGER",
  "FINANCE_OFFICER",
];

type MethodDb = "BANK_TRANSFER" | "CHEQUE_DEPOSIT" | "DIGITAL_WALLET" | "DIRECT_CASH";

const STATUS_LABEL: Record<string, FundingConfirmationStatus> = {
  WAITING: "Waiting",
  CONFIRMED: "Confirmed",
  DISPUTED: "Disputed",
  WITHDRAWN: "Withdrawn",
};

const METHOD_LABEL: Record<string, PaymentMethod> = {
  BANK_TRANSFER: "Bank Transfer",
  CHEQUE_DEPOSIT: "Cheque Deposit",
  DIGITAL_WALLET: "Digital Wallet",
  DIRECT_CASH: "Direct Cash",
};

const METHOD_DB: Record<PaymentMethod, MethodDb> = {
  "Bank Transfer": "BANK_TRANSFER",
  "Cheque Deposit": "CHEQUE_DEPOSIT",
  "Digital Wallet": "DIGITAL_WALLET",
  "Direct Cash": "DIRECT_CASH",
};

function roleLabel(role: string) {
  return role
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

function fmtDate(d: Date, timeZone: string) {
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone,
  });
}

function isoDate(d: Date, timeZone: string) {
  return d.toLocaleDateString("en-CA", { timeZone });
}

/* ---------------- login / role check ---------------- */

async function requireManager() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser(); // getSession() haina, getUser() use garne

  if (!authUser) redirect("/login");

  const user = await prisma.user.findFirst({
    where: {
      isActive: true,
      OR: [
        { supabaseId: authUser.id },
        ...(authUser.email ? [{ email: authUser.email.toLowerCase() }] : []),
      ],
    },
    select: { id: true, name: true, email: true, role: true, organizationId: true },
  });

  if (!user) redirect("/login");

  if (!FUNDING_ROLES.includes(user.role)) {
    throw new Error("Tapai lai yo page herne/garne anumati chhaina.");
  }
  if (!user.organizationId) {
    throw new Error("Tapai ko account kunai organization sanga jodiyeko chhaina.");
  }
  return { user, organizationId: user.organizationId };
}

/* ================================================================== */
/* Read + write                                                      */
/* ================================================================== */

const managerSelect = {
  id: true,
  referenceNo: true,
  amount: true,
  receivedDate: true,
  description: true,
  status: true,
  donorResponse: true,
  confirmedAt: true,
  disputedAt: true,
  createdAt: true,
  paymentMethod: true,
  paymentReference: true,
  paymentProofName: true,
  donor: { select: { name: true, email: true } },
  project: { select: { id: true, code: true, name: true } },
  createdBy: { select: { name: true, role: true } },
} as const;

type ManagerRow = {
  id: string;
  referenceNo: string;
  amount: { toNumber(): number };
  receivedDate: Date | null;
  description: string | null;
  status: string;
  donorResponse: string | null;
  confirmedAt: Date | null;
  disputedAt: Date | null;
  createdAt: Date;
  paymentMethod: string;
  paymentReference: string | null;
  paymentProofName: string | null;
  donor: { name: string; email: string | null };
  project: { id: string; code: string; name: string };
  createdBy: { name: string | null; role: string };
};

function managerResponseText(status: FundingConfirmationStatus, response: string | null) {
  switch (status) {
    case "Confirmed":
      return response ?? "Confirmed by donor";
    case "Disputed":
      return response ?? "Donor reported an issue";
    case "Withdrawn":
      return "Funding withdrawn";
    default:
      return "Not received yet";
  }
}

function toManagerView(r: ManagerRow, trancheLabel?: string): FundingRecord {
  const status = STATUS_LABEL[r.status] ?? "Waiting";
  const responseDate = r.confirmedAt ?? r.disputedAt;

  return {
    id: r.id,
    code: r.referenceNo,
    trancheLabel,
    donorName: r.donor.name,
    donorEmail: r.donor.email ?? "",
    projectId: r.project.id,
    projectName: r.project.name,
    projectCode: r.project.code,
    amount: r.amount.toNumber(),
    // receivedDate date-only (UTC midnight) ho, createdAt chai timestamp
    dateReceived: r.receivedDate
      ? fmtDate(r.receivedDate, "UTC")
      : fmtDate(r.createdAt, "Asia/Kathmandu"),
    dateReceivedIso: r.receivedDate
      ? isoDate(r.receivedDate, "UTC")
      : isoDate(r.createdAt, "Asia/Kathmandu"),
    paymentMethod: METHOD_LABEL[r.paymentMethod] ?? "Bank Transfer",
    paymentReference: r.paymentReference ?? "",
    paymentProofFileName: r.paymentProofName ?? "",
    notes: r.description ?? undefined,
    addedBy: `${r.createdBy.name ?? "Unknown"} (${roleLabel(r.createdBy.role)})`,
    status,
    confirmationDate: responseDate ? fmtDate(responseDate, "Asia/Kathmandu") : undefined,
    donorResponseText: managerResponseText(status, r.donorResponse),
  };
}

export async function getFundingPageData(): Promise<FundingPageData> {
  const { user, organizationId } = await requireManager();

  // Prisma le Supabase RLS bypass garchha, so organizationId filter nabhulne.
  const [rows, projects, registeredDonorUsers, existingDonors] = await Promise.all([
    prisma.fundingRecord.findMany({
      where: { project: { organizationId } },
      orderBy: { createdAt: "asc" },
      select: managerSelect,
    }),
    prisma.project.findMany({
      where: { organizationId },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
    prisma.user.findMany({
      where: { role: "DONOR", isActive: true },
      orderBy: { name: "asc" },
      select: { name: true, email: true },
    }),
    prisma.donor.findMany({
      where: { email: { not: null } },
      orderBy: { name: "asc" },
      select: { name: true, email: true },
    }),
  ]);

  const donorMap = new Map<string, FundingDonorOption>();
  for (const d of [...registeredDonorUsers, ...existingDonors]) {
    const email = d.email?.trim().toLowerCase();
    if (!email) continue;
    if (!donorMap.has(email)) {
      donorMap.set(email, { name: d.name?.trim() || email.split("@")[0], email });
    }
  }

  // Match tranche numbering per project (oldest non-withdrawn first) with Donor Confirmations.
  const counters = new Map<string, number>();
  const recordsAsc = rows.map((r) => {
    let trancheLabel: string | undefined;
    if (r.status !== "WITHDRAWN") {
      const n = (counters.get(r.project.id) ?? 0) + 1;
      counters.set(r.project.id, n);
      trancheLabel = `Tranche ${n}`;
    }
    return toManagerView(r, trancheLabel);
  });

  return {
    records: recordsAsc.reverse(),
    projects,
    donors: Array.from(donorMap.values()),
    currentUser: { name: user.name ?? user.email, role: roleLabel(user.role) },
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ValidatedFundingInput = {
  projectId: string;
  donorName: string;
  donorEmail: string;
  amount: number;
  received: Date;
  method: MethodDb;
  reference: string;
  proofName: string;
  notes: string;
};

function validateFundingInput(
  input: NewFundingInput
): { ok: true; data: ValidatedFundingInput } | { ok: false; error: string } {
  const donorName = String(input.donorName ?? "").trim();
  const donorEmail = String(input.donorEmail ?? "").trim().toLowerCase();
  const reference = String(input.paymentReference ?? "").trim();
  const proofName = String(input.paymentProofFileName ?? "").trim();
  const notes = String(input.notes ?? "").trim();
  const amount = Math.round(Number(input.amount) * 100) / 100;
  const method = METHOD_DB[input.paymentMethod];
  const received = new Date(`${input.dateReceived}T00:00:00.000Z`);

  if (!donorName) return { ok: false, error: "Donor name is required." };
  if (donorName.length > 120) return { ok: false, error: "Donor name is too long." };
  if (!EMAIL_RE.test(donorEmail)) return { ok: false, error: "Enter a valid donor email." };
  if (!Number.isFinite(amount) || amount <= 0 || amount >= 1e12) {
    return { ok: false, error: "Amount received must be greater than 0." };
  }
  if (!method) return { ok: false, error: "Select a valid payment method." };
  if (Number.isNaN(received.getTime())) {
    return { ok: false, error: "Date received is required." };
  }
  if (received.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    return { ok: false, error: "Date received cannot be in the future." };
  }
  if (reference.length > 100 || proofName.length > 200 || notes.length > 1000) {
    return { ok: false, error: "One of the fields is too long." };
  }

  return {
    ok: true,
    data: {
      projectId: String(input.projectId ?? ""),
      donorName,
      donorEmail,
      amount,
      received,
      method,
      reference,
      proofName,
      notes,
    },
  };
}

type FundingTx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function resolveDonorAndNotify(
  tx: FundingTx,
  params: {
    donorName: string;
    donorEmail: string;
    projectName: string;
    amount: number;
    notificationTitle: string;
    notificationVerb: string;
    updateNameIfExisting?: boolean;
  }
) {
  let donor = await tx.donor.findFirst({
    where: { email: { equals: params.donorEmail, mode: "insensitive" } },
  });
  if (!donor) {
    donor = await tx.donor.create({
      data: { type: "ORGANIZATION", name: params.donorName, email: params.donorEmail },
    });
  } else if (params.updateNameIfExisting && donor.name !== params.donorName) {
    donor = await tx.donor.update({
      where: { id: donor.id },
      data: { name: params.donorName },
    });
  }

  let donorUser = await tx.donorUser.findUnique({
    where: { donorId: donor.id },
    select: { userId: true },
  });
  if (!donorUser) {
    const matchingUser = await tx.user.findFirst({
      where: {
        email: { equals: params.donorEmail, mode: "insensitive" },
        role: "DONOR",
        isActive: true,
      },
      select: { id: true, donorAccount: { select: { id: true } } },
    });
    if (matchingUser && !matchingUser.donorAccount) {
      donorUser = await tx.donorUser.create({
        data: { donorId: donor.id, userId: matchingUser.id },
        select: { userId: true },
      });
    }
  }
  if (donorUser) {
    await tx.notification.create({
      data: {
        userId: donorUser.userId,
        type: "FUNDING",
        title: params.notificationTitle,
        message: `${params.projectName}: NPR ${params.amount.toLocaleString("en-IN")} has been ${params.notificationVerb}. Please approve or reject it.`,
        link: "/donor/confirmations",
      },
    });
  }

  return donor;
}

function revalidateFundingPaths() {
  revalidatePath("/manager/funding");
  revalidatePath("/manager/dashboard");
  revalidatePath("/donor/confirmations");
  revalidatePath("/donor/dashboard");
}

export async function addFunding(input: NewFundingInput): Promise<AddFundingResult> {
  const { user, organizationId } = await requireManager();

  const parsed = validateFundingInput(input);
  if (!parsed.ok) return parsed;
  const data = parsed.data;

  // Project afnai organization ko ho ki hoina
  const project = await prisma.project.findFirst({
    where: { id: data.projectId, organizationId },
    select: { id: true, name: true },
  });
  if (!project) return { ok: false, error: "Project not found." };

  // ---------- save ----------
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const row = await prisma.$transaction(async (tx) => {
        const donor = await resolveDonorAndNotify(tx, {
          donorName: data.donorName,
          donorEmail: data.donorEmail,
          projectName: project.name,
          amount: data.amount,
          notificationTitle: "New funding record to confirm",
          notificationVerb: "recorded",
        });

        // referenceNo: FND-001, FND-002 ... (unique, collision bhae retry)
        const latest = await tx.fundingRecord.findFirst({
          orderBy: { createdAt: "desc" },
          select: { referenceNo: true },
        });
        const lastNo = Number(latest?.referenceNo.match(/^FND-(\d+)$/)?.[1] ?? 0);
        const referenceNo = `FND-${String(lastNo + 1 + attempt).padStart(3, "0")}`;

        const created = await tx.fundingRecord.create({
          data: {
            projectId: project.id,
            donorId: donor.id,
            createdById: user.id,
            referenceNo,
            amount: data.amount,
            currency: "NPR",
            receivedDate: data.received,
            description: data.notes || null,
            status: "WAITING",
            paymentMethod: data.method,
            paymentReference: data.reference || null,
            paymentProofName: data.proofName || null,
          },
          select: managerSelect,
        });

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "CREATE",
            module: "FUNDING",
            recordId: created.id,
            details: `${referenceNo} · ${donor.name} · NPR ${data.amount}`,
          },
        });

        return created;
      });

      revalidateFundingPaths();

      return { ok: true, record: toManagerView(row) };
    } catch (e) {
      lastError = e;
      // P2002 = unique constraint (referenceNo collision) -> feri prayas
      if ((e as { code?: string }).code !== "P2002") break;
    }
  }

  console.error("addFunding failed:", lastError);
  return { ok: false, error: "Could not save the funding record. Please try again." };
}

export async function updateFunding(
  id: string,
  input: NewFundingInput
): Promise<AddFundingResult> {
  const { user, organizationId } = await requireManager();

  const parsed = validateFundingInput(input);
  if (!parsed.ok) return parsed;
  const data = parsed.data;

  const existing = await prisma.fundingRecord.findFirst({
    where: { id, project: { organizationId } },
    select: { id: true, referenceNo: true, status: true },
  });
  if (!existing) return { ok: false, error: "Funding record not found." };
  if (existing.status === "CONFIRMED") {
    return {
      ok: false,
      error: "Confirmed funding records cannot be edited.",
    };
  }

  const project = await prisma.project.findFirst({
    where: { id: data.projectId, organizationId },
    select: { id: true, name: true },
  });
  if (!project) return { ok: false, error: "Project not found." };

  try {
    const row = await prisma.$transaction(async (tx) => {
      const donor = await resolveDonorAndNotify(tx, {
        donorName: data.donorName,
        donorEmail: data.donorEmail,
        projectName: project.name,
        amount: data.amount,
        notificationTitle: "Funding record updated to confirm",
        notificationVerb: "updated",
        updateNameIfExisting: true,
      });

      const updated = await tx.fundingRecord.update({
        where: { id: existing.id },
        data: {
          projectId: project.id,
          donorId: donor.id,
          amount: data.amount,
          receivedDate: data.received,
          description: data.notes || null,
          paymentMethod: data.method,
          paymentReference: data.reference || null,
          paymentProofName: data.proofName || null,
          status: "WAITING",
          disputedAt: null,
          donorResponse: null,
        },
        select: managerSelect,
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "UPDATE",
          module: "FUNDING",
          recordId: updated.id,
          details: `${existing.referenceNo} · ${donor.name} · NPR ${data.amount}`,
        },
      });

      return updated;
    });

    revalidateFundingPaths();
    return { ok: true, record: toManagerView(row) };
  } catch (e) {
    console.error("updateFunding failed:", e);
    return { ok: false, error: "Could not update the funding record. Please try again." };
  }
}

export async function deleteFunding(id: string): Promise<DeleteFundingResult> {
  const { user, organizationId } = await requireManager();

  const existing = await prisma.fundingRecord.findFirst({
    where: { id, project: { organizationId } },
    select: {
      id: true,
      referenceNo: true,
      amount: true,
      status: true,
      donor: { select: { name: true } },
    },
  });
  if (!existing) return { ok: false, error: "Funding record not found." };
  if (existing.status === "CONFIRMED") {
    return {
      ok: false,
      error: "Confirmed funding records cannot be deleted.",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.fundingRecord.delete({ where: { id: existing.id } });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "DELETE",
          module: "FUNDING",
          recordId: existing.id,
          details: `${existing.referenceNo} · ${existing.donor.name} · NPR ${existing.amount.toString()}`,
        },
      });
    });

    revalidateFundingPaths();
    return { ok: true };
  } catch (e) {
    console.error("deleteFunding failed:", e);
    return { ok: false, error: "Could not delete the funding record. Please try again." };
  }
}