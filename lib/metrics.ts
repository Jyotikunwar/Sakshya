export type TargetDynamicStatus =
  | "Not Started"
  | "In Progress"
  | "Achieved"
  | "Delayed";

export type BudgetMetrics = {
  allocatedBudget: number;
  approvedExpenses: number;
  pendingExpenses: number;
  remainingBudget: number;
  utilizationPct: number;
  isOverrun: boolean;
  overrunAmount: number;
};

export type FundingOverview = {
  totalConfirmedFunding: number;
  totalPlannedBudget: number;
  totalAllocatedProjectBudget: number;
  unallocatedConfirmedFunding: number;
  totalApprovedExpenses: number;
  totalApprovedDirectExpenses: number;
  totalApprovedSharedCosts: number;
  totalPendingExpenses: number;
  totalPendingDirectExpenses: number;
  totalPendingSharedCosts: number;
  remainingAllocatedBudget: number;
  remainingConfirmedFunding: number;
  utilizationPct: number;
  pendingCount: number;
  pendingSharedCount: number;
};

export type UnitAggregateRow = {
  unit: string;
  target: number;
  actual: number;
  remaining: number;
  pending: number;
};

export type UnitSafeTargetSummary = {
  hasMixedUnits: boolean;
  unit: string | null;
  singleUnitTotals: {
    target: number;
    actual: number;
    remaining: number;
    pending: number;
  } | null;
  unitBreakdown: UnitAggregateRow[];
};

export function round1(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 10) / 10;
}

export function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function pct1(part: number, total: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return Math.round((part / total) * 1000) / 10;
}

export const NEPAL_TZ = "Asia/Kathmandu";

const nepalDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: NEPAL_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function startOfUtcDay(d: Date = new Date()): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Returns YYYY-MM-DD in Asia/Kathmandu timezone.
 */
export function nepalDateKey(d: Date = new Date()): string {
  return nepalDateFormatter.format(d);
}

/**
 * Days from today (Asia/Kathmandu) until a date-only DB deadline (YYYY-MM-DD UTC midnight).
 * Returns 0 when due today in Nepal, negative when overdue, positive when upcoming.
 */
export function daysUntilInNepal(dueDate: Date, now: Date = new Date()): number {
  const dueKey = dueDate.toISOString().slice(0, 10);
  const todayKey = nepalDateKey(now);
  const dueMs = Date.parse(`${dueKey}T00:00:00.000Z`);
  const todayMs = Date.parse(`${todayKey}T00:00:00.000Z`);
  return Math.round((dueMs - todayMs) / 86_400_000);
}

export type IndicatorDeliveryStatus =
  | "Achieved"
  | "On Track"
  | "In Progress"
  | "Not Started"
  | "Delayed";

/**
 * Evaluates a target's delivery status using verified progress, deadline, and elapsed project time.
 * Ensures 0% progress with substantial time elapsed is marked Delayed rather than On Track.
 */
export function computeIndicatorDeliveryStatus(params: {
  progressPct: number;
  actual: number;
  target: number;
  deadline?: Date | null;
  projectStartDate?: Date | null;
  projectEndDate?: Date | null;
  now?: Date;
}): IndicatorDeliveryStatus {
  const now = params.now ?? new Date();
  if (params.progressPct >= 100 || (params.target > 0 && params.actual >= params.target)) {
    return "Achieved";
  }

  const deadlineDate = params.deadline ?? params.projectEndDate ?? null;
  if (deadlineDate && daysUntilInNepal(deadlineDate, now) < 0) {
    return "Delayed";
  }

  let elapsedPct = 0;
  if (params.projectStartDate && params.projectEndDate) {
    const startMs = params.projectStartDate.getTime();
    const endMs = params.projectEndDate.getTime();
    if (endMs > startMs) {
      elapsedPct = Math.max(
        0,
        Math.min(100, ((now.getTime() - startMs) / (endMs - startMs)) * 100)
      );
    }
  }

  if (
    (params.actual <= 0 && elapsedPct >= 50) ||
    (elapsedPct >= 80 && params.progressPct < 50)
  ) {
    return "Delayed";
  }

  if (params.actual <= 0) {
    return "Not Started";
  }

  return elapsedPct > 0 && params.progressPct + 15 < elapsedPct
    ? "In Progress"
    : "On Track";
}

