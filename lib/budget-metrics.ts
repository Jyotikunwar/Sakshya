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
  totalPendingExpenses: number;
  remainingAllocatedBudget: number;
  remainingConfirmedFunding: number;
  utilizationPct: number;
  pendingCount: number;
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
 * Computes remaining budget, utilization percentage, and overrun flags
 * from an allocated budget and approved/pending expenses.
 * Only approved expenses reduce remaining budget and count toward utilization.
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
 */
export function computeFundingOverview(params: {
  totalConfirmedFunding: number;
  projects: { plannedBudget: number; allocatedBudget: number }[];
  expenses: { status: "Pending" | "Approved" | "Rejected" | "Withdrawn"; amount: number }[];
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

  const totalApprovedExpenses = round2(
    params.expenses
      .filter((e) => e.status === "Approved")
      .reduce((sum, e) => sum + e.amount, 0)
  );
  const pendingRows = params.expenses.filter((e) => e.status === "Pending");
  const totalPendingExpenses = round2(
    pendingRows
      .filter((e) => e.amount > 0)
      .reduce((sum, e) => sum + e.amount, 0)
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
    totalPendingExpenses,
    remainingAllocatedBudget,
    remainingConfirmedFunding,
    utilizationPct,
    pendingCount: pendingRows.length,
  };
}
