"use client";

// Finance: Budget vs Expenses.
// Everything this page needs is in this one file (types, sample data, helpers, charts).
// Rules:
// - Only APPROVED expenses count as spending. Pending, rejected and withdrawn never do.
// - A reversal has a negative amount. While it is pending it is NOT new spending and does NOT
//   reduce spending. Spending drops only after the PM approves it.
// - Every expense belongs to one activity OR one shared cost, so it is counted once.
// - Project names come from PROJECTS by id only, so one project never shows under two names.

import { useId, useState } from "react";
import { Wallet, Landmark, TrendingUp, PiggyBank, Clock } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

type ExpenseStatus = "Pending" | "Approved" | "Rejected" | "Withdrawn";

const CATEGORIES = [
  "Equipment & Hardware",
  "Training & Workshops",
  "Community Supplies",
  "Field Travel & Logistics",
  "Other",
] as const;
type Category = (typeof CATEGORIES)[number];

type Project = { id: string; name: string; budget: number };

type ActivityRef = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  plannedBudget: number; // NPR (activity.planned_budget in the TRD)
};

type Expense = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  activityId: string | null; // null = a shared cost of the whole project
  sharedCost?: string; // name of the shared-cost category when activityId is null
  category: Category;
  amount: number; // NPR. A reversal has a NEGATIVE amount.
  submittedBy: string;
  date: string; // expense date, ISO (YYYY-MM-DD)
  status: ExpenseStatus;
  rejectionReason?: string;
  reversalOf?: string; // code of the expense this entry reverses
};

type TableRow = {
  key: string;
  code: string;
  title: string;
  projectName: string;
  planned: number; // activity: its planned budget. Shared row: project budget minus activity budgets.
  approved: number;
  pending: number; // waiting NEW spending only (a waiting reversal is not included)
  isShared: boolean;
};

type BudgetRow = {
  id: string;
  label: string;
  budget: number;
  approved: number; // approved expenses (spending)
  pending: number; // waiting for approval, not counted as spending
  confirmed: number; // donor-confirmed funding
};

/* ------------------------------------------------------------------ */
/* Sample data. TODO: replace with API data (same shapes).              */
/* ------------------------------------------------------------------ */

const PROJECTS: Project[] = [
  { id: "PRJ-001", name: "Rural Student Digital Literacy", budget: 1600000 },
  { id: "PRJ-002", name: "Community Health & Nutrition Camp", budget: 1600000 },
  { id: "PRJ-003", name: "Community Climate Resilient Farming", budget: 1200000 },
  { id: "PRJ-004", name: "Karnali Safe Drinking Water Initiative", budget: 800000 },
];

// Donor-confirmed funding per project (NPR). Total 44,00,000.
// TODO: compute from the Funding page (confirmed tranches only).
const CONFIRMED_FUNDING: Record<string, number> = {
  "PRJ-001": 1400000,
  "PRJ-002": 1200000,
  "PRJ-003": 1000000,
  "PRJ-004": 800000,
};

const ACTIVITIES: ActivityRef[] = [
  { id: "act-1", code: "ACT-01", title: "School Lab Computer Hardware Setup", projectId: "PRJ-001", plannedBudget: 700000 },
  { id: "act-2", code: "ACT-02", title: "Trainer Training for Rural School Teachers", projectId: "PRJ-001", plannedBudget: 450000 },
  { id: "act-7", code: "ACT-07", title: "Youth Digital Freelancing Skill Bootcamp", projectId: "PRJ-001", plannedBudget: 400000 },
  { id: "act-3", code: "ACT-03", title: "Maternal Health Screening Camp - Stage 1", projectId: "PRJ-002", plannedBudget: 600000 },
  { id: "act-4", code: "ACT-04", title: "Medical Supplies Distribution & Logistics", projectId: "PRJ-002", plannedBudget: 900000 },
  { id: "act-5", code: "ACT-05", title: "Agro-forestry Seedling Distribution", projectId: "PRJ-003", plannedBudget: 450000 },
  { id: "act-8", code: "ACT-08", title: "Farmer Climate-Smart Practices Training", projectId: "PRJ-003", plannedBudget: 300000 },
  { id: "act-6", code: "ACT-06", title: "Water Quality Testing & Community Handover", projectId: "PRJ-004", plannedBudget: 360000 },
];

