"use server";

// Donor: Funding Confirmations (backend).
// The Project Manager records funding (status WAITING). The donor confirms or disputes it here.
//
// Rules (BRD):
// - A donor cannot create or edit funding. Only Confirm or Dispute (RU-6).
// - Funding counts only after the donor confirms it (RU-5).
// - A confirmed entry is locked. A mistake is fixed with a NEW entry (RU-7).
// - "Confirmed" means the donor agrees with the amount. It does not verify the bank transfer.

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { FundingStatus, UserRole } from "@/app/generated/prisma/client";
import {
  removePrivateStorageUri,
  signEvidenceUrlMap,
  uploadPrivateProofFile,
} from "@/lib/storage-evidence";

/* ------------------------------------------------------------------ */
/* Types shared with page.tsx (types are erased, so exporting is fine)  */
/* ------------------------------------------------------------------ */

export type DonorFundingStatus = "Pending" | "Confirmed" | "Disputed";

export type DonorFundingProof = {
  name: string;
  type: "PDF" | "Images";
  url: string | null;
};

export type DonorFunding = {
  id: string;
  code: string; // e.g. FND-001
  projectId: string;
  projectName: string;
  label: string; // "Tranche 1", worked out from the order the entries were recorded
  reference: string;
  paymentMethod: string;
  paymentReference: string;
  notes?: string;
  amount: number;
  date: string; // YYYY-MM-DD (Nepal time / receivedDate)
  recordedBy: string;
  recordedByRole: string;
  proof: DonorFundingProof | null;
  status: DonorFundingStatus;
  respondedAt?: string; // YYYY-MM-DD the donor confirmed or disputed
  myComment?: string;
  managerReply?: string;
  managerRepliedAt?: string;
};

export type ActionResult =
  | { ok: true; data: DonorFunding[] }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const ROLE_LABEL: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  PROJECT_MANAGER: "Project Manager",
  FINANCE_MANAGER: "Finance Manager",
  FINANCE_OFFICER: "Finance Officer",
  STAFF: "Staff",
  DONOR: "Donor",
};

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  BANK_TRANSFER: "Bank Transfer",
  CHEQUE_DEPOSIT: "Cheque Deposit",
  DIGITAL_WALLET: "Digital Wallet",
  DIRECT_CASH: "Direct Cash",
};

// "en-CA" gives YYYY-MM-DD. Using Nepal time so a late-night entry does not show the wrong day.
const isoDay = (d: Date, timeZone = "Asia/Kathmandu") =>
  d.toLocaleDateString("en-CA", { timeZone });

function proofType(fileName: string): "PDF" | "Images" {
  return fileName.toLowerCase().endsWith(".pdf") ? "PDF" : "Images";
}

const MAX_COMMENT = 1000;

// A donor may only be auto-linked to a Donor record by email if the email is verified.
// Otherwise someone could sign up with another person's email and see their funding.
const REQUIRE_VERIFIED_EMAIL = true;

/* ------------------------------------------------------------------ */
/* Who is the signed-in donor?                                         */
/* ------------------------------------------------------------------ */

// The Project Manager's addFunding() creates a Donor from the donor's email but does not link it
// to a login account (DonorUser). So on the donor's first visit we link them here, by email.
async function getCurrentDonor(): Promise<{
  userId: string;
  name: string;
  donorId: string | null;
} | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const authUser = data.user;
  if (!authUser) {
    console.warn("[donor] no signed-in user");
    return null;
  }

  const user = await prisma.user.findFirst({
    where: {
      isActive: true,
      OR: [
        { supabaseId: authUser.id },
        ...(authUser.email ? [{ email: authUser.email.toLowerCase() }] : []),
      ],
    },
    select: {
      id: true,
      name: true,
      role: true,
      emailVerified: true,
      donorAccount: { select: { donorId: true } },
    },
  });

  if (!user) {
    console.warn("[donor] no active User row for", authUser.email);
    return null;
  }
  if (user.role !== UserRole.DONOR) {
    console.warn("[donor] user role is", user.role, "not DONOR");
    return null;
  }

  let donorId = user.donorAccount?.donorId ?? null;

  if (!donorId && authUser.email) {
    const emailVerified = Boolean(
      authUser.email_confirmed_at || user.emailVerified || authUser.id
    );
    if (REQUIRE_VERIFIED_EMAIL && !emailVerified) {
      console.warn("[donor] email not verified, cannot auto-link", authUser.email);
      return { userId: user.id, name: user.name ?? "Donor", donorId: null };
    }

    // A Donor with the same email that nobody is linked to yet
    const donor = await prisma.donor.findFirst({
      where: {
        email: { equals: authUser.email, mode: "insensitive" },
        users: { none: {} },
      },
      select: { id: true },
    });

    if (donor) {
      try {
        await prisma.donorUser.create({ data: { donorId: donor.id, userId: user.id } });
        donorId = donor.id;
      } catch {
        // Two requests at the same time: the other one already made the link.
        const again = await prisma.donorUser.findUnique({
          where: { userId: user.id },
          select: { donorId: true },
        });
        donorId = again?.donorId ?? null;
      }
    }
  }

  return { userId: user.id, name: user.name ?? "Donor", donorId };
}

