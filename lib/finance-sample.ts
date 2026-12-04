
// Shared sample financial data for Finance and Donor pages.
// Both pages use the same project budgets, confirmed funding
// and approved expenses.

export type ProjectInfo = {
  id: string;
  name: string;
  budget: number;
  confirmedFunding: number;
  startDate: string;
  endDate: string;
};

export type ExpenseStatus =
  | "Pending"
  | "Approved"
  | "Rejected";

export type ExpenseInfo = {
  id: string;
  projectId: string;
  title: string;
  amount: number;
  date: string;
  status: ExpenseStatus;
};

// --------------------------------------------------
// PROJECTS
// --------------------------------------------------

export const projects: ProjectInfo[] = [
  {
    id: "p1",
    name: "Rural Student Digital Literacy",
    budget: 1000000,
    confirmedFunding: 1200000,
    startDate: "2026-01-01",
    endDate: "2026-12-30",
  },
  {
    id: "p2",
    name: "Community Health & Nutrition Camp",
    budget: 600000,
    confirmedFunding: 500000,
    startDate: "2027-01-01",
    endDate: "2027-07-31",
  },
  {
    id: "p4",
    name: "Karnali Safe Drinking Water Initiative",
    budget: 1500000,
    confirmedFunding: 1800000,
    startDate: "2025-01-01",
    endDate: "2026-06-30",
  },
];

// --------------------------------------------------
// EXPENSES
// Only Approved expenses count as actual spending.
// --------------------------------------------------

export const seedExpenses: ExpenseInfo[] = [
  // Rural Student Digital Literacy
  {
    id: "EXP-001",
    projectId: "p1",
    title: "Computer Equipment",
    amount: 350000,
    date: "2026-02-15",
    status: "Approved",
  },
  {
    id: "EXP-002",
    projectId: "p1",
    title: "Training Materials",
    amount: 150000,
    date: "2026-03-10",
    status: "Approved",
  },
  {
    id: "EXP-003",
    projectId: "p1",
    title: "Internet and Transportation",
    amount: 100000,
    date: "2026-04-20",
    status: "Pending",
  },

  // Community Health & Nutrition Camp
  {
    id: "EXP-004",
    projectId: "p2",
    title: "Medical Supplies",
    amount: 120000,
    date: "2026-11-20",
    status: "Pending",
  },
  {
    id: "EXP-005",
    projectId: "p2",
    title: "Health Camp Preparation",
    amount: 50000,
    date: "2026-11-25",
    status: "Approved",
  },

  // Karnali Safe Drinking Water Initiative
  {
    id: "EXP-006",
    projectId: "p4",
    title: "Water Tank Construction",
    amount: 450000,
    date: "2025-08-15",
    status: "Approved",
  },
  {
    id: "EXP-007",
    projectId: "p4",
    title: "Pipe and Tap Installation",
    amount: 300000,
    date: "2025-11-10",
    status: "Approved",
  },
  {
    id: "EXP-008",
    projectId: "p4",
    title: "Community Water Testing",
    amount: 75000,
    date: "2026-03-12",
    status: "Rejected",
  },
];

// --------------------------------------------------
// COMMON FORMATTING HELPERS
// --------------------------------------------------

export function npr(amount: number): string {
  return `NPR ${new Intl.NumberFormat("en-IN").format(amount)}`;
}

export function pct1(amount: number, total: number): number {
  if (total <= 0) return 0;

  return Math.round((amount / total) * 1000) / 10;
}

export function fmtDate(date: string): string {
  if (!date) return "-";

  const parsedDate = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) return "-";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsedDate);
}