/**
 * Target progress = approved / target, capped at 100% (1 decimal place).
 */
export function computeTargetProgressPct(
  approved: number,
  target: number
): number {
  if (!Number.isFinite(approved) || !Number.isFinite(target) || target <= 0) {
    return 0;
  }
  const safeApproved = Math.max(0, approved);
  const ratio = Math.min(1, safeApproved / target);
  return Math.min(100, round1(ratio * 100));
}

/**
 * Integer target progress = round(approved / target * 100), capped at 100%.
 */
export function computeTargetProgressInt(
  approved: number,
  target: number
): number {
  return Math.min(100, Math.round(computeTargetProgressPct(approved, target)));
}

export function computeTargetMetrics(params: {
  targetValue: number;
  verifiedActual: number;
  pendingActual?: number;
  deadline?: Date | null;
  dbStatus?: string;
  now?: Date;
}): {
  target: number;
  actual: number;
  remaining: number;
  pendingValue: number;
  achievementPct: number;
  cappedPct: number;
  isOverdue: boolean;
  status: TargetDynamicStatus;
} {
  const target = Math.max(0, Number(params.targetValue) || 0);
  const actual = Math.max(0, Number(params.verifiedActual) || 0);
  const pendingValue = Math.max(0, Number(params.pendingActual) || 0);
  const remaining = Math.max(target - actual, 0);
  const cappedPct = computeTargetProgressPct(actual, target);
  const achievementPct = cappedPct;

  const todayStart = startOfUtcDay(params.now ?? new Date());
  const deadlineDay = params.deadline ? startOfUtcDay(params.deadline) : null;
  const isAchieved =
    params.dbStatus === "ACHIEVED" || (target > 0 && actual >= target);
  const isOverdue = !isAchieved && deadlineDay !== null && deadlineDay < todayStart;

  let status: TargetDynamicStatus;
  if (isAchieved) {
    status = "Achieved";
  } else if (isOverdue) {
    status = "Delayed";
  } else if (actual <= 0) {
    status = "Not Started";
  } else {
    status = "In Progress";
  }

  return {
    target,
    actual,
    remaining,
    pendingValue,
    achievementPct,
    cappedPct,
    isOverdue,
    status,
  };
}

/**
 * Uses master targets when defined on a project; falls back to all active targets for legacy projects.
 */
export function selectProjectProgressTargets<T extends { isMaster?: boolean }>(
  targets: ReadonlyArray<T>
): ReadonlyArray<T> {
  const masters = targets.filter((t) => Boolean(t.isMaster));
  return masters.length > 0 ? masters : targets;
}

/**
 * Project progress = weighted average of target progress ratios (each capped at 100%).
 * When total weight is 0, all targets receive equal weight.
 */
export function computeProjectProgress(
  targets: ReadonlyArray<{
    weight: number;
    targetValue: number;
    verifiedActual: number;
  }>
): number {
  if (targets.length === 0) return 0;

  const ratios = targets.map((t) => {
    const target = Number(t.targetValue) || 0;
    const actual = Math.max(0, Number(t.verifiedActual) || 0);
    return target > 0 ? Math.min(actual / target, 1) : 0;
  });

  const weights = targets.map((t) => Math.max(0, Number(t.weight) || 0));
  const totalWeight = weights.reduce((s, w) => s + w, 0);

  if (totalWeight > 0) {
    const weighted = weights.reduce((s, w, i) => s + w * ratios[i], 0);
    return Math.min(100, round1((weighted / totalWeight) * 100));
  }

  const avg = ratios.reduce((s, r) => s + r, 0) / ratios.length;
  return Math.min(100, round1(avg * 100));
}

export function computeProjectProgressInt(
  targets: ReadonlyArray<{
    weight: number;
    targetValue: number;
    verifiedActual: number;
  }>
): number {
  return Math.min(100, Math.round(computeProjectProgress(targets)));
}

