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
  computeRemainingCash,
  round2,
} from "@/lib/metrics";

/* ------------------------------------------------------------------ */
/* Types                                                               */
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
  approvedExpenses: number;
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
  budget: number; // 1. Planned Budget (PM sets & edits with audit reason)
  confirmedFunding: number; // 2. Confirmed Funding (from Funding module, per project)
  approvedDirectExpenses: number;
  approvedSharedCosts: number;
  approvedExpenses: number; // 3. Approved Spending (direct + shared)
  pendingExpenses: number;
  remainingBudget: number; // budget - approvedExpenses
  remainingConfirmedFunding: number; // confirmedFunding - approvedExpenses
  utilizationPct: number; // approvedExpenses / budget * 100
  isOverrun: boolean;
  exceedsPlannedBudget: boolean;
  exceedsConfirmedFunding: boolean;
  overrunAmount: number;
  allocatedToActivities: number;
  unallocatedForActivities: number; // budget - allocatedToActivities
  startDate: string;
  endDate: string;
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

export type UnifiedExpenseRecord = {
  id: string; // Expense.id or SharedCost groupKey
  recordKind: "direct" | "shared";
  code: string;
  title: string;
  description?: string;
  projectId: string; // Primary projectId (or first project for multi-project shared cost)
  projectCode: string;
  projectName: string;
  activityId: string | null;
  link: ExpenseLink;
  category: string;
  amount: number;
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
  version: string; // ISO updatedAt timestamp for optimistic concurrency check
  reviewedBy?: string;
  reviewedOn?: string;
  rejectionReason?: string;
  notes?: string;
  resubmittedFromCode?: string;
  reversalOfCode?: string;
  allocationMethod?: "Equal" | "Proportional" | "Manual";
  projectShares?: SharedCostProjectShare[];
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
  createdAt: string; // full ISO timestamp
};

export type ClosureSettlementChoice =
  | "RETURN_TO_DONOR"
  | "CARRY_FORWARD"
  | "REALLOCATE_WITH_APPROVAL"
  | "NO_BALANCE";

export type ExpenseSummary = {
  totalPlannedBudget: number;
  totalConfirmedFunding: number;
  totalApprovedSpending: number;
  totalApprovedDirect: number;
  totalApprovedShared: number;
  totalPendingSpending: number;
  remainingConfirmedFunding: number;
  pendingCount: number;
};

export type ExpenseRecordsFilter = {
  search?: string;
  status?: "All" | ExpenseStatus;
  kind?: "ALL" | "DIRECT" | "SHARED";
  projectId?: string;
  page?: number;
  pageSize?: number;
};