const EXPENSES: Expense[] = [
  {
    id: "exp-101", code: "EXP-101", title: "12x Refurbished Desktop PCs & Network Switch",
    projectId: "PRJ-001", activityId: "act-1", category: "Equipment & Hardware",
    amount: 320000, submittedBy: "Sita Sharma", date: "2026-01-20", status: "Approved",
  },
  {
    id: "exp-102", code: "EXP-102", title: "Trainer Daily Allowance & Lodging in Nuwakot",
    projectId: "PRJ-001", activityId: "act-2", category: "Training & Workshops",
    amount: 65000, submittedBy: "Ramesh Thapa", date: "2026-02-18", status: "Approved",
  },
  {
    id: "exp-103", code: "EXP-103", title: "Iron Supplements & Nutritional Food Packs",
    projectId: "PRJ-002", activityId: "act-3", category: "Community Supplies",
    amount: 185000, submittedBy: "Dr. Bishal Adhikari", date: "2026-03-04", status: "Pending",
  },
  {
    id: "exp-104", code: "EXP-104", title: "4WD Vehicle Rental for Remote Ward Transport",
    projectId: "PRJ-002", activityId: "act-4", category: "Field Travel & Logistics",
    amount: 45000, submittedBy: "Pooja Gurung", date: "2026-03-22", status: "Pending",
  },
  {
    id: "exp-105", code: "EXP-105", title: "HDPE Pipe Coils & Stainless Taps - 24 Units",
    projectId: "PRJ-004", activityId: "act-6", category: "Equipment & Hardware",
    amount: 410000, submittedBy: "Dipendra Shahi", date: "2026-02-10", status: "Approved",
  },
  {
    id: "exp-106", code: "EXP-106", title: "Printing of Training Banners",
    projectId: "PRJ-001", activityId: "act-2", category: "Other",
    amount: 28000, submittedBy: "Pooja Gurung", date: "2026-03-28", status: "Rejected",
    rejectionReason: "Amount is above the approved plan or quotation.",
  },
  {
    id: "exp-107", code: "EXP-107", title: "Office Stationery for Field Camp",
    projectId: "PRJ-003", activityId: null, sharedCost: "Administration", category: "Other",
    amount: 12500, submittedBy: "Sunita Chaudhary", date: "2026-04-02", status: "Rejected",
    rejectionReason: "The bill is not readable. Upload a clear copy and record it again.",
  },
  {
    id: "exp-109", code: "EXP-109", title: "Reversal of EXP-102: Trainer Daily Allowance & Lodging in Nuwakot",
    projectId: "PRJ-001", activityId: "act-2", category: "Training & Workshops",
    amount: -65000, submittedBy: "Ramesh Thapa", date: "2026-12-02", status: "Pending",
    reversalOf: "EXP-102",
  },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

// Dates are ISO strings and only formatted for display. TODO: show Bikram Sambat for Nepali.
const parseISO = (iso: string) => new Date(`${iso}T00:00:00`);
const formatDate = (iso: string) =>
  parseISO(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

// Lakh/crore grouping, e.g. 5200000 -> NPR 52,00,000. Negative numbers get a minus sign in front.
const fmt = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const formatNPR = (n: number) =>
  `${n < 0 ? "-" : ""}NPR ${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`;

const pctOf = (n: number, d: number) => (d > 0 ? (n / d) * 100 : 0);
const pct = (n: number, d: number) => pctOf(n, d).toFixed(1);

// Only APPROVED expenses are spending. Approved reversals are negative, so a plain sum
// already gives the net spending. Rejected and withdrawn entries are never counted.
const isApproved = (e: Expense) => e.status === "Approved";
const isPending = (e: Expense) => e.status === "Pending";
const isRejected = (e: Expense) => e.status === "Rejected";

const sumAmount = (list: Expense[]) => list.reduce((s, e) => s + e.amount, 0);
// Waiting entries that would ADD spending. A waiting reversal (negative) is left out on purpose:
// it neither counts as new spending nor reduces spending until it is approved.
const sumNew = (list: Expense[]) => list.reduce((s, e) => s + Math.max(e.amount, 0), 0);

// Data check: catches double counting and broken links before the numbers are trusted.
function checkIntegrity(list: Expense[], approvedTotal: number, tableApproved: number) {
  const problems: string[] = [];

  // 1. Every expense belongs to a known project (names on screen come from PROJECTS by id).
  for (const e of EXPENSES) {
    if (!PROJECTS.some((p) => p.id === e.projectId)) {
      problems.push(`${e.code} belongs to an unknown project (${e.projectId}).`);
    }
  }

  // 2. Each expense is linked to exactly one thing: an activity OR a shared cost.
  for (const e of list) {
    if (e.activityId !== null && e.sharedCost) {
      problems.push(`${e.code} is linked to both an activity and a shared cost, so it could be counted twice.`);
    } else if (e.activityId === null && !e.sharedCost) {
      problems.push(`${e.code} is not linked to an activity or a shared cost.`);
    } else if (e.activityId !== null && !ACTIVITIES.some((a) => a.id === e.activityId && a.projectId === e.projectId)) {
      problems.push(`${e.code} is linked to an activity that is not in its project.`);
    }
  }

  // 3. Reversals: negative, point to a real expense, and never reverse more than the original.
  for (const rev of list.filter((e) => e.reversalOf)) {
    const orig = EXPENSES.find((o) => o.code === rev.reversalOf);
    if (!orig) {
      problems.push(`${rev.code} reverses ${rev.reversalOf}, which does not exist.`);
      continue;
    }
    if (rev.amount >= 0) problems.push(`${rev.code} is a reversal but its amount is not negative.`);
    if (rev.status === "Approved" && orig.status !== "Approved") {
      problems.push(`${rev.code} is approved but ${orig.code} is not approved.`);
    }
  }
  const reversedBy = new Map<string, number>();
  for (const rev of list.filter((e) => e.reversalOf && (e.status === "Approved" || e.status === "Pending"))) {
    const code = rev.reversalOf ?? "";
    reversedBy.set(code, (reversedBy.get(code) ?? 0) + Math.abs(rev.amount));
  }
  for (const [code, total] of Array.from(reversedBy.entries())) {
    const orig = EXPENSES.find((o) => o.code === code);
    if (orig && total > orig.amount) {
      problems.push(`Reversals of ${code} add up to ${formatNPR(total)}, more than the original ${formatNPR(orig.amount)}.`);
    }
  }

  // 4. Tie-out: the table and the summary must show the same approved spending.
  if (Math.abs(approvedTotal - tableApproved) > 0.5) {
    problems.push(
      `Approved expenses in the table (${formatNPR(tableApproved)}) do not match the summary (${formatNPR(approvedTotal)}).`
    );
  }

  return problems;
}

const selectCls =
  "rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer";

/* ------------------------------------------------------------------ */
/* Chart 1: budget vs spending, one bar per project                     */
/* ------------------------------------------------------------------ */

function EmptyText({ text }: { text: string }) {
  return <p className="py-6 text-center text-xs text-slate-400">{text}</p>;
}

function BudgetBars({ rows }: { rows: BudgetRow[] }) {
  if (rows.length === 0) return <EmptyText text="No projects to show." />;

  return (
    <div>
      <ul className="flex flex-col gap-5">
        {rows.map((r) => {
          const used = pctOf(r.approved, r.budget);
          const over = r.approved > r.budget;
          const approvedW = Math.min(Math.max(used, 0), 100);
          const pendingW = Math.min(pctOf(r.pending, r.budget), 100 - approvedW);
          const tick = Math.min(pctOf(r.confirmed, r.budget), 100);
          const committedOver = !over && r.approved + r.pending > r.budget;
          return (
            <li key={r.id}>
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="font-semibold text-slate-800">{r.label}</span>
                <span className="whitespace-nowrap text-slate-500">
                  {formatNPR(r.approved)} of {formatNPR(r.budget)} ·{" "}
                  <strong className={over ? "text-rose-600" : "text-slate-900"}>{used.toFixed(1)}%</strong>
                </span>
              </div>

              <div className="relative mt-1.5 h-3">
                <div
                  role="img"
                  aria-label={`${r.label}: approved ${formatNPR(r.approved)} of budget ${formatNPR(r.budget)}, ${used.toFixed(1)} percent. Waiting for approval ${formatNPR(r.pending)}. Confirmed funding ${formatNPR(r.confirmed)}.`}
                  className="absolute inset-0 overflow-hidden rounded-full bg-slate-100"
                >
                  <div
                    className={`absolute inset-y-0 left-0 ${over ? "bg-rose-500" : "bg-blue-600"}`}
                    style={{ width: `${approvedW}%` }}
                  />
                  <div
                    className="absolute inset-y-0 bg-amber-300"
                    style={{ left: `${approvedW}%`, width: `${pendingW}%` }}
                  />
                </div>
                {tick > 0 && tick < 100 && (
                  <span
                    title={`Confirmed funding ${formatNPR(r.confirmed)}`}
                    className="absolute -bottom-1 -top-1 w-0.5 rounded bg-slate-700"
                    style={{ left: `${tick}%` }}
                  />
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap justify-between gap-x-4 gap-y-0.5 text-[11px] text-slate-500">
                <span>Confirmed funding {formatNPR(r.confirmed)}</span>
                {r.pending > 0 && (
                  <span className="text-amber-700">+{formatNPR(r.pending)} waiting for approval</span>
                )}
                {over && (
                  <span className="font-semibold text-rose-600">
                    Over budget by {formatNPR(r.approved - r.budget)}
                  </span>
                )}
                {committedOver && (
                  <span className="font-semibold text-amber-700">
                    Approved + waiting would be {formatNPR(r.approved + r.pending - r.budget)} over budget
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" /> Approved expenses
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-300" /> Waiting for approval
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-0.5 rounded bg-slate-700" /> Confirmed funding
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-slate-200 bg-slate-100" /> Full bar = project budget
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chart 2: cumulative approved spending over time vs the budget line   */
/* ------------------------------------------------------------------ */

function SpendingTrend({
  points,
  budget,
}: {
  points: { date: string; value: number }[]; // cumulative approved spending, oldest first
  budget: number;
}) {
  if (points.length === 0) return <EmptyText text="No approved expenses yet." />;

  const DAY_MS = 86_400_000;
  const W = 520;
  const H = 210;
  const R = 16;
  const T = 14;
  const B = 30;

  const times = points.map((p) => parseISO(p.date).getTime());
  let t0 = Math.min(...times);
  let t1 = Math.max(...times);
  if (t1 === t0) {
    t0 -= 15 * DAY_MS;
    t1 += 15 * DAY_MS;
  }
  const maxY = Math.max(budget, ...points.map((p) => p.value)) * 1.08;
  const L = Math.max(52, fmt(Math.round(maxY)).length * 6 + 14); // room for long numbers
  const x = (t: number) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - v / maxY) * (H - T - B);

  const path = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(times[i]).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxY);
  const last = points[points.length - 1];

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Cumulative approved spending over time. Latest ${formatNPR(last.value)} on ${formatDate(last.date)}, budget ${formatNPR(budget)}.`}
        className="h-auto w-full"
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth="1" />
            <text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#64748b">
              {fmt(Math.round(v))}
            </text>
          </g>
        ))}

        <line x1={L} x2={W - R} y1={y(budget)} y2={y(budget)} stroke="#475569" strokeWidth="1.5" strokeDasharray="5 4" />
        <text x={W - R} y={y(budget) - 5} textAnchor="end" fontSize="10" fill="#475569">
          Budget {fmt(budget)}
        </text>

        <path d={path} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={p.date} cx={x(times[i])} cy={y(p.value)} r="3.5" fill="#2563eb" />
        ))}

        <text x={L} y={H - 8} textAnchor="start" fontSize="10" fill="#64748b">
          {formatDate(points[0].date)}
        </text>
        {points.length > 1 && (
          <text x={W - R} y={H - 8} textAnchor="end" fontSize="10" fill="#64748b">
            {formatDate(last.date)}
          </text>
        )}
      </svg>
      <div className="mt-2 flex items-center gap-4 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-blue-600" /> Approved expenses (cumulative)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-600" /> Budget
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chart 3: where the approved money went, by category                  */
/* ------------------------------------------------------------------ */

function CategoryBreakdown({ rows }: { rows: { label: string; amount: number }[] }) {
  const items = rows.filter((r) => r.amount !== 0).sort((a, b) => b.amount - a.amount);
  const total = items.reduce((s, r) => s + r.amount, 0);
  if (items.length === 0 || total <= 0) return <EmptyText text="No approved expenses yet." />;
  const max = Math.max(...items.map((r) => r.amount));

  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="font-semibold text-slate-800">{r.label}</span>
            <span className="whitespace-nowrap text-slate-500">
              {formatNPR(r.amount)} · <strong className="text-slate-900">{pct(r.amount, total)}%</strong>
            </span>
          </div>
          <div
            role="img"
            aria-label={`${r.label}: ${formatNPR(r.amount)}, ${pct(r.amount, total)} percent of approved expenses`}
            className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
          >
            <div className="h-full rounded-full bg-blue-500" style={{ width: `${pctOf(r.amount, max)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function BudgetVsExpensePage() {
  const projectFilterId = useId();
  const [projectId, setProjectId] = useState("All");

  const projects = projectId === "All" ? PROJECTS : PROJECTS.filter((p) => p.id === projectId);
  const projectIds = new Set(projects.map((p) => p.id));
  const scoped = EXPENSES.filter((e) => projectIds.has(e.projectId));
  const approvedList = scoped.filter(isApproved);
  const pendingList = scoped.filter(isPending);
  const rejectedList = scoped.filter(isRejected);
  // A waiting reversal is kept apart from waiting new spending.
  const pendingNewList = pendingList.filter((e) => e.amount > 0);
  const pendingReversalList = pendingList.filter((e) => e.amount < 0);
  const pendingReversalTotal = sumAmount(pendingReversalList); // negative, shown for information only

  const budget = projects.reduce((s, p) => s + p.budget, 0);
  const confirmed = projects.reduce((s, p) => s + (CONFIRMED_FUNDING[p.id] ?? 0), 0);
  const approvedTotal = sumAmount(approvedList);
  const pendingTotal = sumNew(pendingList); // waiting NEW spending only
  const remainingFunding = confirmed - approvedTotal;
  const remainingBudget = budget - approvedTotal;

  // Chart data
  const projectRows: BudgetRow[] = projects.map((p) => {
    const list = scoped.filter((e) => e.projectId === p.id);
    return {
      id: p.id,
      label: p.name,
      budget: p.budget,
      approved: sumAmount(list.filter(isApproved)),
      pending: sumNew(list.filter(isPending)),
      confirmed: CONFIRMED_FUNDING[p.id] ?? 0,
    };
  });

  const byDate = new Map<string, number>();
  for (const e of approvedList) byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amount);
  let running = 0;
  const trendPoints = Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => {
      running += amount;
      return { date, value: running };
    });

  const categoryRows = CATEGORIES.map((c) => ({
    label: c,
    amount: sumAmount(approvedList.filter((e) => e.category === c)),
  }));

  // Table: planned budget vs approved spending per activity, plus ONE row per project for
  // "shared costs & unallocated budget" (project budget minus activity budgets). Together the
  // rows add up to the project budget. Each approved expense sits in exactly one row
  // (an activity OR the shared row), so nothing is counted twice.
  const tableRows: TableRow[] = projects.flatMap((p) => {
    const acts = ACTIVITIES.filter((a) => a.projectId === p.id);
    const rows: TableRow[] = acts.map((a) => {
      const list = scoped.filter((e) => e.activityId === a.id);
      return {
        key: a.id,
        code: a.code,
        title: a.title,
        projectName: p.name,
        planned: a.plannedBudget,
        approved: sumAmount(list.filter(isApproved)),
        pending: sumNew(list.filter(isPending)),
        isShared: false,
      };
    });
    const sharedList = scoped.filter((e) => e.projectId === p.id && e.activityId === null);
    const sharedBudget = p.budget - acts.reduce((s, a) => s + a.plannedBudget, 0);
    if (sharedBudget !== 0 || sharedList.length > 0) {
      rows.push({
        key: `shared-${p.id}`,
        code: "SHARED",
        title: "Shared costs & unallocated budget",
        projectName: p.name,
        planned: sharedBudget,
        approved: sumAmount(sharedList.filter(isApproved)),
        pending: sumNew(sharedList.filter(isPending)),
        isShared: true,
      });
    }
    return rows;
  });
  const plannedTotal = tableRows.reduce((s, r) => s + r.planned, 0); // = project budget
  const tableApproved = tableRows.reduce((s, r) => s + r.approved, 0);
  const tablePending = tableRows.reduce((s, r) => s + r.pending, 0);
  const activityBudgetTotal = ACTIVITIES.filter((a) => projectIds.has(a.projectId)).reduce(
    (s, a) => s + a.plannedBudget,
    0
  );
  const sharedBudgetTotal = budget - activityBudgetTotal;
  const integrityProblems = checkIntegrity(scoped, approvedTotal, tableApproved);

  return (
    <>
      {/* TODO: use your finance top bar here */}
      <header className="border-b border-slate-200/80 bg-white px-6 py-5 sm:px-8">
        <h1 className="text-xl font-bold text-slate-900">Budget vs Expenses</h1>
        <p className="text-sm text-slate-500">
          Compare planned budget, confirmed funding and approved spending. Only PM-approved expenses count as actual
          spending.
        </p>
      </header>

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Filter */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <label htmlFor={projectFilterId} className="text-xs font-semibold text-slate-500">
            Project:
          </label>
          <select
            id={projectFilterId}
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className={`${selectCls} max-w-[320px] truncate`}
          >
            <option value="All">All Projects</option>
            {PROJECTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Planned Budget</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{formatNPR(budget)}</span>
              <span className="text-xs text-slate-400">
                {projects.length} project{projects.length === 1 ? "" : "s"}
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Wallet className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Confirmed Funding</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{formatNPR(confirmed)}</span>
              <span className="text-xs text-slate-400">{pct(confirmed, budget)}% of budget, confirmed by donors</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 border border-violet-100">
              <Landmark className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Approved Expenses</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{formatNPR(approvedTotal)}</span>
              <span className="text-xs text-emerald-600 font-medium">
                {pct(approvedTotal, budget)}% of budget · {pct(approvedTotal, confirmed)}% of confirmed funding
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <TrendingUp className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex min-w-0 flex-col gap-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Remaining</span>

              <div>
                <span className="text-[11px] font-semibold text-slate-600">Remaining budget</span>
                <p className={`text-lg font-bold tracking-tight ${remainingBudget < 0 ? "text-rose-600" : "text-slate-900"}`}>
                  {formatNPR(remainingBudget)}
                </p>
                <p className="text-[11px] text-slate-400">
                  Planned budget minus approved expenses. Includes money donors have not confirmed yet.
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-600">Remaining confirmed funding</span>
                <p className={`text-lg font-bold tracking-tight ${remainingFunding < 0 ? "text-rose-600" : "text-slate-900"}`}>
                  {formatNPR(remainingFunding)}
                </p>
                <p className={`text-[11px] ${remainingFunding < 0 ? "text-rose-600 font-medium" : "text-slate-400"}`}>
                  {remainingFunding < 0
                    ? "Approved spending is more than the funding donors confirmed."
                    : "Confirmed funding minus approved expenses. This is the donor-confirmed money still available."}
                </p>
              </div>

              {budget !== confirmed && (
                <p className="text-[11px] text-slate-500">
                  The two differ by {formatNPR(Math.abs(budget - confirmed))}:{" "}
                  {budget > confirmed
                    ? "that part of the budget is not confirmed by donors yet."
                    : "donors confirmed more than the budget."}
                </p>
              )}
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-600 border border-slate-200">
              <PiggyBank className="h-5 w-5" />
            </span>
          </div>
        </div>

        {pendingList.length > 0 && (
          <div
            role="status"
            className="flex flex-col gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800"
          >
            {pendingNewList.length > 0 && (
              <p className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" />
                {pendingNewList.length} expense{pendingNewList.length === 1 ? "" : "s"} ({formatNPR(pendingTotal)})
                waiting for Project Manager approval. Not counted as spending until approved.
              </p>
            )}
            {pendingReversalList.length > 0 && (
              <p className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" />
                {pendingReversalList.length} reversal{pendingReversalList.length === 1 ? "" : "s"} (
                {formatNPR(pendingReversalTotal)}) waiting:{" "}
                {pendingReversalList.map((e) => `${e.code} reverses ${e.reversalOf}`).join(", ")}. Spending is reduced
                only after approval; until then the original expense stays in approved spending.
              </p>
            )}
          </div>
        )}

        {/* Charts */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section aria-labelledby="chart-budget" className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 id="chart-budget" className="text-base font-bold text-slate-900">Budget vs Spending by Project</h2>
            <p className="mb-5 text-xs text-slate-500">Each bar is the share of that project&apos;s budget already spent (approved).</p>
            <BudgetBars rows={projectRows} />
          </section>

          <section aria-labelledby="chart-trend" className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 id="chart-trend" className="text-base font-bold text-slate-900">Spending Over Time</h2>
            <p className="mb-5 text-xs text-slate-500">Cumulative approved expenses by expense date, against the total budget.</p>
            <SpendingTrend points={trendPoints} budget={budget} />
          </section>

          <section aria-labelledby="chart-category" className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 id="chart-category" className="text-base font-bold text-slate-900">Approved Spending by Category</h2>
            <p className="mb-5 text-xs text-slate-500">Where the approved money went.</p>
            <CategoryBreakdown rows={categoryRows} />
          </section>

          <section aria-labelledby="attention" className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 id="attention" className="text-base font-bold text-slate-900">Needs Attention</h2>
            <p className="mb-4 text-xs text-slate-500">Entries that are not counted as spending yet.</p>

            <h3 className="text-xs font-bold uppercase tracking-wide text-amber-800">
              Waiting for PM approval ({pendingList.length})
            </h3>
            {pendingList.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">Nothing is waiting.</p>
            ) : (
              <ul className="mt-2 flex flex-col divide-y divide-slate-100">
                {pendingList.map((e) => (
                  <li key={e.id} className="flex items-start justify-between gap-3 py-2 text-xs">
                    <span className="min-w-0">
                      <span className="font-bold text-blue-600">{e.code}</span>{" "}
                      <span className="text-slate-800">{e.title}</span>
                      <span className="block text-[11px] text-slate-500">
                        {e.reversalOf ? `Reversal of ${e.reversalOf}, reduces spending only after approval · ` : ""}
                        {e.submittedBy}, {formatDate(e.date)}
                      </span>
                    </span>
                    <span className="whitespace-nowrap font-semibold text-slate-900">{formatNPR(e.amount)}</span>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-rose-800">
              Rejected, needs a fix ({rejectedList.length})
            </h3>
            {rejectedList.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">No rejected expenses.</p>
            ) : (
              <ul className="mt-2 flex flex-col divide-y divide-slate-100">
                {rejectedList.map((e) => (
                  <li key={e.id} className="py-2 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="font-bold text-blue-600">{e.code}</span>{" "}
                        <span className="text-slate-800">{e.title}</span>
                      </span>
                      <span className="whitespace-nowrap font-semibold text-slate-900">{formatNPR(e.amount)}</span>
                    </div>
                    {e.rejectionReason && (
                      <p className="mt-0.5 text-[11px] text-rose-700">PM&apos;s reason: {e.rejectionReason}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">Planned Budget vs Approved Spending by Activity</h2>
            <p className="text-xs text-slate-500">Shared costs are not spread over the activities. They are shown once, in the shared row, which holds the budget not given to any activity.</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Activity & Project</th>
                  <th className="px-6 py-3.5 text-right">Planned Budget</th>
                  <th className="px-6 py-3.5 text-right">Approved</th>
                  <th className="px-6 py-3.5 text-right">Waiting</th>
                  <th className="px-6 py-3.5 text-right">Remaining</th>
                  <th className="px-6 py-3.5">Used</th>
                  <th className="px-6 py-3.5">Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tableRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      No activities for this project yet.
                    </td>
                  </tr>
                ) : (
                  tableRows.map((r) => {
                    const hasBudget = r.planned > 0;
                    const used = hasBudget ? (r.approved / r.planned) * 100 : 0;
                    const over = r.approved > Math.max(r.planned, 0);
                    const overAllocated = r.isShared && r.planned < 0;
                    const remaining = r.planned - r.approved;
                    const check = overAllocated
                      ? { text: "Activity budgets exceed the project budget", cls: "text-rose-600" }
                      : over
                        ? { text: "Over budget", cls: "text-rose-600" }
                        : r.approved === 0 && r.pending === 0
                          ? { text: "No spending yet", cls: "text-slate-500" }
                          : { text: "Within budget", cls: "text-emerald-600" };
                    return (
                      <tr key={r.key} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-blue-600">{r.code}</span>
                            <span className="font-semibold text-slate-900">{r.title}</span>
                            <span className="text-[11px] text-slate-500">{r.projectName}</span>
                          </div>
                        </td>
                        <td className={`px-6 py-4 text-right text-xs font-semibold whitespace-nowrap ${r.planned < 0 ? "text-rose-600" : "text-slate-900"}`}>
                          {formatNPR(r.planned)}
                        </td>
                        <td className="px-6 py-4 text-right text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {formatNPR(r.approved)}
                        </td>
                        <td className="px-6 py-4 text-right text-xs whitespace-nowrap text-amber-700">
                          {r.pending > 0 ? formatNPR(r.pending) : "—"}
                        </td>
                        <td className={`px-6 py-4 text-right text-xs whitespace-nowrap ${over ? "font-semibold text-rose-600" : "text-slate-700"}`}>
                          {over ? `Over by ${formatNPR(r.approved - Math.max(r.planned, 0))}` : formatNPR(remaining)}
                        </td>
                        <td className="px-6 py-4">
                          {!hasBudget ? (
                            <span className="text-xs text-slate-400">—</span>
                          ) : (
                            <div className="flex w-32 flex-col gap-1.5">
                              <span className="text-xs font-semibold text-slate-700">{used.toFixed(1)}%</span>
                              <div
                                role="progressbar"
                                aria-valuenow={Math.min(Math.max(Math.round(used), 0), 100)}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={`${r.code} budget used`}
                                className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                              >
                                <div
                                  className={`h-full rounded-full ${over ? "bg-rose-500" : "bg-blue-600"}`}
                                  style={{ width: `${Math.min(Math.max(used, 0), 100)}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </td>
                        <td className={`px-6 py-4 text-xs font-medium ${check.cls}`}>{check.text}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {tableRows.length > 0 && (
                <tfoot className="border-t border-slate-200 bg-slate-50/75 text-xs font-bold text-slate-900">
                  <tr>
                    <td className="px-6 py-3.5">Total</td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">{formatNPR(plannedTotal)}</td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">{formatNPR(tableApproved)}</td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap text-amber-700">
                      {tablePending > 0 ? formatNPR(tablePending) : "—"}
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-600">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">How the budget adds up</h3>
            <dl className="grid max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-1">
              <dt>Project budget</dt>
              <dd className="text-right font-semibold text-slate-900">{formatNPR(budget)}</dd>
              <dt>Less: activity budgets</dt>
              <dd className="text-right">{formatNPR(activityBudgetTotal)}</dd>
              <dt className="font-semibold text-slate-800">Shared costs & unallocated budget</dt>
              <dd className={`text-right font-semibold ${sharedBudgetTotal < 0 ? "text-rose-600" : "text-slate-900"}`}>
                {formatNPR(sharedBudgetTotal)}
              </dd>
            </dl>
            {sharedBudgetTotal < 0 && (
              <p className="mt-2 font-medium text-rose-600">
                Activity budgets are {formatNPR(-sharedBudgetTotal)} more than the project budget. Fix the budgets.
              </p>
            )}

            {integrityProblems.length === 0 ? (
              <p className="mt-3 font-medium text-emerald-700">
                Check passed: every approved expense is counted once ({formatNPR(tableApproved)} in this table ={" "}
                {formatNPR(approvedTotal)} in the summary).
              </p>
            ) : (
              <div role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
                <p className="font-semibold">
                  Data check found {integrityProblems.length} problem{integrityProblems.length === 1 ? "" : "s"}:
                </p>
                <ul className="mt-1 list-disc pl-4">
                  {integrityProblems.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          You record expenses but cannot approve or reject them. Pending, rejected and withdrawn expenses do not count
          as spending, and a waiting reversal reduces spending only after it is approved. Confirmed funding means the donor agreed with the recorded amount; Sakshya does not verify bank
          transfers. Numbers here are sample data.
        </p>
      </main>
    </>
  );
}