/**
 * Remaining cash = confirmed funding - approved expense.
 */
export function computeRemainingCash(
  confirmedFunding: number,
  approvedExpense: number
): number {
  const confirmed = Number.isFinite(confirmedFunding)
    ? Math.max(0, confirmedFunding)
    : 0;
  const approved = Number.isFinite(approvedExpense)
    ? Math.max(0, approvedExpense)
    : 0;
  return round2(confirmed - approved);
}

/**
 * Cost per beneficiary = approved expense / verified beneficiaries.
 * Returns null if either approvedExpense or verifiedBeneficiaries is <= 0.
 */
export function computeCostPerBeneficiary(
  approvedExpense: number,
  verifiedBeneficiaries: number
): number | null {
  if (!Number.isFinite(approvedExpense) || !Number.isFinite(verifiedBeneficiaries)) {
    return null;
  }
  if (verifiedBeneficiaries <= 0 || approvedExpense <= 0) return null;
  return Math.round(approvedExpense / verifiedBeneficiaries);
}

/**
 * Computes cost per verified result from approved spending and verified actuals.
 * Returns null if there are no verified results or no positive spending.
 */
export function computeCostPerResult(
  approvedSpending: number,
  verifiedActual: number
): number | null {
  return computeCostPerBeneficiary(approvedSpending, verifiedActual);
}

/**
 * Computes budgeted cost per unit from planned budget and target units.
 * Returns null if target units or planned budget are zero or invalid.
 */
export function computeBudgetedCostPerUnit(
  plannedBudget: number,
  targetUnits: number
): number | null {
  if (!Number.isFinite(plannedBudget) || !Number.isFinite(targetUnits)) {
    return null;
  }
  if (targetUnits <= 0 || plannedBudget <= 0) return null;
  return Math.round(plannedBudget / targetUnits);
}

export function normalizeUnitKey(unit: string): string {
  return unit.trim().toLowerCase();
}

/**
 * Aggregates targets strictly by unit so incompatible units (e.g. "Units" vs "Students")
 * are never summed together.
 */
export function summarizeTargetsByUnit(
  targets: ReadonlyArray<{
    unit: string;
    target: number;
    actual: number;
    remaining?: number;
    pendingValue?: number;
  }>
): UnitSafeTargetSummary {
  const buckets = new Map<string, UnitAggregateRow>();

  for (const t of targets) {
    const rawUnit = t.unit.trim() || "Items";
    const key = normalizeUnitKey(rawUnit);
    const target = Math.max(0, Number(t.target) || 0);
    const actual = Math.max(0, Number(t.actual) || 0);
    const remaining =
      t.remaining !== undefined
        ? Math.max(0, Number(t.remaining) || 0)
        : Math.max(target - actual, 0);
    const pending = Math.max(0, Number(t.pendingValue) || 0);

    const existing = buckets.get(key);
    if (existing) {
      existing.target += target;
      existing.actual += actual;
      existing.remaining += remaining;
      existing.pending += pending;
    } else {
      buckets.set(key, {
        unit: rawUnit,
        target,
        actual,
        remaining,
        pending,
      });
    }
  }

  const unitBreakdown = [...buckets.values()];
  if (unitBreakdown.length === 1) {
    const only = unitBreakdown[0];
    return {
      hasMixedUnits: false,
      unit: only.unit,
      singleUnitTotals: {
        target: only.target,
        actual: only.actual,
        remaining: only.remaining,
        pending: only.pending,
      },
      unitBreakdown,
    };
  }

  return {
    hasMixedUnits: unitBreakdown.length > 1,
    unit: null,
    singleUnitTotals: null,
    unitBreakdown,
  };
}

/**
 * Computes remaining budget, utilization percentage, and overrun flags
 * from an allocated budget and approved/pending expenses (including approved shared costs).
 * Only approved spending reduces remaining budget and counts toward utilization.
 */
