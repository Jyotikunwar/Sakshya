"use server";

// Manager ko Funding page ko sabai backend yehi ek file ma:
//   getFundingPageData (list herne), addFunding (naya funding halne)
// Types tala chha, page.tsx ma `import type { ... } from "@/app/actions/funding"` garera use hunchha.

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
  donorName: string;
  donorEmail: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  amount: number; // NPR
  dateReceived: string; // "18 Nov 2026"
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentProofFileName: string;
  notes?: string;
  addedBy: string; // "Sita Sharma (Project Manager)"
  status: FundingConfirmationStatus;
  confirmationDate?: string;
  donorResponseText?: string;
};

export type FundingProjectOption = { id: string; code: string; name: string };

export type FundingPageData = {
  records: FundingRecord[];
  projects: FundingProjectOption[];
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
        ...(authUser.email ? [{ email: authUser.email }] : []),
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

function toManagerView(r: ManagerRow): FundingRecord {
  const status = STATUS_LABEL[r.status] ?? "Waiting";
  const responseDate = r.confirmedAt ?? r.disputedAt;

  return {
    id: r.id,
    code: r.referenceNo,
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
  const [rows, projects] = await Promise.all([
    prisma.fundingRecord.findMany({
      where: { project: { organizationId } },
      orderBy: { createdAt: "desc" },
      select: managerSelect,
    }),
    prisma.project.findMany({
      where: { organizationId },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);

  return {
    records: rows.map(toManagerView),
    projects,
    currentUser: { name: user.name ?? user.email, role: roleLabel(user.role) },
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function addFunding(input: NewFundingInput): Promise<AddFundingResult> {
  const { user, organizationId } = await requireManager();

  // ---------- validation (server ma pheri check) ----------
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

  // Project afnai organization ko ho ki hoina
  const project = await prisma.project.findFirst({
    where: { id: String(input.projectId ?? ""), organizationId },
    select: { id: true, name: true },
  });
  if (!project) return { ok: false, error: "Project not found." };

  // ---------- save ----------
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const row = await prisma.$transaction(async (tx) => {
        // Same email ko donor pahile nai chha bhane tyehi use garne
        let donor = await tx.donor.findFirst({
          where: { email: { equals: donorEmail, mode: "insensitive" } },
        });
        if (!donor) {
          donor = await tx.donor.create({
            data: { type: "ORGANIZATION", name: donorName, email: donorEmail },
          });
        }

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
            amount,
            currency: "NPR",
            receivedDate: received,
            description: notes || null,
            status: "WAITING",
            paymentMethod: method,
            paymentReference: reference || null,
            paymentProofName: proofName || null,
          },
          select: managerSelect,
        });

        // Donor ko account chha bhane notification (donor le login garera confirm garchha)
        const donorUser = await tx.donorUser.findUnique({
          where: { donorId: donor.id },
          select: { userId: true },
        });
        if (donorUser) {
          await tx.notification.create({
            data: {
              userId: donorUser.userId,
              type: "FUNDING",
              title: "New funding record to confirm",
              message: `${project.name}: NPR ${amount.toLocaleString("en-IN")} has been recorded. Please confirm or dispute it.`,
            },
          });
        }

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "CREATE",
            module: "FUNDING",
            recordId: created.id,
            details: `${referenceNo} · ${donor.name} · NPR ${amount}`,
          },
        });

        return created;
      });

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