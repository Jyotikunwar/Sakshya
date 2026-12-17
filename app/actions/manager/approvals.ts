"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { npr } from "@/lib/format";
import type { Prisma } from "@/app/generated/prisma/client";

export type ApprovalKind = "Expense Approval" | "Shared Cost Approval" | "Target Result Approval";
export type ApprovalStatus = "Pending" | "Approved" | "Rejected";

export type ManagerApprovalItem = {
  id: string;
  targetId: string; // Expense.id, SharedCost key, or TargetUpdate.id
  kind: ApprovalKind;
  code: string;
  title: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  submittedById: string;
  submittedBy: string;
  submittedRole: string;
  submittedDate: string; // ISO
  status: ApprovalStatus;
  amount?: number;
  valueLabel?: string;
  version?: string;
  billUrl?: string | null;
  requiresOverrunAck?: boolean;
  details: string;
  justification: string;
  decisionNote?: string;
  decisionDate?: string;
};

export type ManagerApprovalsData = {
  currentUserId: string;
  items: ManagerApprovalItem[];
};

const ROLE_LABEL: Record<string, string> = {
  FINANCE_OFFICER: "Finance Officer",
  FINANCE_MANAGER: "Finance Manager",
  PROJECT_MANAGER: "Project Manager",
  SUPER_ADMIN: "Admin",
  STAFF: "Field Staff",
  DONOR: "Donor",
};

function mapExpenseApprovalStatus(s: string): ApprovalStatus | null {
  if (s === "PENDING") return "Pending";
  if (s === "APPROVED") return "Approved";
  if (s === "REJECTED") return "Rejected";
  return null;
}

export async function getManagerApprovalsData(): Promise<
  { ok: true; data: ManagerApprovalsData } | { ok: false; error: string }
