export type FundingStatusLabel = "Confirmed" | "Pending" | "Disputed" | "Withdrawn";

export type DashboardApproval = {
  id: string;
  type: "Expense Request" | "Activity Report" | "Goal Achievement";
  title: string;
  detail: string;
};

export type DashboardProjectRow = {
  id: string;
  name: string;
  sector: string;
  progress: number;
  budgetUsed: number;
  unit: string;
  costPerResult: number | null;
  budgetedCostPerUnit?: number | null;
};

export type RecentFundingRow = {
  id: string;
  source: string;
  kind: string;
  amount: number;
  status: FundingStatusLabel;
};

export type RecentActivityRow = {
  id: string;
  title: string;
  detail: string;
  time: string;
};

export type DashboardNotice = {
  id: string;
  text: string;
  time: string;
  read: boolean;
  type?: "approval" | "activity" | "budget";
};

export type DashboardData = {
  manager: {
    name: string;
    role: string;
    initials: string;
    avatarUrl?: string;
  };
  notices: DashboardNotice[];
  summary: {
    totalProjects: number;
    ongoingProjects: number;
    completedProjects: number;
    totalExpenses: number;
    targetAchievement: number;
    pendingApprovals: number;
    verifiedBeneficiaries?: number;
    costPerBeneficiary?: number | null;
  };
  funding: {
    recorded: number;
    confirmed: number;
    pending: number;
    disputed: number;
    remainingCash: number;
  };
  projects: DashboardProjectRow[];
  approvals: {
    items: DashboardApproval[];
    expenseCount: number;
    reportCount: number;
    goalCount: number;
  };
  recentFunding: RecentFundingRow[];
  recentActivities: RecentActivityRow[];
};
