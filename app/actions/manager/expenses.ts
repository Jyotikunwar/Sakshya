"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import type {
  ClosureSettlementMethod,
  Prisma,
} from "@/app/generated/prisma/client";
import { revalidateFinanceFlowPaths } from "@/lib/revalidation";
import {
  computeBudgetMetrics,
  computeBudgetedCostPerUnit,
  computeCostPerResult,
  computeFundingOverview,
  pct1,
  round2,
  type FundingOverview,
} from "@/lib/budget-metrics";

/* ------------------------------------------------------------------ */
/* Types (page.tsx imports these with `import type`)                   */
/* ------------------------------------------------------------------ */

export type ExpenseStatus = "Pending" | "Approved" | "Rejected" | "Withdrawn";

export type ActivityBudgetInfo = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  targetLabel: string | null;
  unitLabel?: string | null;
  budgetedCostPerUnit?: number | null;
  actualCostPerUnit?: number | null;
  allocatedBudget: number;
  approvedDirectExpenses: number;
  approvedSharedCosts: number;
  approvedExpenses: number; // approvedDirect + approvedShared
  pendingExpenses: number;
  remainingBudget: number;
  utilizationPct: number;
  isOverrun: boolean;
  overrunAmount: number;
  status: string;
};

export type ProjectInfo = {
  id: string;
  code: string;
  name: string;
  budget: number; // planned project budget, NPR
  allocatedBudget: number; // allocated from confirmed funding, NPR
  confirmedFunding: number; // NPR, confirmed directly on project
  approvedDirectExpenses: number;
  approvedSharedCosts: number;
  approvedExpenses: number; // approvedDirect + approvedShared
  pendingExpenses: number;
  remainingBudget: number; // allocatedBudget - approvedExpenses
  remainingConfirmedFunding: number; // confirmedFunding - approvedExpenses
  utilizationPct: number;
  isOverrun: boolean;
  overrunAmount: number;
  allocatedToActivities: number;
  unallocatedForActivities: number; // allocatedBudget - allocatedToActivities
  startDate: string; // yyyy-mm-dd
  endDate: string; // yyyy-mm-dd
  status: string;
  costPerResult: {
    amount: number;
    unit: string;
    targetTitle: string;
    verifiedActual: number;
  } | null;
};

export type ExpenseLink =
  | { kind: "activity"; id: string; code: string; name: string }
  | { kind: "shared"; category: string };

export type Expense = {
  id: string;
  code: string;
  title: string;
  description?: string;
  projectId: string;
  activityId: string | null;
  link: ExpenseLink;
  category: string;
  amount: number; // NPR
  payee: string;
  invoiceRef: string;
  billFile: string;
  billUrl: string | null;
  recordedById: string;
  recordedBy: string;
  recordedByRole: string;
  claimedBy?: string;
  date: string; // yyyy-mm-dd
  status: ExpenseStatus;
  reviewedBy?: string;
  reviewedOn?: string;
  rejectionReason?: string;
  notes?: string;
  resubmittedFromCode?: string;
  reversalOfCode?: string;
};

export type SharedCostActivityShare = {
  activityId: string;
  activityCode: string;
  activityTitle: string;
  amount: number;
};

export type SharedCostProjectShare = {
  sharedCostId: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  amount: number;
  activities: SharedCostActivityShare[];
};

export type SharedCostItem = {
  id: string; // groupCode when multi-project, or SharedCost.id
  code: string;
  title: string;
  category: string;
  allocationMethod: "Equal" | "Proportional" | "Manual";
  notes: string;
  totalAmount: number;
  costDate: string;
  status: ExpenseStatus;
  createdById: string;
  createdByName: string;
  reviewedByName?: string;
  reviewedOn?: string;
  reviewNote?: string;
  projectShares: SharedCostProjectShare[];
};

export type BudgetHistoryEntry = {
  id: string;
  action: string;
  module: string;
  recordId: string | null;
  projectCode?: string;
  projectName?: string;
  activityCode?: string;
  activityTitle?: string;
  previousBudget?: number;
  newBudget?: number;
  reason?: string;
  actorName: string;
  createdAt: string;
};

export type ClosureSettlementChoice =
  | "RETURN_TO_DONOR"
  | "CARRY_FORWARD"
  | "REALLOCATE_WITH_APPROVAL"
  | "NO_BALANCE";

export type ClosureStatusLabel = "Pending Approval" | "Approved" | "Rejected";

export type ProjectClosureRecord = {
  id: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  confirmedFunding: number;
  approvedSpending: number;
  remainingBalance: number;
  pendingExpensesCount: number;
  settlementMethod: ClosureSettlementChoice;
  agreementRef: string;
  decisionNotes: string;
  status: ClosureStatusLabel;
  reviewNote?: string;
  initiatedByName: string;
  approvedByName?: string;
  closedAt?: string;
  createdAt: string;
};

export type CategoryReportRow = {
  category: string;
  amount: number;
  count: number;
  sharePct: number;
};

export type MonthlyReportRow = {
  monthKey: string;
  monthLabel: string;
  directExpenses: number;
  sharedCosts: number;
  total: number;
};