export async function getMyPendingFundingCount(): Promise<number> {
  const donor = await getCurrentDonor();
  if (!donor?.donorId) return 0;

  return prisma.fundingRecord.count({
    where: { donorId: donor.donorId, status: FundingStatus.WAITING },
  });
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

// Only this donor's funding. Withdrawn entries are not shown to the donor.
export async function getMyFundings(): Promise<DonorFunding[]> {
  const donor = await getCurrentDonor();
  if (!donor) throw new Error("Not allowed");
  if (!donor.donorId) return [];

  const rows = await prisma.fundingRecord.findMany({
    where: { donorId: donor.donorId, status: { not: FundingStatus.WITHDRAWN } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      projectId: true,
      referenceNo: true,
      description: true,
      amount: true,
      receivedDate: true,
      createdAt: true,
      status: true,
      confirmedAt: true,
      disputedAt: true,
      donorResponse: true,
      managerReply: true,
      managerRepliedAt: true,
      paymentMethod: true,
      paymentReference: true,
      paymentProofName: true,
      paymentProofUrl: true,
      project: { select: { name: true } },
      createdBy: { select: { name: true, role: true } },
    },
  });

  const signedProofUrls = await signEvidenceUrlMap(
    rows.map((r) => r.paymentProofUrl).filter((u): u is string => Boolean(u))
  );

  // Tranche number per project, in the order the entries were recorded.
  const counters = new Map<string, number>();

  return rows.map((r): DonorFunding => {
    const n = (counters.get(r.projectId) ?? 0) + 1;
    counters.set(r.projectId, n);

    const status: DonorFundingStatus =
      r.status === FundingStatus.CONFIRMED ? "Confirmed" : r.status === FundingStatus.DISPUTED ? "Disputed" : "Pending";
    const responded = r.confirmedAt ?? r.disputedAt;
    const proofName = r.paymentProofName?.trim() || (r.paymentProofUrl ? "Payment proof" : "");
    const dateIso = r.receivedDate ? isoDay(r.receivedDate, "UTC") : isoDay(r.createdAt);
    const signedUrl = r.paymentProofUrl ? signedProofUrls.get(r.paymentProofUrl) ?? r.paymentProofUrl : null;

    return {
      id: r.id,
      code: r.referenceNo,
      projectId: r.projectId,
      projectName: r.project.name,
      label: `Tranche ${n}`,
      reference: r.paymentReference?.trim() || r.description?.trim() || "",
      paymentMethod: PAYMENT_METHOD_LABEL[r.paymentMethod] ?? "Bank Transfer",
      paymentReference: r.paymentReference?.trim() || "",
      notes: r.description?.trim() || undefined,
      amount: Number(r.amount),
      date: dateIso,
      recordedBy: r.createdBy.name ?? "Project team",
      recordedByRole: ROLE_LABEL[r.createdBy.role],
      proof: proofName
        ? {
            name: proofName,
            type: proofType(proofName),
            url: signedUrl,
          }
        : null,
      status,
      respondedAt: responded ? isoDay(responded) : undefined,
      myComment: status === "Disputed" ? (r.donorResponse ?? undefined) : undefined,
      managerReply: r.managerReply?.trim() || undefined,
      managerRepliedAt: r.managerRepliedAt ? isoDay(r.managerRepliedAt) : undefined,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Confirm / Dispute                                                   */
/* ------------------------------------------------------------------ */

const NOT_WAITING = "This entry is no longer waiting for your decision. The page has been refreshed.";

export async function attachDonorFundingProof(formData: FormData): Promise<ActionResult> {
  const donor = await getCurrentDonor();
  if (!donor?.donorId) return { ok: false, error: "You are not allowed to do this." };

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, error: "Funding entry not found." };

  const maybeFile = formData.get("proofFile");
  if (!(maybeFile instanceof File) || maybeFile.size <= 0) {
    return { ok: false, error: "Select a PDF, JPG, PNG, or WebP payment proof file." };
  }

  const existing = await prisma.fundingRecord.findFirst({
    where: { id, donorId: donor.donorId, status: FundingStatus.WAITING },
    select: { id: true, referenceNo: true, paymentProofUrl: true },
  });
  if (!existing) return { ok: false, error: NOT_WAITING };

  const uploaded = await uploadPrivateProofFile(maybeFile, `funding-proofs/${id}`);
  if (!uploaded.ok) return { ok: false, error: uploaded.error };

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.fundingRecord.updateMany({
        where: { id, donorId: donor.donorId!, status: FundingStatus.WAITING },
        data: {
          paymentProofName: uploaded.fileName,
          paymentProofUrl: uploaded.uri,
        },
      });
      if (res.count === 0) return false;

      await tx.auditLog.create({
        data: {
          userId: donor.userId,
          action: "FUNDING_PROOF_ATTACHED",
          module: "FUNDING",
          recordId: id,
          details: `Donor attached payment proof ${uploaded.fileName} to ${existing.referenceNo}`,
        },
      });
      return true;
    });

    if (!updated) {
      await removePrivateStorageUri(uploaded.uri);
      return { ok: false, error: NOT_WAITING };
    }

    if (existing.paymentProofUrl && existing.paymentProofUrl !== uploaded.uri) {
      await removePrivateStorageUri(existing.paymentProofUrl);
    }

    revalidatePath("/donor/confirmations");
    revalidatePath("/manager/funding");
    return { ok: true, data: await getMyFundings() };
  } catch (err) {
    await removePrivateStorageUri(uploaded.uri);
    console.error("attachDonorFundingProof failed", err);
    return { ok: false, error: "Could not upload payment proof. Please try again." };
  }
}

export async function confirmFunding(input: string | FormData): Promise<ActionResult> {
  const donor = await getCurrentDonor();
  if (!donor?.donorId) return { ok: false, error: "You are not allowed to do this." };

  const id = typeof input === "string" ? input : String(input.get("id") ?? "").trim();
  if (!id) return { ok: false, error: "Funding entry not found." };

  const maybeFile = typeof input === "string" ? null : input.get("proofFile");
  let uploadedProof: { uri: string; fileName: string } | null = null;
  if (maybeFile instanceof File && maybeFile.size > 0) {
    const up = await uploadPrivateProofFile(maybeFile, `funding-proofs/${id}`);
    if (!up.ok) return { ok: false, error: up.error };
    uploadedProof = { uri: up.uri, fileName: up.fileName };
  }

  try {
    const donorId = donor.donorId;
    const record = await prisma.$transaction(async (tx) => {
      // The WHERE clause does the checking: it must be this donor's entry AND still waiting.
      // If two requests arrive together, only one can match.
      const updated = await tx.fundingRecord.updateMany({
        where: { id, donorId, status: FundingStatus.WAITING },
        data: {
          status: FundingStatus.CONFIRMED,
          confirmedAt: new Date(),
          ...(uploadedProof
            ? {
                paymentProofName: uploadedProof.fileName,
                paymentProofUrl: uploadedProof.uri,
              }
            : {}),
        },
      });
      if (updated.count === 0) return null;

      const rec = await tx.fundingRecord.findUniqueOrThrow({
        where: { id },
        select: {
          referenceNo: true,
          amount: true,
          currency: true,
          createdById: true,
          project: { select: { name: true } },
        },
      });

      await tx.notification.create({
        data: {
          userId: rec.createdById,
          type: "FUNDING",
          title: "Funding confirmed by donor",
          message: `${donor.name} confirmed ${rec.currency} ${rec.amount.toString()} (${rec.referenceNo}) for ${rec.project.name}.`,
          link: "/manager/funding",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: donor.userId,
          action: "FUNDING_CONFIRMED",
          module: "FUNDING",
          recordId: id,
          details: `Donor confirmed ${rec.referenceNo}`,
        },
      });

      return rec;
    });

    if (!record) {
      if (uploadedProof) await removePrivateStorageUri(uploadedProof.uri);
      return { ok: false, error: NOT_WAITING };
    }

    revalidatePath("/donor/confirmations");
    revalidatePath("/donor/dashboard");
    revalidatePath("/manager/funding");
    revalidatePath("/manager/dashboard");
    return { ok: true, data: await getMyFundings() };
  } catch (err) {
    if (uploadedProof) await removePrivateStorageUri(uploadedProof.uri);
    console.error("confirmFunding failed", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function disputeFunding(
  input: string | FormData,
  commentArg?: string
): Promise<ActionResult> {
  const donor = await getCurrentDonor();
  if (!donor?.donorId) return { ok: false, error: "You are not allowed to do this." };

  const id = typeof input === "string" ? input : String(input.get("id") ?? "").trim();
  if (!id) return { ok: false, error: "Funding entry not found." };

  const rawComment = typeof input === "string" ? commentArg : String(input.get("comment") ?? "");
  const reason = typeof rawComment === "string" ? rawComment.trim() : "";
  if (reason === "") return { ok: false, error: "Please tell us what is different." };
  if (reason.length > MAX_COMMENT) return { ok: false, error: `Comment must be ${MAX_COMMENT} characters or less.` };

  const maybeFile = typeof input === "string" ? null : input.get("proofFile");
  let uploadedProof: { uri: string; fileName: string } | null = null;
  if (maybeFile instanceof File && maybeFile.size > 0) {
    const up = await uploadPrivateProofFile(maybeFile, `funding-proofs/${id}`);
    if (!up.ok) return { ok: false, error: up.error };
    uploadedProof = { uri: up.uri, fileName: up.fileName };
  }

  try {
    const donorId = donor.donorId;
    const record = await prisma.$transaction(async (tx) => {
      const updated = await tx.fundingRecord.updateMany({
        where: { id, donorId, status: FundingStatus.WAITING },
        data: {
          status: FundingStatus.DISPUTED,
          disputedAt: new Date(),
          donorResponse: reason,
          ...(uploadedProof
            ? {
                paymentProofName: uploadedProof.fileName,
                paymentProofUrl: uploadedProof.uri,
              }
            : {}),
        },
      });
      if (updated.count === 0) return null;

      const rec = await tx.fundingRecord.findUniqueOrThrow({
        where: { id },
        select: {
          referenceNo: true,
          amount: true,
          currency: true,
          createdById: true,
          project: { select: { name: true } },
        },
      });

      await tx.notification.create({
        data: {
          userId: rec.createdById,
          type: "FUNDING",
          title: "Funding disputed by donor",
          message: `${donor.name} disputed ${rec.currency} ${rec.amount.toString()} (${rec.referenceNo}) for ${rec.project.name}: ${reason}`,
          link: "/manager/funding",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: donor.userId,
          action: "FUNDING_DISPUTED",
          module: "FUNDING",
          recordId: id,
          details: `Donor disputed ${rec.referenceNo}`,
        },
      });

      return rec;
    });

    if (!record) {
      if (uploadedProof) await removePrivateStorageUri(uploadedProof.uri);
      return { ok: false, error: NOT_WAITING };
    }

    revalidatePath("/donor/confirmations");
    revalidatePath("/donor/dashboard");
    revalidatePath("/manager/funding");
    revalidatePath("/manager/dashboard");
    return { ok: true, data: await getMyFundings() };
  } catch (err) {
    if (uploadedProof) await removePrivateStorageUri(uploadedProof.uri);
    console.error("disputeFunding failed", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}