export function computeBudgetMetrics(params: {
  allocatedBudget: number;
  approvedExpenses: number;
  pendingExpenses: number;
}): BudgetMetrics {
  const allocatedBudget = round2(Math.max(0, params.allocatedBudget));
  const approvedExpenses = round2(params.approvedExpenses);
  const pendingExpenses = round2(Math.max(0, params.pendingExpenses));
  const remainingBudget = round2(allocatedBudget - approvedExpenses);
  const utilizationPct =
    allocatedBudget > 0 ? Math.max(0, pct1(approvedExpenses, allocatedBudget)) : 0;
  const isOverrun = approvedExpenses > allocatedBudget;
  const overrunAmount = isOverrun ? round2(approvedExpenses - allocatedBudget) : 0;

  return {
    allocatedBudget,
    approvedExpenses,
    pendingExpenses,
    remainingBudget,
    utilizationPct,
    isOverrun,
    overrunAmount,
  };
}

/**
 * Computes organization-wide Confirmed Funding overview vs project budget allocations and spending.
 * Approved Spending = Approved Direct Expenses + Approved Shared Cost Allocations.
 */
export function computeFundingOverview(params: {
  totalConfirmedFunding: number;
  projects: { plannedBudget: number; allocatedBudget: number }[];
  expenses: { status: "Pending" | "Approved" | "Rejected" | "Withdrawn"; amount: number }[];
  sharedCosts?: { status: "Pending" | "Approved" | "Rejected" | "Withdrawn"; amount: number }[];
}): FundingOverview {
  const totalConfirmedFunding = round2(Math.max(0, params.totalConfirmedFunding));
  const totalPlannedBudget = round2(
    params.projects.reduce((sum, p) => sum + Math.max(0, p.plannedBudget), 0)
  );
  const totalAllocatedProjectBudget = round2(
    params.projects.reduce((sum, p) => sum + Math.max(0, p.allocatedBudget), 0)
  );
  const unallocatedConfirmedFunding = round2(
    totalConfirmedFunding - totalAllocatedProjectBudget
  );

  const totalApprovedDirectExpenses = round2(
    params.expenses
      .filter((e) => e.status === "Approved")
      .reduce((sum, e) => sum + e.amount, 0)
  );
  const sharedRows = params.sharedCosts ?? [];
  const totalApprovedSharedCosts = round2(
    sharedRows
      .filter((s) => s.status === "Approved")
      .reduce((sum, s) => sum + s.amount, 0)
  );
  const totalApprovedExpenses = round2(
    totalApprovedDirectExpenses + totalApprovedSharedCosts
  );

  const pendingDirectRows = params.expenses.filter((e) => e.status === "Pending");
  const totalPendingDirectExpenses = round2(
    pendingDirectRows
      .filter((e) => e.amount > 0)
      .reduce((sum, e) => sum + e.amount, 0)
  );
  const pendingSharedRows = sharedRows.filter((s) => s.status === "Pending");
  const totalPendingSharedCosts = round2(
    pendingSharedRows
      .filter((s) => s.amount > 0)
      .reduce((sum, s) => sum + s.amount, 0)
  );
  const totalPendingExpenses = round2(
    totalPendingDirectExpenses + totalPendingSharedCosts
  );

  const remainingAllocatedBudget = round2(
    totalAllocatedProjectBudget - totalApprovedExpenses
  );
  const remainingConfirmedFunding = computeRemainingCash(
    totalConfirmedFunding,
    totalApprovedExpenses
  );
  const utilizationPct =
    totalAllocatedProjectBudget > 0
      ? Math.max(0, pct1(totalApprovedExpenses, totalAllocatedProjectBudget))
      : pct1(totalApprovedExpenses, totalConfirmedFunding);

  return {
    totalConfirmedFunding,
    totalPlannedBudget,
    totalAllocatedProjectBudget,
    unallocatedConfirmedFunding,
    totalApprovedExpenses,
    totalApprovedDirectExpenses,
    totalApprovedSharedCosts,
    totalPendingExpenses,
    totalPendingDirectExpenses,
    totalPendingSharedCosts,
    remainingAllocatedBudget,
    remainingConfirmedFunding,
    utilizationPct,
    pendingCount: pendingDirectRows.length,
    pendingSharedCount: pendingSharedRows.length,
  };
}
