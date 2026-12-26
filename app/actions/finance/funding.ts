"use server";

import { prisma } from "@/lib/prisma";
import { requireFinanceUser } from "@/lib/auth";
import { FundingStatus, PaymentMethod } from "@/app/generated/prisma/client";

export type FinanceFundingStatus =
  | "Confirmed"
  | "Awaiting Confirmation"
  | "Disputed"
  | "Withdrawn";

export type FinanceFundingRecord = {
  id: string;
  referenceNo: string;
  projectId: string;
  projectCode: string;
  project: string;
  donor: string;
  amount: number;
  date: string;
  paymentMethod: string;
  transactionReference: string;
  status: FinanceFundingStatus;
  recordedBy: string;
  donorConfirmationDate?: string;
  receipt?: string;
  receiptUrl?: string | null;
  disputeReason?: string;
  notes?: string;
};

export type FinanceFundingProject = {
  id: string;
  code: string;
  name: string;
  budget: number;
  recorded: number;
  confirmed: number;
  awaiting: number;
  disputed: number;
};

export type FinanceFundingPageData = {
  records: FinanceFundingRecord[];
  projects: FinanceFundingProject[];
  totals: {
    recorded: number;
    confirmed: number;
    awaiting: number;
    disputed: number;
  };
};

export type ActionResult<T = FinanceFundingPageData> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

const METHOD_LABEL: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "Bank Transfer",
  CHEQUE_DEPOSIT: "Cheque",
  DIGITAL_WALLET: "Digital Wallet",
  DIRECT_CASH: "Direct Cash",
};

function mapStatus(s: FundingStatus): FinanceFundingStatus {
  if (s === "CONFIRMED") return "Confirmed";
  if (s === "DISPUTED") return "Disputed";
  if (s === "WITHDRAWN") return "Withdrawn";
  return "Awaiting Confirmation";
}

export async function getFinanceFundingData(): Promise<ActionResult> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer.",
      };
    }

    const [projectRows, fundingRows] = await Promise.all([
      prisma.project.findMany({
        where: {
          organizationId: me.organizationId,
          organization: { status: "APPROVED" },
          status: { not: "CANCELLED" },
        },
        orderBy: { code: "asc" },
        select: {
          id: true,
          code: true,
          name: true,
          budget: true,
        },
      }),
      prisma.fundingRecord.findMany({
        where: {
          project: {
            organizationId: me.organizationId,
            organization: { status: "APPROVED" },
            status: { not: "CANCELLED" },
          },
        },
        orderBy: [{ receivedDate: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          referenceNo: true,
          projectId: true,
          amount: true,
          receivedDate: true,
          createdAt: true,
          description: true,
          status: true,
          paymentMethod: true,
          paymentReference: true,
          paymentProofName: true,
          paymentProofUrl: true,
          donorResponse: true,
          confirmedAt: true,
          project: { select: { code: true, name: true } },
          donor: { select: { name: true, organizationName: true } },
          createdBy: { select: { name: true, email: true } },
        },
      }),
    ]);

    const records: FinanceFundingRecord[] = fundingRows.map((r) => {
      const donorLabel =
        r.donor.organizationName?.trim() || r.donor.name?.trim() || "Donor";
      return {
        id: r.referenceNo,
        referenceNo: r.referenceNo,
        projectId: r.projectId,
        projectCode: r.project.code,
        project: r.project.name,
        donor: donorLabel,
        amount: Number(r.amount),
        date: isoDay(r.receivedDate ?? r.createdAt),
        paymentMethod: METHOD_LABEL[r.paymentMethod] ?? "Bank Transfer",
        transactionReference: r.paymentReference?.trim() || "Not provided",
        status: mapStatus(r.status),
        recordedBy: r.createdBy.name?.trim() || r.createdBy.email,
        donorConfirmationDate: r.confirmedAt ? isoDay(r.confirmedAt) : undefined,
        receipt: r.paymentProofName?.trim() || undefined,
        receiptUrl: r.paymentProofUrl ?? null,
        disputeReason:
          r.status === "DISPUTED" ? r.donorResponse?.trim() || undefined : undefined,
        notes: r.description?.trim() || undefined,
      };
    });

    const activeRecords = records.filter((r) => r.status !== "Withdrawn");
    const projects: FinanceFundingProject[] = projectRows.map((p) => {
      const projRecs = activeRecords.filter((r) => r.projectId === p.id);
      const recorded = projRecs.reduce((s, r) => s + r.amount, 0);
      const confirmed = projRecs
        .filter((r) => r.status === "Confirmed")
        .reduce((s, r) => s + r.amount, 0);
      const awaiting = projRecs
        .filter((r) => r.status === "Awaiting Confirmation")
        .reduce((s, r) => s + r.amount, 0);
      const disputed = projRecs
        .filter((r) => r.status === "Disputed")
        .reduce((s, r) => s + r.amount, 0);
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        budget: Number(p.budget),
        recorded,
        confirmed,
        awaiting,
        disputed,
      };
    });

    const totals = {
      recorded: activeRecords.reduce((s, r) => s + r.amount, 0),
      confirmed: activeRecords
        .filter((r) => r.status === "Confirmed")
        .reduce((s, r) => s + r.amount, 0),
      awaiting: activeRecords
        .filter((r) => r.status === "Awaiting Confirmation")
        .reduce((s, r) => s + r.amount, 0),
      disputed: activeRecords
        .filter((r) => r.status === "Disputed")
        .reduce((s, r) => s + r.amount, 0),
    };

    return {
      ok: true,
      data: { records, projects, totals },
    };
  } catch (e) {
    console.error("getFinanceFundingData", e);
    return {
      ok: false,
      error: "Funding records could not be loaded. Please try again.",
    };
  }
}