export type ExpensePageData = {
  currentUser: { id: string; name: string };
  fundingOverview: FundingOverview;
  projects: ProjectInfo[];
  activities: ActivityBudgetInfo[];
  expenses: Expense[];
  sharedCosts: SharedCostItem[];
  budgetHistory: BudgetHistoryEntry[];
  closures: ProjectClosureRecord[];
  categoryBreakdown: CategoryReportRow[];
  monthlyBreakdown: MonthlyReportRow[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers (private to server module)                                  */
/* ------------------------------------------------------------------ */

class ActionError extends Error {}

const ROLE_LABEL: Record<string, string> = {
  FINANCE_OFFICER: "Finance Officer",
  FINANCE_MANAGER: "Finance Manager",
  PROJECT_MANAGER: "Project Manager",
  SUPER_ADMIN: "Admin",
  STAFF: "Field Staff",
  DONOR: "Donor",
};

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

const monthLabel = (monthKey: string) => {
  const d = new Date(`${monthKey}-01T00:00:00Z`);
  return d.toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;

function mapExpenseStatus(s: string): ExpenseStatus {
  if (s === "APPROVED") return "Approved";
  if (s === "REJECTED") return "Rejected";
  if (s === "WITHDRAWN") return "Withdrawn";
  return "Pending";
}

function mapMethodLabel(raw: string): "Equal" | "Proportional" | "Manual" {
  const upper = raw.toUpperCase();
  if (upper === "EQUAL") return "Equal";
  if (upper === "PROPORTIONAL") return "Proportional";
  return "Manual";
}

function mapClosureStatus(s: string): ClosureStatusLabel {
  if (s === "APPROVED") return "Approved";
  if (s === "REJECTED") return "Rejected";
  return "Pending Approval";
}

async function requireManagerAuth(): Promise<
  | { ok: false; error: string }
  | { ok: true; user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>> }
> {
  const user = await getCurrentUser();
  if (!user || !user.isActive) {
    return { ok: false, error: "You must be signed in." };
  }
  if (user.role !== "PROJECT_MANAGER" && user.role !== "SUPER_ADMIN") {
    return {
      ok: false,
      error: "Only a Project Manager can manage budgets and expenses.",
    };
  }
  if (user.role !== "SUPER_ADMIN" && !user.organizationId) {
    return { ok: false, error: "Your account is not linked to an organization." };
  }
  return { ok: true, user };
}

const projectScope = (u: {
  role: string;
  organizationId: string | null;
}): Prisma.ProjectWhereInput =>
  u.role === "SUPER_ADMIN"
    ? {}
    : { organizationId: u.organizationId ?? "__none__" };

const errMsg = (e: unknown) =>
  e instanceof ActionError ? e.message : "Something went wrong. Please try again.";

function billFileName(url: string | null): string {
  if (!url) return "No bill attached";
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    return last
      ? decodeURIComponent(last).replace(/^[0-9a-f-]{36}-/, "")
      : "Bill";
  } catch {
    return url.split("?")[0].split("/").pop() || "Bill";
  }
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getExpensePageData(): Promise<ActionResult<ExpensePageData>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const [
      projectRows,
      activityRows,
      fundingRows,
      expenseRows,
      sharedCostRows,
      closureRows,
      auditRows,
    ] = await Promise.all([
      prisma.project.findMany({
        where: { ...scope, status: { not: "CANCELLED" } },
        select: {
          id: true,
          code: true,
          name: true,
          budget: true,
          allocatedBudget: true,
          startDate: true,
          endDate: true,
          status: true,
          mainTargetId: true,
          targets: {
            where: { status: { not: "CANCELLED" } },
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              title: true,
              unit: true,
              targetValue: true,
              updates: {
                where: { status: "VERIFIED" },
                select: { actualValue: true },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.activity.findMany({
        where: { project: { ...scope, status: { not: "CANCELLED" } } },
        select: {
          id: true,
          code: true,
          title: true,
          projectId: true,
          allocatedBudget: true,
          status: true,
          project: { select: { name: true, code: true } },
          linkedTarget: {
            select: {
              targetValue: true,
              unit: true,
              title: true,
              updates: {
                where: { status: "VERIFIED" },
                select: { actualValue: true },
              },
            },
          },
          primaryTargets: {
            where: { status: { not: "CANCELLED" } },
            take: 1,
            select: {
              targetValue: true,
              unit: true,
              title: true,
              updates: {
                where: { status: "VERIFIED" },
                select: { actualValue: true },
              },
            },
          },
        },
        orderBy: [{ project: { code: "asc" } }, { code: "asc" }],
      }),
      prisma.fundingRecord.groupBy({
        by: ["projectId"],
        where: { status: "CONFIRMED", project: scope },
        _sum: { amount: true },
      }),
      prisma.expense.findMany({
        where: { project: scope },
        orderBy: { expenseDate: "desc" },
        include: {
          createdBy: { select: { id: true, name: true, email: true, role: true } },
          claimedBy: { select: { name: true, email: true } },
          reviewedBy: { select: { name: true, email: true } },
          activity: { select: { id: true, code: true, title: true } },
        },
      }),
      prisma.sharedCost.findMany({
        where: { project: scope },
        orderBy: [{ costDate: "desc" }, { createdAt: "desc" }],
        include: {
          project: { select: { id: true, code: true, name: true } },
          createdBy: { select: { id: true, name: true, email: true } },
          reviewedBy: { select: { name: true, email: true } },
          allocations: {
            include: {
              activity: { select: { id: true, code: true, title: true } },
            },
          },
        },
      }),
      prisma.projectClosure.findMany({
        where: { project: scope },
        orderBy: { createdAt: "desc" },
        include: {
          project: { select: { code: true, name: true } },
          initiatedBy: { select: { name: true, email: true } },
          approvedBy: { select: { name: true, email: true } },
        },
      }),
      prisma.auditLog.findMany({
        where: {
          module: { in: ["BUDGET", "PROJECT", "EXPENSE", "CLOSURE"] },
          ...(me.role === "SUPER_ADMIN"
            ? {}
            : { user: { organizationId: me.organizationId ?? "__none__" } }),
        },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          user: { select: { name: true, email: true } },
        },
      }),
    ]);

    const fundingByProject = new Map(
      fundingRows.map((f) => [f.projectId, Number(f._sum.amount ?? 0)])
    );
    const totalConfirmedFunding = round2(
      fundingRows.reduce((sum, f) => sum + Number(f._sum.amount ?? 0), 0)
    );

    const expenses: Expense[] = expenseRows.map((e) => ({
      id: e.id,
      code: e.referenceNo,
      title: e.title,
      description: e.description ?? undefined,
      projectId: e.projectId,
      activityId: e.activityId ?? null,
      link: e.activity
        ? {
            kind: "activity",
            id: e.activity.id,
            code: e.activity.code,
            name: e.activity.title,
          }
        : { kind: "shared", category: e.sharedCategory || e.category },
      category: e.category,
      amount: Number(e.amount),
      payee: e.payee ?? "Not recorded",
      invoiceRef: e.invoiceRef ?? "Not recorded",
      billFile: billFileName(e.billUrl),
      billUrl: e.billUrl,
      recordedById: e.createdBy.id,
      recordedBy: e.createdBy.name ?? e.createdBy.email,
      recordedByRole: ROLE_LABEL[e.createdBy.role] ?? "Finance",
      claimedBy: e.claimedBy ? e.claimedBy.name ?? e.claimedBy.email : undefined,
      date: isoDay(e.expenseDate),
      status: mapExpenseStatus(e.status),
      reviewedBy: e.reviewedBy ? e.reviewedBy.name ?? e.reviewedBy.email : undefined,
      reviewedOn: e.reviewedAt ? isoDay(e.reviewedAt) : undefined,
      rejectionReason: e.status === "REJECTED" ? e.reviewNote ?? undefined : undefined,
      notes: e.notes ?? undefined,
      resubmittedFromCode: e.resubmittedFromCode ?? undefined,
      reversalOfCode: e.reversalOfCode ?? undefined,
    }));

    const activityDirectApproved = new Map<string, number>();
    const activityDirectPending = new Map<string, number>();
    const projectDirectApproved = new Map<string, number>();
    const projectDirectPending = new Map<string, number>();

    for (const exp of expenses) {
      if (exp.status === "Approved") {
        projectDirectApproved.set(
          exp.projectId,
          (projectDirectApproved.get(exp.projectId) ?? 0) + exp.amount
        );
        if (exp.activityId) {
          activityDirectApproved.set(
            exp.activityId,
            (activityDirectApproved.get(exp.activityId) ?? 0) + exp.amount
          );
        }
      } else if (exp.status === "Pending" && exp.amount > 0) {
        projectDirectPending.set(
          exp.projectId,
          (projectDirectPending.get(exp.projectId) ?? 0) + exp.amount
        );
        if (exp.activityId) {
          activityDirectPending.set(
            exp.activityId,
            (activityDirectPending.get(exp.activityId) ?? 0) + exp.amount
          );
        }
      }
    }

    const projectSharedApproved = new Map<string, number>();
    const projectSharedPending = new Map<string, number>();
    const activitySharedApproved = new Map<string, number>();
    const activitySharedPending = new Map<string, number>();

    const sharedGroupMap = new Map<string, SharedCostItem>();

    for (const sc of sharedCostRows) {
      const amt = Number(sc.amount);
      const status = mapExpenseStatus(sc.status);

      if (status === "Approved") {
        projectSharedApproved.set(
          sc.projectId,
          (projectSharedApproved.get(sc.projectId) ?? 0) + amt
        );
        for (const alloc of sc.allocations) {
          activitySharedApproved.set(
            alloc.activityId,
            (activitySharedApproved.get(alloc.activityId) ?? 0) + Number(alloc.amount)
          );
        }
      } else if (status === "Pending" && amt > 0) {
        projectSharedPending.set(
          sc.projectId,
          (projectSharedPending.get(sc.projectId) ?? 0) + amt
        );
        for (const alloc of sc.allocations) {
          activitySharedPending.set(
            alloc.activityId,
            (activitySharedPending.get(alloc.activityId) ?? 0) + Number(alloc.amount)
          );
        }
      }

      const key = sc.groupCode || sc.id;
      const existing = sharedGroupMap.get(key);
      const projectShare: SharedCostProjectShare = {
        sharedCostId: sc.id,
        projectId: sc.project.id,
        projectCode: sc.project.code,
        projectName: sc.project.name,
        amount: amt,
        activities: sc.allocations
          .slice()
          .sort((a, b) => a.activity.code.localeCompare(b.activity.code))
          .map((a) => ({
            activityId: a.activity.id,
            activityCode: a.activity.code,
            activityTitle: a.activity.title,
            amount: Number(a.amount),
          })),
      };

      if (!existing) {
        sharedGroupMap.set(key, {
          id: key,
          code: sc.groupCode || `SHC-${sc.id.slice(-6).toUpperCase()}`,
          title: sc.title,
          category: sc.category || "General",
          allocationMethod: mapMethodLabel(sc.allocationMethod || "MANUAL"),
          notes: sc.description ?? "",
          totalAmount: amt,
          costDate: isoDay(sc.costDate),
          status,
          createdById: sc.createdBy.id,
          createdByName: sc.createdBy.name ?? sc.createdBy.email,
          reviewedByName: sc.reviewedBy
            ? sc.reviewedBy.name ?? sc.reviewedBy.email
            : undefined,
          reviewedOn: sc.reviewedAt ? isoDay(sc.reviewedAt) : undefined,
          reviewNote: sc.reviewNote ?? undefined,
          projectShares: [projectShare],
        });
      } else {
        existing.totalAmount = round2(existing.totalAmount + amt);
        existing.projectShares.push(projectShare);
      }
    }

    const sharedCosts = Array.from(sharedGroupMap.values());

    const activitySumByProject = new Map<string, number>();
    const activities: ActivityBudgetInfo[] = activityRows.map((a) => {
      const alloc = Number(a.allocatedBudget);
      activitySumByProject.set(
        a.projectId,
        (activitySumByProject.get(a.projectId) ?? 0) + alloc
      );
      const directApp = round2(activityDirectApproved.get(a.id) ?? 0);
      const sharedApp = round2(activitySharedApproved.get(a.id) ?? 0);
      const totalApp = round2(directApp + sharedApp);
      const totalPend = round2(
        (activityDirectPending.get(a.id) ?? 0) +
          (activitySharedPending.get(a.id) ?? 0)
      );

      const metrics = computeBudgetMetrics({
        allocatedBudget: alloc,
        approvedExpenses: totalApp,
        pendingExpenses: totalPend,
      });

      const tgt = a.linkedTarget ?? a.primaryTargets[0] ?? null;
      const targetUnits = tgt ? Number(tgt.targetValue) : 0;
      const verifiedActual = tgt
        ? tgt.updates.reduce((sum, u) => sum + Number(u.actualValue), 0)
        : 0;
      const targetLabel = tgt
        ? `${targetUnits.toLocaleString("en-IN")} ${tgt.unit}`
        : null;

      return {
        id: a.id,
        code: a.code,
        title: a.title,
        projectId: a.projectId,
        projectName: a.project.name,
        projectCode: a.project.code,
        targetLabel,
        unitLabel: tgt?.unit ?? null,
        budgetedCostPerUnit: computeBudgetedCostPerUnit(
          metrics.allocatedBudget,
          targetUnits
        ),
        actualCostPerUnit: computeCostPerResult(
          metrics.approvedExpenses,
          verifiedActual
        ),
        allocatedBudget: metrics.allocatedBudget,
        approvedDirectExpenses: directApp,
        approvedSharedCosts: sharedApp,
        approvedExpenses: metrics.approvedExpenses,
        pendingExpenses: metrics.pendingExpenses,
        remainingBudget: metrics.remainingBudget,
        utilizationPct: metrics.utilizationPct,
        isOverrun: metrics.isOverrun,
        overrunAmount: metrics.overrunAmount,
        status: a.status,
      };
    });

    const projects: ProjectInfo[] = projectRows.map((p) => {
      const alloc = Number(p.allocatedBudget);
      const actSum = round2(activitySumByProject.get(p.id) ?? 0);
      const directApp = round2(projectDirectApproved.get(p.id) ?? 0);
      const sharedApp = round2(projectSharedApproved.get(p.id) ?? 0);
      const totalApp = round2(directApp + sharedApp);
      const totalPend = round2(
        (projectDirectPending.get(p.id) ?? 0) +
          (projectSharedPending.get(p.id) ?? 0)
      );
      const confirmed = round2(fundingByProject.get(p.id) ?? 0);

      const metrics = computeBudgetMetrics({
        allocatedBudget: alloc,
        approvedExpenses: totalApp,
        pendingExpenses: totalPend,
      });

      const mainTarget =
        (p.mainTargetId
          ? p.targets.find((t) => t.id === p.mainTargetId)
          : undefined) ??
        p.targets[0] ??
        null;

      let costPerResult: ProjectInfo["costPerResult"] = null;
      if (mainTarget) {
        const verifiedActual = mainTarget.updates.reduce(
          (sum, u) => sum + Number(u.actualValue),
          0
        );
        const unitCost = computeCostPerResult(totalApp, verifiedActual);
        if (unitCost !== null) {
          costPerResult = {
            amount: unitCost,
            unit: mainTarget.unit,
            targetTitle: mainTarget.title,
            verifiedActual,
          };
        }
      }

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        budget: Number(p.budget),
        allocatedBudget: metrics.allocatedBudget,
        confirmedFunding: confirmed,
        approvedDirectExpenses: directApp,
        approvedSharedCosts: sharedApp,
        approvedExpenses: metrics.approvedExpenses,
        pendingExpenses: metrics.pendingExpenses,
        remainingBudget: metrics.remainingBudget,
        remainingConfirmedFunding: round2(confirmed - totalApp),
        utilizationPct: metrics.utilizationPct,
        isOverrun: metrics.isOverrun,
        overrunAmount: metrics.overrunAmount,
        allocatedToActivities: actSum,
        unallocatedForActivities: round2(metrics.allocatedBudget - actSum),
        startDate: isoDay(p.startDate),
        endDate: isoDay(p.endDate),
        status: p.status,
        costPerResult,
      };
    });

    const fundingOverview = computeFundingOverview({
      totalConfirmedFunding,
      projects: projects.map((p) => ({
        plannedBudget: p.budget,
        allocatedBudget: p.allocatedBudget,
      })),
      expenses: expenses.map((e) => ({ status: e.status, amount: e.amount })),
      sharedCosts: sharedCostRows.map((s) => ({
        status: mapExpenseStatus(s.status),
        amount: Number(s.amount),
      })),
    });

    // Category breakdown (Approved Direct Expenses + Approved Shared Costs)
    const catMap = new Map<string, { amount: number; count: number }>();
    for (const e of expenses) {
      if (e.status !== "Approved") continue;
      const cur = catMap.get(e.category) ?? { amount: 0, count: 0 };
      catMap.set(e.category, {
        amount: round2(cur.amount + e.amount),
        count: cur.count + 1,
      });
    }
    for (const sc of sharedCostRows) {
      if (sc.status !== "APPROVED") continue;
      const cat = `Shared: ${sc.category || "General"}`;
      const cur = catMap.get(cat) ?? { amount: 0, count: 0 };
      catMap.set(cat, {
        amount: round2(cur.amount + Number(sc.amount)),
        count: cur.count + 1,
      });
    }
    const categoryTotal = Array.from(catMap.values()).reduce(
      (s, c) => s + c.amount,
      0
    );
    const categoryBreakdown: CategoryReportRow[] = Array.from(catMap.entries())
      .map(([category, v]) => ({
        category,
        amount: v.amount,
        count: v.count,
        sharePct: pct1(v.amount, categoryTotal),
      }))
      .sort((a, b) => b.amount - a.amount);

    // Monthly breakdown
    const monthMap = new Map<string, { direct: number; shared: number }>();
    for (const e of expenses) {
      if (e.status !== "Approved") continue;
      const mk = e.date.slice(0, 7);
      const cur = monthMap.get(mk) ?? { direct: 0, shared: 0 };
      cur.direct = round2(cur.direct + e.amount);
      monthMap.set(mk, cur);
    }
    for (const sc of sharedCostRows) {
      if (sc.status !== "APPROVED") continue;
      const mk = isoDay(sc.costDate).slice(0, 7);
      const cur = monthMap.get(mk) ?? { direct: 0, shared: 0 };
      cur.shared = round2(cur.shared + Number(sc.amount));
      monthMap.set(mk, cur);
    }
    const monthlyBreakdown: MonthlyReportRow[] = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monthKey, v]) => ({
        monthKey,
        monthLabel: monthLabel(monthKey),
        directExpenses: v.direct,
        sharedCosts: v.shared,
        total: round2(v.direct + v.shared),
      }));

    // Budget Audit History
    const budgetHistory: BudgetHistoryEntry[] = [];
    for (const a of auditRows) {
      if (
        a.module !== "BUDGET" &&
        a.module !== "CLOSURE" &&
        !a.action.toLowerCase().includes("budget")
      ) {
        continue;
      }
      let parsed: Record<string, unknown> = {};
      if (a.details) {
        try {
          parsed = JSON.parse(a.details) as Record<string, unknown>;
        } catch {
          parsed = { reason: a.details };
        }
      }
      budgetHistory.push({
        id: a.id,
        action: a.action,
        module: a.module,
        recordId: a.recordId,
        projectCode:
          typeof parsed.projectCode === "string" ? parsed.projectCode : undefined,
        projectName:
          typeof parsed.projectName === "string" ? parsed.projectName : undefined,
        activityCode:
          typeof parsed.activityCode === "string" ? parsed.activityCode : undefined,
        activityTitle:
          typeof parsed.activityTitle === "string" ? parsed.activityTitle : undefined,
        previousBudget:
          typeof parsed.previousBudget === "number"
            ? parsed.previousBudget
            : undefined,
        newBudget:
          typeof parsed.newBudget === "number" ? parsed.newBudget : undefined,
        reason:
          typeof parsed.reason === "string"
            ? parsed.reason
            : typeof parsed.note === "string"
            ? parsed.note
            : typeof parsed.decisionNotes === "string"
            ? parsed.decisionNotes
            : undefined,
        actorName: a.user ? a.user.name ?? a.user.email : "System",
        createdAt: isoDay(a.createdAt),
      });
    }

    const closures: ProjectClosureRecord[] = closureRows.map((c) => ({
      id: c.id,
      projectId: c.projectId,
      projectCode: c.project.code,
      projectName: c.project.name,
      confirmedFunding: Number(c.confirmedFunding),
      approvedSpending: Number(c.approvedSpending),
      remainingBalance: Number(c.remainingBalance),
      pendingExpensesCount: c.pendingExpensesCount,
      settlementMethod: c.settlementMethod,
      agreementRef: c.agreementRef ?? "",
      decisionNotes: c.decisionNotes,
      status: mapClosureStatus(c.status),
      reviewNote: c.reviewNote ?? undefined,
      initiatedByName: c.initiatedBy.name ?? c.initiatedBy.email,
      approvedByName: c.approvedBy
        ? c.approvedBy.name ?? c.approvedBy.email
        : undefined,
      closedAt: c.closedAt ? isoDay(c.closedAt) : undefined,
      createdAt: isoDay(c.createdAt),
    }));

    return {
      ok: true,
      data: {
        currentUser: { id: me.id, name: me.name ?? me.email },
        fundingOverview,
        projects,
        activities,
        expenses,
        sharedCosts,
        budgetHistory,
        closures,
        categoryBreakdown,
        monthlyBreakdown,
      },
    };
  } catch (e) {
    console.error("getExpensePageData", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Project Budget Allocation & Adjustment                              */
/* ------------------------------------------------------------------ */

export async function allocateProjectBudget(
  projectId: string,
  amountInput: number,
  note?: string
): Promise<ActionResult<{ projectName: string; allocatedBudget: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const amount = round2(Number(amountInput));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Budget allocation must be greater than 0 NPR." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const [project, allProjects, confirmedAgg] = await Promise.all([
        tx.project.findFirst({
          where: { id: projectId, ...scope, status: { not: "CANCELLED" } },
          select: { id: true, code: true, name: true, budget: true, allocatedBudget: true },
        }),
        tx.project.findMany({
          where: { ...scope, status: { not: "CANCELLED" } },
          select: { id: true, budget: true, allocatedBudget: true },
        }),
        tx.fundingRecord.aggregate({
          where: { status: "CONFIRMED", project: scope },
          _sum: { amount: true },
        }),
      ]);

      if (!project) throw new ActionError("Project not found.");
      const prevAllocated = Number(project.allocatedBudget);
      if (prevAllocated > 0) {
        throw new ActionError(
          `${project.name} already has an allocated budget (${npr(prevAllocated)}). Use Edit Budget instead.`
        );
      }

      const plannedProjectBudget = Number(project.budget);
      if (plannedProjectBudget > 0 && amount > plannedProjectBudget) {
        throw new ActionError(
          `Allocation (${npr(amount)}) cannot exceed ${project.name}'s planned budget (${npr(plannedProjectBudget)}).`
        );
      }

      const totalConfirmed = Number(confirmedAgg._sum.amount ?? 0);
      const currentOrgAllocated = allProjects.reduce(
        (sum, p) => sum + Number(p.allocatedBudget),
        0
      );
      const totalOrgApprovedBudget = allProjects.reduce(
        (sum, p) => sum + Number(p.budget),
        0
      );

      if (round2(currentOrgAllocated + amount) > round2(totalConfirmed)) {
        const available = round2(Math.max(0, totalConfirmed - currentOrgAllocated));
        throw new ActionError(
          `Allocation exceeds unallocated confirmed funding (${npr(available)} available).`
        );
      }
      if (
        totalOrgApprovedBudget > 0 &&
        round2(currentOrgAllocated + amount) > round2(totalOrgApprovedBudget)
      ) {
        throw new ActionError(
          `Total project allocations cannot exceed the organization's planned budget cap (${npr(totalOrgApprovedBudget)}).`
        );
      }

      await tx.project.update({
        where: { id: project.id },
        data: { allocatedBudget: amount },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "ALLOCATE_PROJECT_BUDGET",
          module: "BUDGET",
          recordId: project.id,
          details: JSON.stringify({
            projectCode: project.code,
            projectName: project.name,
            previousBudget: prevAllocated,
            newBudget: amount,
            note: note?.trim() || null,
          }),
        },
      });

      return { projectName: project.name, allocatedBudget: amount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("allocateProjectBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function adjustProjectBudget(
  projectId: string,
  newAmountInput: number,
  reason: string
): Promise<ActionResult<{ projectName: string; allocatedBudget: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const newAmount = round2(Number(newAmountInput));
    if (!Number.isFinite(newAmount) || newAmount < 0) {
      return { ok: false, error: "Adjusted budget cannot be negative." };
    }
    const cleanedReason = reason.trim();
    if (!cleanedReason) {
      return { ok: false, error: "A reason is required to edit a project budget." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const [
        project,
        allProjects,
        confirmedAgg,
        activityAgg,
        approvedExpenseAgg,
        approvedSharedAgg,
      ] = await Promise.all([
        tx.project.findFirst({
          where: { id: projectId, ...scope, status: { not: "CANCELLED" } },
          select: { id: true, code: true, name: true, budget: true, allocatedBudget: true },
        }),
        tx.project.findMany({
          where: { ...scope, status: { not: "CANCELLED" } },
          select: { id: true, budget: true, allocatedBudget: true },
        }),
        tx.fundingRecord.aggregate({
          where: { status: "CONFIRMED", project: scope },
          _sum: { amount: true },
        }),
        tx.activity.aggregate({
          where: { projectId },
          _sum: { allocatedBudget: true },
        }),
        tx.expense.aggregate({
          where: { projectId, status: "APPROVED" },
          _sum: { amount: true },
        }),
        tx.sharedCost.aggregate({
          where: { projectId, status: "APPROVED" },
          _sum: { amount: true },
        }),
      ]);

      if (!project) throw new ActionError("Project not found.");
      const prevAllocated = Number(project.allocatedBudget);
      const activitySum = round2(Number(activityAgg._sum.allocatedBudget ?? 0));
      const approvedProjectSpend = round2(
        Number(approvedExpenseAgg._sum.amount ?? 0) +
          Number(approvedSharedAgg._sum.amount ?? 0)
      );
      if (newAmount < approvedProjectSpend) {
        throw new ActionError(
          `Cannot reduce project budget below already approved spending (${npr(approvedProjectSpend)}).`
        );
      }
      if (newAmount < activitySum) {
        throw new ActionError(
          `Cannot reduce project budget below the ${npr(activitySum)} already allocated to its activities.`
        );
      }

      const plannedProjectBudget = Number(project.budget);
      if (plannedProjectBudget > 0 && newAmount > plannedProjectBudget) {
        throw new ActionError(
          `Adjusted budget (${npr(newAmount)}) cannot exceed ${project.name}'s planned budget (${npr(plannedProjectBudget)}).`
        );
      }

      const totalConfirmed = Number(confirmedAgg._sum.amount ?? 0);
      const otherOrgAllocated = allProjects
        .filter((p) => p.id !== project.id)
        .reduce((sum, p) => sum + Number(p.allocatedBudget), 0);
      const totalOrgApprovedBudget = allProjects.reduce(
        (sum, p) => sum + Number(p.budget),
        0
      );

      if (round2(otherOrgAllocated + newAmount) > round2(totalConfirmed)) {
        const maxAllowed = round2(Math.max(0, totalConfirmed - otherOrgAllocated));
        throw new ActionError(
          `Total project allocations cannot exceed confirmed funding. Maximum for this project is ${npr(maxAllowed)}.`
        );
      }
      if (
        totalOrgApprovedBudget > 0 &&
        round2(otherOrgAllocated + newAmount) > round2(totalOrgApprovedBudget)
      ) {
        throw new ActionError(
          `Total project allocations cannot exceed the organization's planned budget cap (${npr(totalOrgApprovedBudget)}).`
        );
      }

      await tx.project.update({
        where: { id: project.id },
        data: { allocatedBudget: newAmount },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "ADJUST_PROJECT_BUDGET",
          module: "BUDGET",
          recordId: project.id,
          details: JSON.stringify({
            projectCode: project.code,
            projectName: project.name,
            previousBudget: prevAllocated,
            newBudget: newAmount,
            reason: cleanedReason,
          }),
        },
      });

      return { projectName: project.name, allocatedBudget: newAmount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("adjustProjectBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Activity Budget Allocation & Adjustment                             */
/* ------------------------------------------------------------------ */

export async function allocateActivityBudget(
  activityId: string,
  amountInput: number,
  note?: string
): Promise<ActionResult<{ activityTitle: string; allocatedBudget: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const amount = round2(Number(amountInput));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Activity budget must be greater than 0 NPR." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const activity = await tx.activity.findFirst({
        where: {
          id: activityId,
          project: { ...scope, status: { not: "CANCELLED" } },
        },
        select: {
          id: true,
          code: true,
          title: true,
          projectId: true,
          allocatedBudget: true,
          project: { select: { code: true, name: true, allocatedBudget: true } },
        },
      });
      if (!activity) throw new ActionError("Activity not found.");

      const prevAllocated = Number(activity.allocatedBudget);
      if (prevAllocated > 0) {
        throw new ActionError(
          `${activity.code} already has an allocated budget (${npr(prevAllocated)}). Use Adjust instead.`
        );
      }

      const projectAllocated = Number(activity.project.allocatedBudget);
      if (projectAllocated <= 0) {
        throw new ActionError(
          `Allocate confirmed funding to ${activity.project.name} before dividing it among activities.`
        );
      }

      const siblingAgg = await tx.activity.aggregate({
        where: { projectId: activity.projectId, id: { not: activity.id } },
        _sum: { allocatedBudget: true },
      });
      const siblingSum = Number(siblingAgg._sum.allocatedBudget ?? 0);
      if (round2(siblingSum + amount) > round2(projectAllocated)) {
        const available = round2(Math.max(0, projectAllocated - siblingSum));
        throw new ActionError(
          `Activity allocations exceed ${activity.project.name}'s budget. Available for activities: ${npr(available)}.`
        );
      }

      await tx.activity.update({
        where: { id: activity.id },
        data: { allocatedBudget: amount },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "ALLOCATE_ACTIVITY_BUDGET",
          module: "BUDGET",
          recordId: activity.id,
          details: JSON.stringify({
            projectId: activity.projectId,
            projectCode: activity.project.code,
            projectName: activity.project.name,
            activityCode: activity.code,
            activityTitle: activity.title,
            previousBudget: prevAllocated,
            newBudget: amount,
            note: note?.trim() || null,
          }),
        },
      });

      return { activityTitle: activity.title, allocatedBudget: amount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("allocateActivityBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function adjustActivityBudget(
  activityId: string,
  newAmountInput: number,
  reason: string
): Promise<ActionResult<{ activityTitle: string; allocatedBudget: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const newAmount = round2(Number(newAmountInput));
    if (!Number.isFinite(newAmount) || newAmount < 0) {
      return { ok: false, error: "Activity budget cannot be negative." };
    }
    const cleanedReason = reason.trim();
    if (!cleanedReason) {
      return { ok: false, error: "A reason is required to adjust an activity budget." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const activity = await tx.activity.findFirst({
        where: {
          id: activityId,
          project: { ...scope, status: { not: "CANCELLED" } },
        },
        select: {
          id: true,
          code: true,
          title: true,
          projectId: true,
          allocatedBudget: true,
          project: { select: { code: true, name: true, allocatedBudget: true } },
        },
      });
      if (!activity) throw new ActionError("Activity not found.");

      const prevAllocated = Number(activity.allocatedBudget);
      const projectAllocated = Number(activity.project.allocatedBudget);

      const [siblingAgg, approvedActivityAgg, approvedSharedAgg] =
        await Promise.all([
          tx.activity.aggregate({
            where: { projectId: activity.projectId, id: { not: activity.id } },
            _sum: { allocatedBudget: true },
          }),
          tx.expense.aggregate({
            where: { activityId: activity.id, status: "APPROVED" },
            _sum: { amount: true },
          }),
          tx.sharedCostAllocation.aggregate({
            where: {
              activityId: activity.id,
              sharedCost: { status: "APPROVED" },
            },
            _sum: { amount: true },
          }),
        ]);
      const approvedActivitySpend = round2(
        Number(approvedActivityAgg._sum.amount ?? 0) +
          Number(approvedSharedAgg._sum.amount ?? 0)
      );
      if (newAmount < approvedActivitySpend) {
        throw new ActionError(
          `Cannot reduce ${activity.code} budget below already approved spending (${npr(approvedActivitySpend)}).`
        );
      }

      const siblingSum = Number(siblingAgg._sum.allocatedBudget ?? 0);
      if (round2(siblingSum + newAmount) > round2(projectAllocated)) {
        const maxAllowed = round2(Math.max(0, projectAllocated - siblingSum));
        throw new ActionError(
          `Total activity budgets cannot exceed ${activity.project.name}'s allocated budget (${npr(projectAllocated)}). Maximum for ${activity.code}: ${npr(maxAllowed)}.`
        );
      }

      await tx.activity.update({
        where: { id: activity.id },
        data: { allocatedBudget: newAmount },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "ADJUST_ACTIVITY_BUDGET",
          module: "BUDGET",
          recordId: activity.id,
          details: JSON.stringify({
            projectId: activity.projectId,
            projectCode: activity.project.code,
            projectName: activity.project.name,
            activityCode: activity.code,
            activityTitle: activity.title,
            previousBudget: prevAllocated,
            newBudget: newAmount,
            reason: cleanedReason,
          }),
        },
      });

      return { activityTitle: activity.title, allocatedBudget: newAmount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("adjustActivityBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Approve / Reject / Request Correction on Expenses                   */
/* ------------------------------------------------------------------ */

export async function approveExpense(
  expenseId: string,
  acknowledgeOverspend: boolean
): Promise<ActionResult<{ code: string; amount: number; projectName: string }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const out = await prisma.$transaction(async (tx) => {
      const e = await tx.expense.findFirst({
        where: { id: expenseId, project: scope },
        include: {
          project: {
            select: { id: true, name: true, allocatedBudget: true },
          },
          activity: {
            select: { id: true, code: true, title: true, allocatedBudget: true },
          },
        },
      });
      if (!e) throw new ActionError("Expense not found.");
      if (e.status !== "PENDING") {
        throw new ActionError("This expense was already reviewed.");
      }
      if (e.createdById === me.id) {
        throw new ActionError(
          "You recorded this expense yourself, so another manager must approve it."
        );
      }
      if (!e.billUrl) {
        throw new ActionError(
          "This expense has no bill attached, so it cannot be approved."
        );
      }

      const amount = Number(e.amount);
      const [
        projectApprovedAgg,
        projectSharedAgg,
        orgFundingAgg,
        activityApprovedAgg,
        activitySharedAgg,
      ] = await Promise.all([
        tx.expense.aggregate({
          where: { projectId: e.projectId, status: "APPROVED" },
          _sum: { amount: true },
        }),
        tx.sharedCost.aggregate({
          where: { projectId: e.projectId, status: "APPROVED" },
          _sum: { amount: true },
        }),
        tx.fundingRecord.aggregate({
          where: { status: "CONFIRMED", project: scope },
          _sum: { amount: true },
        }),
        e.activityId
          ? tx.expense.aggregate({
              where: { activityId: e.activityId, status: "APPROVED" },
              _sum: { amount: true },
            })
          : Promise.resolve({ _sum: { amount: null } }),
        e.activityId
          ? tx.sharedCostAllocation.aggregate({
              where: {
                activityId: e.activityId,
                sharedCost: { status: "APPROVED" },
              },
              _sum: { amount: true },
            })
          : Promise.resolve({ _sum: { amount: null } }),
      ]);

      const projectApproved = round2(
        Number(projectApprovedAgg._sum.amount ?? 0) +
          Number(projectSharedAgg._sum.amount ?? 0)
      );
      const projectAllocated = Number(e.project.allocatedBudget);
      const orgConfirmed = Number(orgFundingAgg._sum.amount ?? 0);
      const activityApproved = round2(
        Number(activityApprovedAgg._sum.amount ?? 0) +
          Number(activitySharedAgg._sum.amount ?? 0)
      );
      const activityAllocated = e.activity ? Number(e.activity.allocatedBudget) : 0;

      const exceedsProjectBudget =
        projectAllocated > 0
          ? round2(projectApproved + amount) > round2(projectAllocated)
          : round2(projectApproved + amount) > round2(orgConfirmed);
      const exceedsActivityBudget =
        e.activity && activityAllocated > 0
          ? round2(activityApproved + amount) > round2(activityAllocated)
          : false;
      const exceeds = exceedsProjectBudget || exceedsActivityBudget;

      if (exceeds && !acknowledgeOverspend) {
        throw new ActionError(
          "Spending will exceed the allocated budget. Tick the acknowledgement box first."
        );
      }

      const changed = await tx.expense.updateMany({
        where: { id: e.id, status: "PENDING" },
        data: {
          status: "APPROVED",
          reviewedById: me.id,
          reviewedAt: new Date(),
          reviewNote: null,
        },
      });
      if (changed.count !== 1) {
        throw new ActionError("This expense was already reviewed.");
      }

      await tx.notification.create({
        data: {
          userId: e.createdById,
          title: "Expense approved",
          message: `${e.referenceNo} (${npr(amount)}) was approved.`,
          type: "EXPENSE",
          link: "/finance/expenses",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "APPROVE_EXPENSE",
          module: "EXPENSE",
          recordId: e.id,
          details: JSON.stringify({
            code: e.referenceNo,
            amount,
            approvedBefore: projectApproved,
            approvedAfter: round2(projectApproved + amount),
            projectAllocatedBudget: projectAllocated,
            activityId: e.activityId,
            activityAllocatedBudget: activityAllocated,
            overspendAcknowledged: exceeds,
          }),
        },
      });

      return { code: e.referenceNo, amount, projectName: e.project.name };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("approveExpense", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function rejectExpense(
  expenseId: string,
  reason: string
): Promise<ActionResult<{ code: string; recordedBy: string }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const cleaned = reason.trim();
    if (!cleaned) {
      return {
        ok: false,
        error: "Rejection reason is required before rejecting this expense.",
      };
    }

    const out = await prisma.$transaction(async (tx) => {
      const e = await tx.expense.findFirst({
        where: { id: expenseId, project: scope },
        include: { createdBy: { select: { name: true, email: true } } },
      });
      if (!e) throw new ActionError("Expense not found.");
      if (e.createdById === me.id) {
        throw new ActionError(
          "You recorded this expense yourself, so another manager must review it."
        );
      }

      const changed = await tx.expense.updateMany({
        where: { id: e.id, status: "PENDING" },
        data: {
          status: "REJECTED",
          reviewedById: me.id,
          reviewedAt: new Date(),
          reviewNote: cleaned,
        },
      });
      if (changed.count !== 1) {
        throw new ActionError("This expense was already reviewed.");
      }

      await tx.notification.create({
        data: {
          userId: e.createdById,
          title: "Expense rejected",
          message: `${e.referenceNo} was rejected: ${cleaned}`,
          type: "EXPENSE",
          link: "/finance/expenses",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REJECT_EXPENSE",
          module: "EXPENSE",
          recordId: e.id,
          details: JSON.stringify({
            code: e.referenceNo,
            amount: Number(e.amount),
            reason: cleaned,
          }),
        },
      });

      return {
        code: e.referenceNo,
        recordedBy: e.createdBy.name ?? e.createdBy.email,
      };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("rejectExpense", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function requestExpenseCorrectionNotice(
  expenseId: string,
  reason: string
): Promise<ActionResult<{ code: string; recipientName: string }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const cleaned = reason.trim();
    if (!cleaned) {
      return { ok: false, error: "Enter what needs to be reversed or corrected." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const e = await tx.expense.findFirst({
        where: { id: expenseId, project: scope },
        include: { createdBy: { select: { id: true, name: true, email: true } } },
      });
      if (!e) throw new ActionError("Expense not found.");
      if (e.status !== "APPROVED") {
        throw new ActionError("Correction requests apply only to approved expenses.");
      }
      if (e.reversalOfCode) {
        throw new ActionError("Reversal entries cannot be reversed again.");
      }

      await tx.notification.create({
        data: {
          userId: e.createdById,
          title: `Correction requested for ${e.referenceNo}`,
          message: `${me.name ?? me.email} requested a reversal/correction on ${e.referenceNo} (${npr(Number(e.amount))}): ${cleaned}`,
          type: "EXPENSE",
          link: "/finance/expenses",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REQUEST_EXPENSE_CORRECTION",
          module: "EXPENSE",
          recordId: e.id,
          details: JSON.stringify({
            code: e.referenceNo,
            amount: Number(e.amount),
            reason: cleaned,
          }),
        },
      });

      return {
        code: e.referenceNo,
        recipientName: e.createdBy.name ?? e.createdBy.email,
      };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("requestExpenseCorrectionNotice", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Shared Costs Approval / Rejection                                   */
/* ------------------------------------------------------------------ */

export async function approveSharedCost(
  groupOrId: string,
  acknowledgeOverspend = false
): Promise<ActionResult<{ code: string; totalAmount: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const key = groupOrId.trim();
    if (!key) return { ok: false, error: "Shared cost record is required." };

    const out = await prisma.$transaction(async (tx) => {
      const rows = await tx.sharedCost.findMany({
        where: {
          project: scope,
          OR: [{ groupCode: key }, { id: key }],
        },
        include: {
          project: { select: { id: true, name: true, allocatedBudget: true } },
        },
      });
      if (rows.length === 0) throw new ActionError("Shared cost entry not found.");
      if (rows.some((r) => r.status !== "PENDING")) {
        throw new ActionError("This shared cost allocation was already reviewed.");
      }
      if (rows.some((r) => r.createdById === me.id)) {
        throw new ActionError(
          "You submitted this shared cost yourself, so another manager must approve it."
        );
      }

      let exceeds = false;
      for (const row of rows) {
        const allocBudget = Number(row.project.allocatedBudget);
        if (allocBudget <= 0) continue;
        const [expAgg, scAgg] = await Promise.all([
          tx.expense.aggregate({
            where: { projectId: row.projectId, status: "APPROVED" },
            _sum: { amount: true },
          }),
          tx.sharedCost.aggregate({
            where: { projectId: row.projectId, status: "APPROVED" },
            _sum: { amount: true },
          }),
        ]);
        const currentApproved = round2(
          Number(expAgg._sum.amount ?? 0) + Number(scAgg._sum.amount ?? 0)
        );
        if (round2(currentApproved + Number(row.amount)) > round2(allocBudget)) {
          exceeds = true;
        }
      }

      if (exceeds && !acknowledgeOverspend) {
        throw new ActionError(
          "Approving this shared cost exceeds an allocated project budget. Tick the acknowledgement box first."
        );
      }

      const now = new Date();
      const ids = rows.map((r) => r.id);
      const changed = await tx.sharedCost.updateMany({
        where: { id: { in: ids }, status: "PENDING" },
        data: {
          status: "APPROVED",
          reviewedById: me.id,
          reviewedAt: now,
          reviewNote: null,
        },
      });
      if (changed.count !== rows.length) {
        throw new ActionError("This shared cost allocation was already reviewed.");
      }

      const totalAmount = round2(
        rows.reduce((sum, r) => sum + Number(r.amount), 0)
      );
      const code = rows[0].groupCode || `SHC-${rows[0].id.slice(-6).toUpperCase()}`;

      await tx.notification.create({
        data: {
          userId: rows[0].createdById,
          title: "Shared cost approved",
          message: `${code} (${rows[0].title}, ${npr(totalAmount)}) was approved across ${rows.length} project(s).`,
          type: "EXPENSE",
          link: "/finance/shared-costs",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "APPROVE_SHARED_COST",
          module: "EXPENSE",
          recordId: rows[0].id,
          details: JSON.stringify({
            code,
            title: rows[0].title,
            totalAmount,
            projects: rows.map((r) => ({
              projectId: r.projectId,
              projectName: r.project.name,
              amount: Number(r.amount),
            })),
            overspendAcknowledged: exceeds,
          }),
        },
      });

      return { code, totalAmount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("approveSharedCost", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function rejectSharedCost(
  groupOrId: string,
  reason: string
): Promise<ActionResult<{ code: string }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const key = groupOrId.trim();
    const cleaned = reason.trim();
    if (!key) return { ok: false, error: "Shared cost record is required." };
    if (!cleaned) {
      return { ok: false, error: "Rejection reason is required before rejecting." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const rows = await tx.sharedCost.findMany({
        where: {
          project: scope,
          OR: [{ groupCode: key }, { id: key }],
        },
      });
      if (rows.length === 0) throw new ActionError("Shared cost entry not found.");
      if (rows.some((r) => r.createdById === me.id)) {
        throw new ActionError(
          "You submitted this shared cost yourself, so another manager must review it."
        );
      }

      const ids = rows.map((r) => r.id);
      const changed = await tx.sharedCost.updateMany({
        where: { id: { in: ids }, status: "PENDING" },
        data: {
          status: "REJECTED",
          reviewedById: me.id,
          reviewedAt: new Date(),
          reviewNote: cleaned,
        },
      });
      if (changed.count !== rows.length) {
        throw new ActionError("This shared cost allocation was already reviewed.");
      }

      const totalAmount = round2(
        rows.reduce((sum, r) => sum + Number(r.amount), 0)
      );
      const code = rows[0].groupCode || `SHC-${rows[0].id.slice(-6).toUpperCase()}`;

      await tx.notification.create({
        data: {
          userId: rows[0].createdById,
          title: "Shared cost rejected",
          message: `${code} (${rows[0].title}) was rejected: ${cleaned}`,
          type: "EXPENSE",
          link: "/finance/shared-costs",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REJECT_SHARED_COST",
          module: "EXPENSE",
          recordId: rows[0].id,
          details: JSON.stringify({
            code,
            title: rows[0].title,
            totalAmount,
            reason: cleaned,
          }),
        },
      });

      return { code };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("rejectSharedCost", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Project Closure & Remaining Fund Settlement                         */
/* ------------------------------------------------------------------ */

export async function initiateProjectClosure(input: {
  projectId: string;
  settlementMethod: ClosureSettlementChoice;
  agreementRef?: string;
  decisionNotes: string;
}): Promise<ActionResult<{ projectName: string; remainingBalance: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const projectId = input.projectId.trim();
    const decisionNotes = input.decisionNotes.trim();
    const agreementRef = input.agreementRef?.trim() || null;

    if (!projectId) return { ok: false, error: "Choose a project to close." };
    if (!decisionNotes) {
      return {
        ok: false,
        error: "Document the donor agreement settlement decision before initiating closure.",
      };
    }

    const out = await prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: projectId, ...scope, status: { not: "CANCELLED" } },
        select: { id: true, code: true, name: true, status: true },
      });
      if (!project) throw new ActionError("Project not found.");

      const existingActive = await tx.projectClosure.findFirst({
        where: {
          projectId: project.id,
          status: { in: ["PENDING_APPROVAL", "APPROVED"] },
        },
        select: { id: true, status: true },
      });
      if (existingActive) {
        throw new ActionError(
          existingActive.status === "APPROVED"
            ? `${project.name} already has an approved closure.`
            : `${project.name} already has a closure waiting for approval.`
        );
      }

      const [
        confirmedAgg,
        approvedExpAgg,
        approvedSharedAgg,
        pendingExpCount,
        pendingSharedCount,
      ] = await Promise.all([
        tx.fundingRecord.aggregate({
          where: { projectId: project.id, status: "CONFIRMED" },
          _sum: { amount: true },
        }),
        tx.expense.aggregate({
          where: { projectId: project.id, status: "APPROVED" },
          _sum: { amount: true },
        }),
        tx.sharedCost.aggregate({
          where: { projectId: project.id, status: "APPROVED" },
          _sum: { amount: true },
        }),
        tx.expense.count({
          where: { projectId: project.id, status: "PENDING" },
        }),
        tx.sharedCost.count({
          where: { projectId: project.id, status: "PENDING" },
        }),
      ]);

      const pendingTotal = pendingExpCount + pendingSharedCount;
      if (pendingTotal > 0) {
        throw new ActionError(
          `Resolve all ${pendingTotal} pending expense(s)/shared cost(s) on ${project.name} before initiating closure.`
        );
      }

      const confirmedFunding = round2(Number(confirmedAgg._sum.amount ?? 0));
      const approvedSpending = round2(
        Number(approvedExpAgg._sum.amount ?? 0) +
          Number(approvedSharedAgg._sum.amount ?? 0)
      );
      const remainingBalance = round2(confirmedFunding - approvedSpending);

      if (remainingBalance > 0 && input.settlementMethod === "NO_BALANCE") {
        throw new ActionError(
          `Remaining confirmed balance is ${npr(remainingBalance)}. Select Return to Donor, Carry Forward, or Reallocate with Donor Approval.`
        );
      }
      if (
        remainingBalance > 0 &&
        input.settlementMethod === "REALLOCATE_WITH_APPROVAL" &&
        !agreementRef
      ) {
        throw new ActionError(
          "Enter the donor agreement reference authorizing reallocation."
        );
      }

      const created = await tx.projectClosure.create({
        data: {
          projectId: project.id,
          initiatedById: me.id,
          confirmedFunding,
          approvedSpending,
          remainingBalance,
          pendingExpensesCount: 0,
          settlementMethod: input.settlementMethod as ClosureSettlementMethod,
          agreementRef,
          decisionNotes,
          status: "PENDING_APPROVAL",
        },
        select: { id: true },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "INITIATE_PROJECT_CLOSURE",
          module: "CLOSURE",
          recordId: created.id,
          details: JSON.stringify({
            projectCode: project.code,
            projectName: project.name,
            confirmedFunding,
            approvedSpending,
            remainingBalance,
            settlementMethod: input.settlementMethod,
            agreementRef,
            decisionNotes,
          }),
        },
      });

      return { projectName: project.name, remainingBalance };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("initiateProjectClosure", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function approveProjectClosure(
  closureId: string,
  reviewNote?: string
): Promise<ActionResult<{ projectName: string }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const out = await prisma.$transaction(async (tx) => {
      const closure = await tx.projectClosure.findFirst({
        where: { id: closureId, project: scope },
        include: { project: { select: { id: true, code: true, name: true } } },
      });
      if (!closure) throw new ActionError("Closure record not found.");
      if (closure.status !== "PENDING_APPROVAL") {
        throw new ActionError("This closure record was already reviewed.");
      }

      const [pendingExpCount, pendingSharedCount] = await Promise.all([
        tx.expense.count({
          where: { projectId: closure.projectId, status: "PENDING" },
        }),
        tx.sharedCost.count({
          where: { projectId: closure.projectId, status: "PENDING" },
        }),
      ]);
      if (pendingExpCount + pendingSharedCount > 0) {
        throw new ActionError(
          "Pending expenses or shared costs appeared since initiation. Resolve them before finalizing closure."
        );
      }

      const now = new Date();
      const changed = await tx.projectClosure.updateMany({
        where: { id: closure.id, status: "PENDING_APPROVAL" },
        data: {
          status: "APPROVED",
          approvedById: me.id,
          closedAt: now,
          reviewNote: reviewNote?.trim() || null,
        },
      });
      if (changed.count !== 1) {
        throw new ActionError("This closure record was already reviewed.");
      }

      await tx.project.update({
        where: { id: closure.projectId },
        data: { status: "COMPLETED" },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "APPROVE_PROJECT_CLOSURE",
          module: "CLOSURE",
          recordId: closure.id,
          details: JSON.stringify({
            projectCode: closure.project.code,
            projectName: closure.project.name,
            remainingBalance: Number(closure.remainingBalance),
            settlementMethod: closure.settlementMethod,
            reason: reviewNote?.trim() || "Closure finalized",
          }),
        },
      });

      return { projectName: closure.project.name };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("approveProjectClosure", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function rejectProjectClosure(
  closureId: string,
  reason: string
): Promise<ActionResult<{ projectName: string }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const cleaned = reason.trim();
    if (!cleaned) {
      return { ok: false, error: "Provide a reason to return/reject this closure." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const closure = await tx.projectClosure.findFirst({
        where: { id: closureId, project: scope },
        include: { project: { select: { code: true, name: true } } },
      });
      if (!closure) throw new ActionError("Closure record not found.");
      if (closure.status !== "PENDING_APPROVAL") {
        throw new ActionError("This closure record was already reviewed.");
      }

      const changed = await tx.projectClosure.updateMany({
        where: { id: closure.id, status: "PENDING_APPROVAL" },
        data: {
          status: "REJECTED",
          approvedById: me.id,
          reviewNote: cleaned,
        },
      });
      if (changed.count !== 1) {
        throw new ActionError("This closure record was already reviewed.");
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REJECT_PROJECT_CLOSURE",
          module: "CLOSURE",
          recordId: closure.id,
          details: JSON.stringify({
            projectCode: closure.project.code,
            projectName: closure.project.name,
            reason: cleaned,
          }),
        },
      });

      return { projectName: closure.project.name };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("rejectProjectClosure", e);
    return { ok: false, error: errMsg(e) };
  }
}