> {
  try {
    const me = await getCurrentUser();
    if (!me || !me.isActive) return { ok: false, error: "You must be signed in." };
    if (me.role !== "PROJECT_MANAGER" && me.role !== "SUPER_ADMIN") {
      return { ok: false, error: "Only Project Managers can view approvals." };
    }

    const scope: Prisma.ProjectWhereInput =
      me.role === "SUPER_ADMIN"
        ? {}
        : { organizationId: me.organizationId ?? "__none__" };

    const [expenseRows, sharedRows, targetUpdateRows, fundingRows] = await Promise.all([
      prisma.expense.findMany({
        where: { project: scope, status: { not: "WITHDRAWN" } },
        orderBy: [{ updatedAt: "desc" }],
        take: 100,
        include: {
          project: { select: { id: true, code: true, name: true, budget: true } },
          activity: { select: { code: true, title: true } },
          createdBy: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      prisma.sharedCost.findMany({
        where: { project: scope, status: { not: "WITHDRAWN" } },
        orderBy: [{ updatedAt: "desc" }],
        take: 100,
        include: {
          project: { select: { id: true, code: true, name: true, budget: true } },
          createdBy: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      prisma.targetUpdate.findMany({
        where: { target: { project: scope } },
        orderBy: [{ createdAt: "desc" }],
        take: 80,
        include: {
          updatedBy: { select: { id: true, name: true, email: true, role: true } },
          activity: { select: { code: true, title: true } },
          target: {
            select: {
              title: true,
              unit: true,
              project: { select: { id: true, code: true, name: true } },
            },
          },
        },
      }),
      prisma.fundingRecord.groupBy({
        by: ["projectId"],
        where: { status: "CONFIRMED", project: scope },
        _sum: { amount: true },
      }),
    ]);

    const confirmedByProject = new Map(
      fundingRows.map((f) => [f.projectId, Number(f._sum.amount ?? 0)])
    );
    const approvedSpendByProject = new Map<string, number>();
    for (const e of expenseRows) {
      if (e.status === "APPROVED") {
        approvedSpendByProject.set(
          e.projectId,
          (approvedSpendByProject.get(e.projectId) ?? 0) + Number(e.amount)
        );
      }
    }
    for (const s of sharedRows) {
      if (s.status === "APPROVED") {
        approvedSpendByProject.set(
          s.projectId,
          (approvedSpendByProject.get(s.projectId) ?? 0) + Number(s.amount)
        );
      }
    }

    const items: ManagerApprovalItem[] = [];

    for (const e of expenseRows) {
      const st = mapExpenseApprovalStatus(e.status);
      if (!st) continue;
      const amt = Number(e.amount);
      const currentSpend = approvedSpendByProject.get(e.projectId) ?? 0;
      const planned = Number(e.project.budget);
      const confirmed = confirmedByProject.get(e.projectId) ?? 0;
      const requiresOverrunAck =
        (planned > 0 && currentSpend + amt > planned) ||
        currentSpend + amt > confirmed;

      items.push({
        id: `exp-${e.id}`,
        targetId: e.id,
        kind: "Expense Approval",
        code: e.referenceNo,
        title: e.title,
        projectId: e.project.id,
        projectName: e.project.name,
        projectCode: e.project.code,
        submittedById: e.createdBy.id,
        submittedBy: e.createdBy.name ?? e.createdBy.email,
        submittedRole: ROLE_LABEL[e.createdBy.role] ?? "Finance Officer",
        submittedDate: e.createdAt.toISOString(),
        status: st,
        amount: amt,
        valueLabel: npr(amt),
        version: e.updatedAt.toISOString(),
        billUrl: e.billUrl,
        requiresOverrunAck,
        details:
          e.description ||
          `${e.category} · Payee: ${e.payee || "Not recorded"} · Invoice: ${e.invoiceRef || "Not recorded"}${e.activity ? ` (${e.activity.code} ${e.activity.title})` : ""}`,
        justification: e.notes || "Submitted for Project Manager review.",
        decisionNote: e.reviewNote ?? undefined,
        decisionDate: e.reviewedAt ? e.reviewedAt.toISOString() : undefined,
      });
    }

    type SharedBucket = {
      key: string;
      rows: typeof sharedRows;
    };
    const sharedGroups = new Map<string, SharedBucket>();
    for (const s of sharedRows) {
      const key = s.groupCode || s.id;
      const b = sharedGroups.get(key);
      if (!b) sharedGroups.set(key, { key, rows: [s] });
      else b.rows.push(s);
    }

    for (const g of sharedGroups.values()) {
      const first = g.rows[0];
      const st = mapExpenseApprovalStatus(first.status);
      if (!st) continue;
      const total = g.rows.reduce((sum, r) => sum + Number(r.amount), 0);
      const maxUpdatedMs = Math.max(...g.rows.map((r) => r.updatedAt.getTime()));
      const requiresOverrunAck = g.rows.some((r) => {
        const cur = approvedSpendByProject.get(r.projectId) ?? 0;
        const planned = Number(r.project.budget);
        const conf = confirmedByProject.get(r.projectId) ?? 0;
        const next = cur + Number(r.amount);
        return (planned > 0 && next > planned) || next > conf;
      });

      items.push({
        id: `shc-${g.key}`,
        targetId: g.key,
        kind: "Shared Cost Approval",
        code: first.groupCode || `SHC-${first.id.slice(-6).toUpperCase()}`,
        title: first.title,
        projectId: first.project.id,
        projectName:
          g.rows.length > 1
            ? `${g.rows.length} projects`
            : first.project.name,
        projectCode: first.project.code,
        submittedById: first.createdBy.id,
        submittedBy: first.createdBy.name ?? first.createdBy.email,
        submittedRole: ROLE_LABEL[first.createdBy.role] ?? "Finance Officer",
        submittedDate: first.createdAt.toISOString(),
        status: st,
        amount: total,
        valueLabel: npr(total),
        version: new Date(maxUpdatedMs).toISOString(),
        requiresOverrunAck,
        details: g.rows
          .map((r) => `${r.project.code} (${r.project.name}): ${npr(Number(r.amount))}`)
          .join(" · "),
        justification: first.description || `Shared cost (${first.category})`,
        decisionNote: first.reviewNote ?? undefined,
        decisionDate: first.reviewedAt ? first.reviewedAt.toISOString() : undefined,
      });
    }

    for (const u of targetUpdateRows) {
      const st: ApprovalStatus =
        u.status === "VERIFIED"
          ? "Approved"
          : u.status === "REJECTED"
          ? "Rejected"
          : "Pending";
      items.push({
        id: `tgt-${u.id}`,
        targetId: u.id,
        kind: "Target Result Approval",
        code: `RES-${u.id.slice(-5).toUpperCase()}`,
        title: u.target.title,
        projectId: u.target.project.id,
        projectName: u.target.project.name,
        projectCode: u.target.project.code,
        submittedById: u.updatedBy.id,
        submittedBy: u.updatedBy.name ?? u.updatedBy.email,
        submittedRole: ROLE_LABEL[u.updatedBy.role] ?? "Field Staff",
        submittedDate: u.createdAt.toISOString(),
        status: st,
        valueLabel: `${Number(u.actualValue).toLocaleString("en-IN")} ${u.target.unit}`,
        details: u.description || "Field progress submission against target.",
        justification: u.activity
          ? `${u.activity.code} · ${u.activity.title}`
          : "Submitted from field activities.",
        decisionNote: u.reviewNote ?? undefined,
        decisionDate: u.verifiedAt ? u.verifiedAt.toISOString() : undefined,
      });
    }

    const statusOrder: Record<ApprovalStatus, number> = {
      Pending: 0,
      Approved: 1,
      Rejected: 2,
    };
    items.sort(
      (a, b) =>
        statusOrder[a.status] - statusOrder[b.status] ||
        b.submittedDate.localeCompare(a.submittedDate)
    );

    return { ok: true, data: { currentUserId: me.id, items } };
  } catch (e) {
    console.error("getManagerApprovalsData", e);
    return { ok: false, error: "Could not load approvals queue." };
  }
}