export type ExpenseRecordsPageResult = {
  items: UnifiedExpenseRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type ExpensePageData = {
  currentUser: { id: string; name: string };
  summary: ExpenseSummary;
  projects: ProjectInfo[];
  activities: ActivityBudgetInfo[];
  budgetHistory: BudgetHistoryEntry[];
  recordsPage: ExpenseRecordsPageResult;
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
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
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;

async function shouldNotifyFinanceUser(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  userId: string,
  kind: "expense" | "sharedCost"
): Promise<boolean> {
  const settings = await tx.userSettings.findUnique({
    where: { userId },
    select: {
      emailProjectCompleted: true,
      emailSharedCostUpdates: true,
    },
  });
  if (!settings) return true;
  return kind === "sharedCost"
    ? settings.emailSharedCostUpdates
    : settings.emailProjectCompleted;
}

/** Integer-paisa summation to avoid JS floating-point drift when summing currency. */
function addPaisa(map: Map<string, number>, key: string, amount: number) {
  const paisa = Math.round(amount * 100);
  map.set(key, (map.get(key) ?? 0) + paisa);
}

function fromPaisa(paisa: number | undefined): number {
  return round2((paisa ?? 0) / 100);
}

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
/* Read (Summary + Budgets + Filtered/Paginated Expense Records)       */
/* ------------------------------------------------------------------ */

function filterAndPaginateRecords(
  records: UnifiedExpenseRecord[],
  filter?: ExpenseRecordsFilter
): ExpenseRecordsPageResult {
  const search = (filter?.search ?? "").trim().toLowerCase();
  const statusFilter = filter?.status ?? "All";
  const kindFilter = filter?.kind ?? "ALL";
  const projectFilter = filter?.projectId ?? "ALL";
  const pageSize = Math.min(Math.max(filter?.pageSize ?? 20, 5), 100);

  const filtered = records.filter((r) => {
    if (statusFilter !== "All" && r.status !== statusFilter) return false;
    if (kindFilter === "DIRECT" && r.recordKind !== "direct") return false;
    if (kindFilter === "SHARED" && r.recordKind !== "shared") return false;
    if (projectFilter !== "ALL") {
      if (r.recordKind === "direct") {
        if (r.projectId !== projectFilter) return false;
      } else if (!r.projectShares?.some((ps) => ps.projectId === projectFilter)) {
        return false;
      }
    }
    if (search) {
      const hay = [
        r.code,
        r.title,
        r.category,
        r.payee,
        r.invoiceRef,
        r.projectCode,
        r.projectName,
        r.recordedBy,
        r.link.kind === "activity" ? `${r.link.code} ${r.link.name}` : r.link.category,
        ...(r.projectShares?.map((ps) => `${ps.projectCode} ${ps.projectName}`) ?? []),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(filter?.page ?? 1, 1), totalPages);
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages,
  };
}

export async function getExpensePageData(
  filter?: ExpenseRecordsFilter
): Promise<ActionResult<ExpensePageData>> {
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
      auditRows,
    ] = await Promise.all([
      prisma.project.findMany({
        where: { ...scope, status: { not: "CANCELLED" } },
        select: {
          id: true,
          code: true,
          name: true,
          budget: true,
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
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
        include: {
          project: { select: { id: true, code: true, name: true } },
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
          createdBy: { select: { id: true, name: true, email: true, role: true } },
          reviewedBy: { select: { name: true, email: true } },
          allocations: {
            include: {
              activity: { select: { id: true, code: true, title: true } },
            },
          },
        },
      }),
      prisma.auditLog.findMany({
        where: {
          module: { in: ["BUDGET", "CLOSURE"] },
          ...(me.role === "SUPER_ADMIN"
            ? {}
            : { user: { organizationId: me.organizationId ?? "__none__" } }),
        },
        orderBy: { createdAt: "desc" },
        take: 60,
        include: {
          user: { select: { name: true, email: true } },
        },
      }),
    ]);

    const fundingByProjectPaisa = new Map<string, number>();
    let totalConfirmedPaisa = 0;
    for (const f of fundingRows) {
      const p = Math.round(Number(f._sum.amount ?? 0) * 100);
      fundingByProjectPaisa.set(f.projectId, p);
      totalConfirmedPaisa += p;
    }

    const activityDirectApprovedPaisa = new Map<string, number>();
    const activityDirectPendingPaisa = new Map<string, number>();
    const projectDirectApprovedPaisa = new Map<string, number>();
    const projectDirectPendingPaisa = new Map<string, number>();

    let totalApprovedDirectPaisa = 0;
    let totalPendingDirectPaisa = 0;
    let pendingDirectCount = 0;

    const directRecords: UnifiedExpenseRecord[] = expenseRows.map((e) => {
      const amt = Number(e.amount);
      const status = mapExpenseStatus(e.status);
      if (status === "Approved") {
        totalApprovedDirectPaisa += Math.round(amt * 100);
        addPaisa(projectDirectApprovedPaisa, e.projectId, amt);
        if (e.activityId) addPaisa(activityDirectApprovedPaisa, e.activityId, amt);
      } else if (status === "Pending") {
        pendingDirectCount += 1;
        if (amt > 0) {
          totalPendingDirectPaisa += Math.round(amt * 100);
          addPaisa(projectDirectPendingPaisa, e.projectId, amt);
          if (e.activityId) addPaisa(activityDirectPendingPaisa, e.activityId, amt);
        }
      }

      return {
        id: e.id,
        recordKind: "direct",
        code: e.referenceNo,
        title: e.title,
        description: e.description ?? undefined,
        projectId: e.projectId,
        projectCode: e.project.code,
        projectName: e.project.name,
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
        amount: amt,
        payee: e.payee ?? "Not recorded",
        invoiceRef: e.invoiceRef ?? "Not recorded",
        billFile: billFileName(e.billUrl),
        billUrl: e.billUrl,
        recordedById: e.createdBy.id,
        recordedBy: e.createdBy.name ?? e.createdBy.email,
        recordedByRole: ROLE_LABEL[e.createdBy.role] ?? "Finance",
        claimedBy: e.claimedBy ? e.claimedBy.name ?? e.claimedBy.email : undefined,
        date: isoDay(e.expenseDate),
        status,
        version: e.updatedAt.toISOString(),
        reviewedBy: e.reviewedBy ? e.reviewedBy.name ?? e.reviewedBy.email : undefined,
        reviewedOn: e.reviewedAt ? isoDay(e.reviewedAt) : undefined,
        rejectionReason: e.status === "REJECTED" ? e.reviewNote ?? undefined : undefined,
        notes: e.notes ?? undefined,
        resubmittedFromCode: e.resubmittedFromCode ?? undefined,
        reversalOfCode: e.reversalOfCode ?? undefined,
      };
    });

    const projectSharedApprovedPaisa = new Map<string, number>();
    const projectSharedPendingPaisa = new Map<string, number>();
    const activitySharedApprovedPaisa = new Map<string, number>();
    const activitySharedPendingPaisa = new Map<string, number>();

    let totalApprovedSharedPaisa = 0;
    let totalPendingSharedPaisa = 0;

    type SharedGroupBucket = {
      record: UnifiedExpenseRecord;
      totalPaisa: number;
      maxUpdatedMs: number;
    };
    const sharedGroups = new Map<string, SharedGroupBucket>();

    for (const sc of sharedCostRows) {
      const amt = Number(sc.amount);
      const status = mapExpenseStatus(sc.status);

      if (status === "Approved") {
        totalApprovedSharedPaisa += Math.round(amt * 100);
        addPaisa(projectSharedApprovedPaisa, sc.projectId, amt);
        for (const alloc of sc.allocations) {
          addPaisa(activitySharedApprovedPaisa, alloc.activityId, Number(alloc.amount));
        }
      } else if (status === "Pending" && amt > 0) {
        totalPendingSharedPaisa += Math.round(amt * 100);
        addPaisa(projectSharedPendingPaisa, sc.projectId, amt);
        for (const alloc of sc.allocations) {
          addPaisa(activitySharedPendingPaisa, alloc.activityId, Number(alloc.amount));
        }
      }

      const key = sc.groupCode || sc.id;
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

      const existing = sharedGroups.get(key);
      const updatedMs = sc.updatedAt.getTime();
      if (!existing) {
        sharedGroups.set(key, {
          totalPaisa: Math.round(amt * 100),
          maxUpdatedMs: updatedMs,
          record: {
            id: key,
            recordKind: "shared",
            code: sc.groupCode || `SHC-${sc.id.slice(-6).toUpperCase()}`,
            title: sc.title,
            description: sc.description ?? undefined,
            projectId: sc.project.id,
            projectCode: sc.project.code,
            projectName: sc.project.name,
            activityId: null,
            link: { kind: "shared", category: sc.category || "General" },
            category: sc.category || "General",
            amount: amt,
            payee: "Shared Cost Allocation",
            invoiceRef: sc.groupCode || "Shared Cost",
            billFile: sc.billUrl ? billFileName(sc.billUrl) : "No bill attached",
            billUrl: sc.billUrl ?? null,
            recordedById: sc.createdBy.id,
            recordedBy: sc.createdBy.name ?? sc.createdBy.email,
            recordedByRole: ROLE_LABEL[sc.createdBy.role] ?? "Finance",
            date: isoDay(sc.costDate),
            status,
            version: sc.updatedAt.toISOString(),
            reviewedBy: sc.reviewedBy
              ? sc.reviewedBy.name ?? sc.reviewedBy.email
              : undefined,
            reviewedOn: sc.reviewedAt ? isoDay(sc.reviewedAt) : undefined,
            rejectionReason:
              sc.status === "REJECTED" ? sc.reviewNote ?? undefined : undefined,
            notes: sc.description ?? undefined,
            allocationMethod: mapMethodLabel(sc.allocationMethod || "MANUAL"),
            projectShares: [projectShare],
          },
        });
      } else {
        existing.totalPaisa += Math.round(amt * 100);
        existing.record.amount = fromPaisa(existing.totalPaisa);
        existing.record.projectShares?.push(projectShare);
        if (updatedMs > existing.maxUpdatedMs) {
          existing.maxUpdatedMs = updatedMs;
          existing.record.version = new Date(updatedMs).toISOString();
        }
        if (!existing.record.billUrl && sc.billUrl) {
          existing.record.billUrl = sc.billUrl;
          existing.record.billFile = billFileName(sc.billUrl);
        }
        if ((existing.record.projectShares?.length ?? 0) > 1) {
          existing.record.projectName = `${existing.record.projectShares!.length} projects`;
        }
      }
    }

    const sharedRecords = Array.from(sharedGroups.values()).map((b) => b.record);
    const pendingSharedCount = sharedRecords.filter((s) => s.status === "Pending").length;

    const statusRank: Record<ExpenseStatus, number> = {
      Pending: 0,
      Approved: 1,
      Rejected: 2,
      Withdrawn: 3,
    };
    const unifiedRecords = [...directRecords, ...sharedRecords].sort(
      (a, b) =>
        statusRank[a.status] - statusRank[b.status] ||
        b.version.localeCompare(a.version) ||
        b.date.localeCompare(a.date) ||
        b.code.localeCompare(a.code)
    );

    const activitySumByProjectPaisa = new Map<string, number>();
    const activities: ActivityBudgetInfo[] = activityRows.map((a) => {
      const alloc = Number(a.allocatedBudget);
      addPaisa(activitySumByProjectPaisa, a.projectId, alloc);
      const directApp = fromPaisa(activityDirectApprovedPaisa.get(a.id));
      const sharedApp = fromPaisa(activitySharedApprovedPaisa.get(a.id));
      const totalApp = round2(directApp + sharedApp);
      const totalPend = round2(
        fromPaisa(activityDirectPendingPaisa.get(a.id)) +
          fromPaisa(activitySharedPendingPaisa.get(a.id))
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

    let totalPlannedPaisa = 0;
    const projects: ProjectInfo[] = projectRows.map((p) => {
      const planned = Number(p.budget);
      totalPlannedPaisa += Math.round(planned * 100);
      const actSum = fromPaisa(activitySumByProjectPaisa.get(p.id));
      const directApp = fromPaisa(projectDirectApprovedPaisa.get(p.id));
      const sharedApp = fromPaisa(projectSharedApprovedPaisa.get(p.id));
      const totalApp = round2(directApp + sharedApp);
      const totalPend = round2(
        fromPaisa(projectDirectPendingPaisa.get(p.id)) +
          fromPaisa(projectSharedPendingPaisa.get(p.id))
      );
      const confirmed = fromPaisa(fundingByProjectPaisa.get(p.id));

      const metrics = computeBudgetMetrics({
        allocatedBudget: planned,
        approvedExpenses: totalApp,
        pendingExpenses: totalPend,
      });

      const exceedsPlannedBudget = planned > 0 && totalApp > planned;
      const exceedsConfirmedFunding = totalApp > confirmed;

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
        budget: round2(planned),
        confirmedFunding: confirmed,
        approvedDirectExpenses: directApp,
        approvedSharedCosts: sharedApp,
        approvedExpenses: totalApp,
        pendingExpenses: totalPend,
        remainingBudget: metrics.remainingBudget,
        remainingConfirmedFunding: computeRemainingCash(confirmed, totalApp),
        utilizationPct: metrics.utilizationPct,
        isOverrun: exceedsPlannedBudget || exceedsConfirmedFunding,
        exceedsPlannedBudget,
        exceedsConfirmedFunding,
        overrunAmount: round2(
          Math.max(
            exceedsPlannedBudget ? totalApp - planned : 0,
            exceedsConfirmedFunding ? totalApp - confirmed : 0
          )
        ),
        allocatedToActivities: actSum,
        unallocatedForActivities: round2(planned - actSum),
        startDate: isoDay(p.startDate),
        endDate: isoDay(p.endDate),
        status: p.status,
        costPerResult,
      };
    });

    const totalConfirmedFunding = fromPaisa(totalConfirmedPaisa);
    const totalApprovedDirect = fromPaisa(totalApprovedDirectPaisa);
    const totalApprovedShared = fromPaisa(totalApprovedSharedPaisa);
    const totalApprovedSpending = round2(totalApprovedDirect + totalApprovedShared);

    const summary: ExpenseSummary = {
      totalPlannedBudget: fromPaisa(totalPlannedPaisa),
      totalConfirmedFunding,
      totalApprovedSpending,
      totalApprovedDirect,
      totalApprovedShared,
      totalPendingSpending: round2(
        fromPaisa(totalPendingDirectPaisa) + fromPaisa(totalPendingSharedPaisa)
      ),
      remainingConfirmedFunding: computeRemainingCash(
        totalConfirmedFunding,
        totalApprovedSpending
      ),
      pendingCount: pendingDirectCount + pendingSharedCount,
    };

    const budgetHistory: BudgetHistoryEntry[] = auditRows.map((a) => {
      let parsed: Record<string, unknown> = {};
      if (a.details) {
        try {
          parsed = JSON.parse(a.details) as Record<string, unknown>;
        } catch {
          parsed = { reason: a.details };
        }
      }
      return {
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
          typeof parsed.previousBudget === "number" ? parsed.previousBudget : undefined,
        newBudget: typeof parsed.newBudget === "number" ? parsed.newBudget : undefined,
        reason:
          typeof parsed.reason === "string"
            ? parsed.reason
            : typeof parsed.note === "string"
            ? parsed.note
            : typeof parsed.decisionNotes === "string"
            ? parsed.decisionNotes
            : undefined,
        actorName: a.user ? a.user.name ?? a.user.email : "System",
        createdAt: a.createdAt.toISOString(),
      };
    });

    return {
      ok: true,
      data: {
        currentUser: { id: me.id, name: me.name ?? me.email },
        summary,
        projects,
        activities,
        budgetHistory,
        recordsPage: filterAndPaginateRecords(unifiedRecords, filter),
      },
    };
  } catch (e) {
    console.error("getExpensePageData", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Project Planned Budget Update (Option C)                            */
/* ------------------------------------------------------------------ */

export async function updateProjectPlannedBudget(
  projectId: string,
  newBudgetInput: number,
  reason: string
): Promise<ActionResult<{ projectName: string; budget: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const newBudget = round2(Number(newBudgetInput));
    if (!Number.isFinite(newBudget) || newBudget <= 0) {
      return { ok: false, error: "Planned budget must be greater than 0 NPR." };
    }
    const cleanedReason = reason.trim();
    if (!cleanedReason) {
      return { ok: false, error: "A reason is required to change a project budget." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const [project, activityAgg, approvedExpenseAgg, approvedSharedAgg] =
        await Promise.all([
          tx.project.findFirst({
            where: { id: projectId, ...scope, status: { not: "CANCELLED" } },
            select: { id: true, code: true, name: true, budget: true },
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
      const prevBudget = Number(project.budget);
      const activitySum = round2(Number(activityAgg._sum.allocatedBudget ?? 0));
      const approvedProjectSpend = round2(
        Number(approvedExpenseAgg._sum.amount ?? 0) +
          Number(approvedSharedAgg._sum.amount ?? 0)
      );

      if (newBudget < approvedProjectSpend) {
        throw new ActionError(
          `Cannot reduce planned budget below already approved spending (${npr(approvedProjectSpend)}).`
        );
      }
      if (newBudget < activitySum) {
        throw new ActionError(
          `Cannot reduce planned budget below the ${npr(activitySum)} allocated to its activities.`
        );
      }

      await tx.project.update({
        where: { id: project.id },
        data: { budget: newBudget, allocatedBudget: newBudget },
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
            previousBudget: prevBudget,
            newBudget,
            reason: cleanedReason,
          }),
        },
      });

      return { projectName: project.name, budget: newBudget };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("updateProjectPlannedBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Activity Budget Set & Adjustment (capped by Project Planned Budget) */
/* ------------------------------------------------------------------ */

export async function setActivityBudget(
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
          project: { select: { code: true, name: true, budget: true } },
        },
      });
      if (!activity) throw new ActionError("Activity not found.");

      const prevAllocated = Number(activity.allocatedBudget);
      const cleanedReason = reason.trim();
      if (prevAllocated > 0 && !cleanedReason) {
        throw new ActionError("A reason is required to adjust an existing activity budget.");
      }

      const projectPlannedBudget = Number(activity.project.budget);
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
          `Cannot reduce ${activity.code} budget below approved spending (${npr(approvedActivitySpend)}).`
        );
      }

      const siblingSum = Number(siblingAgg._sum.allocatedBudget ?? 0);
      if (
        projectPlannedBudget > 0 &&
        round2(siblingSum + newAmount) > round2(projectPlannedBudget)
      ) {
        const maxAllowed = round2(Math.max(0, projectPlannedBudget - siblingSum));
        throw new ActionError(
          `Total activity budgets cannot exceed ${activity.project.name}'s planned budget (${npr(projectPlannedBudget)}). Maximum for ${activity.code}: ${npr(maxAllowed)}.`
        );
      }

      await tx.activity.update({
        where: { id: activity.id },
        data: { allocatedBudget: newAmount },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: prevAllocated > 0 ? "ADJUST_ACTIVITY_BUDGET" : "ALLOCATE_ACTIVITY_BUDGET",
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
            reason: cleanedReason || "Initial activity budget",
          }),
        },
      });

      return { activityTitle: activity.title, allocatedBudget: newAmount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("setActivityBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Approve / Reject / Request Correction on Direct Expenses            */
/* ------------------------------------------------------------------ */

export async function approveExpense(
  expenseId: string,
  acknowledgeOverspend: boolean,
  expectedVersion: string
): Promise<ActionResult<{ code: string; amount: number; projectName: string }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const parsedVersion = new Date(expectedVersion);
    if (!expectedVersion || Number.isNaN(parsedVersion.getTime())) {
      return { ok: false, error: "Invalid expense version. Refresh and try again." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const e = await tx.expense.findFirst({
        where: { id: expenseId, project: scope },
        include: {
          project: { select: { id: true, name: true, budget: true } },
          activity: {
            select: { id: true, code: true, title: true, allocatedBudget: true },
          },
        },
      });
      if (!e) throw new ActionError("Expense not found.");
      if (e.status !== "PENDING") {
        throw new ActionError("This expense was already reviewed.");
      }
      if (e.updatedAt.getTime() !== parsedVersion.getTime()) {
        throw new ActionError(
          "This expense was modified while you were reviewing it. Refresh and check the latest details."
        );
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
        projectFundingAgg,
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
          where: { projectId: e.projectId, status: "CONFIRMED" },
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
      const projectedSpend = round2(projectApproved + amount);
      const projectPlanned = Number(e.project.budget);
      const projectConfirmed = Number(projectFundingAgg._sum.amount ?? 0);

      const activityApproved = round2(
        Number(activityApprovedAgg._sum.amount ?? 0) +
          Number(activitySharedAgg._sum.amount ?? 0)
      );
      const activityAllocated = e.activity ? Number(e.activity.allocatedBudget) : 0;

      const exceedsPlannedBudget =
        projectPlanned > 0 && projectedSpend > round2(projectPlanned);
      const exceedsConfirmedFunding = projectedSpend > round2(projectConfirmed);
      const exceedsActivityBudget =
        e.activity && activityAllocated > 0
          ? round2(activityApproved + amount) > round2(activityAllocated)
          : false;
      const exceeds =
        exceedsPlannedBudget || exceedsConfirmedFunding || exceedsActivityBudget;

      if (exceeds && !acknowledgeOverspend) {
        throw new ActionError(
          "Spending exceeds project/activity limits or confirmed funding. Tick the acknowledgement box first."
        );
      }

      const changed = await tx.expense.updateMany({
        where: { id: e.id, status: "PENDING", updatedAt: parsedVersion },
        data: {
          status: "APPROVED",
          reviewedById: me.id,
          reviewedAt: new Date(),
          reviewNote: null,
        },
      });
      if (changed.count !== 1) {
        throw new ActionError(
          "This expense was modified or already reviewed. Refresh and try again."
        );
      }

      if (await shouldNotifyFinanceUser(tx, e.createdById, "expense")) {
        await tx.notification.create({
          data: {
            userId: e.createdById,
            title: "Expense approved",
            message: `${e.referenceNo} (${npr(amount)}) was approved.`,
            type: "EXPENSE",
            link: "/finance/expenses",
          },
        });
      }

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
            approvedAfter: projectedSpend,
            projectPlannedBudget: projectPlanned,
            projectConfirmedFunding: projectConfirmed,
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

      if (await shouldNotifyFinanceUser(tx, e.createdById, "expense")) {
        await tx.notification.create({
          data: {
            userId: e.createdById,
            title: "Expense rejected",
            message: `${e.referenceNo} was rejected: ${cleaned}`,
            type: "EXPENSE",
            link: "/finance/expenses",
          },
        });
      }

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
  acknowledgeOverspend = false,
  expectedVersion?: string
): Promise<ActionResult<{ code: string; totalAmount: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const key = groupOrId.trim();
    if (!key) return { ok: false, error: "Shared cost record is required." };

    const parsedVersion = expectedVersion ? new Date(expectedVersion) : null;
    if (expectedVersion && (!parsedVersion || Number.isNaN(parsedVersion.getTime()))) {
      return { ok: false, error: "Invalid shared cost version. Refresh and try again." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const rows = await tx.sharedCost.findMany({
        where: {
          project: scope,
          OR: [{ groupCode: key }, { id: key }],
        },
        include: {
          project: { select: { id: true, name: true, budget: true } },
        },
      });
      if (rows.length === 0) throw new ActionError("Shared cost entry not found.");
      if (rows.some((r) => r.status !== "PENDING")) {
        throw new ActionError("This shared cost allocation was already reviewed.");
      }
      if (parsedVersion) {
        const latestMs = Math.max(...rows.map((r) => r.updatedAt.getTime()));
        if (latestMs !== parsedVersion.getTime()) {
          throw new ActionError(
            "This shared cost allocation was modified while you were reviewing it. Refresh and try again."
          );
        }
      }
      if (rows.some((r) => r.createdById === me.id)) {
        throw new ActionError(
          "You submitted this shared cost yourself, so another manager must approve it."
        );
      }

      let exceeds = false;
      for (const row of rows) {
        const plannedBudget = Number(row.project.budget);
        const [expAgg, scAgg, fundAgg] = await Promise.all([
          tx.expense.aggregate({
            where: { projectId: row.projectId, status: "APPROVED" },
            _sum: { amount: true },
          }),
          tx.sharedCost.aggregate({
            where: { projectId: row.projectId, status: "APPROVED" },
            _sum: { amount: true },
          }),
          tx.fundingRecord.aggregate({
            where: { projectId: row.projectId, status: "CONFIRMED" },
            _sum: { amount: true },
          }),
        ]);
        const currentApproved = round2(
          Number(expAgg._sum.amount ?? 0) + Number(scAgg._sum.amount ?? 0)
        );
        const after = round2(currentApproved + Number(row.amount));
        const projectConfirmed = Number(fundAgg._sum.amount ?? 0);
        if (
          (plannedBudget > 0 && after > round2(plannedBudget)) ||
          after > round2(projectConfirmed)
        ) {
          exceeds = true;
        }
      }

      if (exceeds && !acknowledgeOverspend) {
        throw new ActionError(
          "Approving this shared cost exceeds project budget or confirmed funding. Tick the acknowledgement box first."
        );
      }

      const now = new Date();
      const ids = rows.map((r) => r.id);
      const changed = await tx.sharedCost.updateMany({
        where: {
          id: { in: ids },
          status: "PENDING",
          ...(parsedVersion ? { updatedAt: { lte: parsedVersion } } : {}),
        },
        data: {
          status: "APPROVED",
          reviewedById: me.id,
          reviewedAt: now,
          reviewNote: null,
        },
      });
      if (changed.count !== rows.length) {
        throw new ActionError(
          "This shared cost allocation was modified or already reviewed."
        );
      }

      const totalAmount = round2(
        rows.reduce((sum, r) => sum + Number(r.amount), 0)
      );
      const code = rows[0].groupCode || `SHC-${rows[0].id.slice(-6).toUpperCase()}`;

      if (await shouldNotifyFinanceUser(tx, rows[0].createdById, "sharedCost")) {
        await tx.notification.create({
          data: {
            userId: rows[0].createdById,
            title: "Shared cost approved",
            message: `${code} (${rows[0].title}, ${npr(totalAmount)}) was approved across ${rows.length} project(s).`,
            type: "EXPENSE",
            link: "/finance/shared-costs",
          },
        });
      }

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

      if (await shouldNotifyFinanceUser(tx, rows[0].createdById, "sharedCost")) {
        await tx.notification.create({
          data: {
            userId: rows[0].createdById,
            title: "Shared cost rejected",
            message: `${code} (${rows[0].title}) was rejected: ${cleaned}`,
            type: "EXPENSE",
            link: "/finance/shared-costs",
          },
        });
      }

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
/* Single-Step Project Closure (Moved to Project Detail)               */
/* ------------------------------------------------------------------ */

export async function closeProjectAction(input: {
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

    if (!projectId) return { ok: false, error: "Project is required." };
    if (!decisionNotes) {
      return {
        ok: false,
        error: "Settlement notes are required to close the project.",
      };
    }

    const out = await prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: projectId, ...scope, status: { not: "CANCELLED" } },
        select: { id: true, code: true, name: true, status: true },
      });
      if (!project) throw new ActionError("Project not found.");

      const existingApproved = await tx.projectClosure.findFirst({
        where: { projectId: project.id, status: "APPROVED" },
        select: { id: true },
      });
      if (existingApproved) {
        throw new ActionError(`${project.name} is already closed.`);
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
          `Resolve all ${pendingTotal} pending expense(s)/shared cost(s) on ${project.name} before closing.`
        );
      }

      const confirmedFunding = round2(Number(confirmedAgg._sum.amount ?? 0));
      const approvedSpending = round2(
        Number(approvedExpAgg._sum.amount ?? 0) +
          Number(approvedSharedAgg._sum.amount ?? 0)
      );
      const remainingBalance = computeRemainingCash(
        confirmedFunding,
        approvedSpending
      );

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

      const now = new Date();
      const created = await tx.projectClosure.create({
        data: {
          projectId: project.id,
          initiatedById: me.id,
          approvedById: me.id,
          confirmedFunding,
          approvedSpending,
          remainingBalance,
          pendingExpensesCount: 0,
          settlementMethod: input.settlementMethod as ClosureSettlementMethod,
          agreementRef,
          decisionNotes,
          status: "APPROVED",
          reviewNote: "Single-step PM closure",
          closedAt: now,
        },
        select: { id: true },
      });

      await tx.project.update({
        where: { id: project.id },
        data: { status: "COMPLETED" },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "CLOSE_PROJECT",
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
    console.error("closeProjectAction", e);
    return { ok: false, error: errMsg(e) };
  }
}
