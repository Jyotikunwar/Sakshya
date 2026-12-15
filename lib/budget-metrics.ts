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

/**
 * Computes cost per verified result from approved spending and verified actuals.
 * Returns null if there are no verified results or no positive spending.
 */
export function computeCostPerResult(
  approvedSpending: number,
  verifiedActual: number
): number | null {
  if (!Number.isFinite(approvedSpending) || !Number.isFinite(verifiedActual)) {
    return null;
  }
  if (verifiedActual <= 0 || approvedSpending <= 0) return null;
  return Math.round(approvedSpending / verifiedActual);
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
  const remainingConfirmedFunding = round2(
    totalConfirmedFunding - totalApprovedExpenses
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
