"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Info,
  Landmark,
  PiggyBank,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react";
import FinanceTopBar from "@/components/Finance/FinanceTopBar";
import StatCard from "@/components/StatCard";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import { npr as formatNPR } from "@/lib/format";
import { getFinanceExpensesData } from "@/app/actions/finance/expenses";
import type {
  FinanceExpense,
  FinanceProjectOption,
} from "@/app/actions/finance/expenses";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

type TableRow = {
  key: string;
  code: string;
  title: string;
  projectName: string;
  planned: number;
  approved: number;
  pending: number;
  isShared: boolean;
  unitLabel?: string | null;
  budgetedCostPerUnit?: number | null;
  actualCostPerUnit?: number | null;
};

type BudgetRow = {
  id: string;
  code: string;
  label: string;
  budget: number;
  approved: number;
  pending: number;
  confirmed: number;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const parseISO = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);

const formatDate = (iso: string) =>
  parseISO(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });

const pctOf = (n: number, d: number) => (d > 0 ? (n / d) * 100 : 0);
const pct = (n: number, d: number) => pctOf(n, d).toFixed(1);

function formatAxisLakh(val: number): string {
  if (val <= 0) return "0";
  if (val >= 100_000) {
    const lakhs = val / 100_000;
    const formatted = Number.isInteger(lakhs) ? lakhs.toFixed(0) : lakhs.toFixed(1).replace(/\.0$/, "");
    return `${formatted}L`;
  }
  if (val >= 1_000) {
    return `${Math.round(val / 1_000)}K`;
  }
  return String(Math.round(val));
}

const isApproved = (e: FinanceExpense) => e.status === "Approved";
const isPending = (e: FinanceExpense) => e.status === "Pending";
const isRejected = (e: FinanceExpense) => e.status === "Rejected";

const sumAmount = (list: FinanceExpense[]) => list.reduce((s, e) => s + e.amount, 0);
const sumPositive = (list: FinanceExpense[]) =>
  list.reduce((s, e) => s + Math.max(e.amount, 0), 0);

const selectCls =
  "rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer";

function EmptyText({ text }: { text: string }) {
  return <p className="py-8 text-center text-xs text-slate-400">{text}</p>;
}

/* ------------------------------------------------------------------ */
/* Chart 1: Budget vs Spending by Project                              */
/* ------------------------------------------------------------------ */

function ProjectBudgetBars({ rows }: { rows: BudgetRow[] }) {
  if (rows.length === 0) return <EmptyText text="No projects to show." />;

  return (
    <div>
      <ul className="flex flex-col gap-5">
        {rows.map((r) => {
          const hasBudget = r.budget > 0;
          const used = pctOf(r.approved, r.budget);
          const over = hasBudget && r.approved > r.budget;
          const approvedW = hasBudget ? Math.min(Math.max(used, 0), 100) : 0;
          const pendingW = hasBudget
            ? Math.min(Math.max(pctOf(r.pending, r.budget), 0), 100 - approvedW)
            : 0;
          const tick = hasBudget ? Math.min(Math.max(pctOf(r.confirmed, r.budget), 0), 100) : 0;
          const unallocatedOnProject = Math.max(0, r.confirmed - r.budget);

          return (
            <li key={r.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-slate-800 truncate">{r.label}</span>
                  {over && (
                    <span className="shrink-0 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      Over budget
                    </span>
                  )}
                </div>
                <span className="whitespace-nowrap text-slate-500">
                  {formatNPR(r.approved)} / {formatNPR(r.budget)} ·{" "}
                  <strong className={over ? "text-rose-600" : "text-slate-900"}>
                    {hasBudget ? `${used.toFixed(1)}%` : "—"}
                  </strong>
                </span>
              </div>

              <div className="relative mt-2 h-3">
                <div
                  role="img"
                  aria-label={`${r.label}: approved ${formatNPR(r.approved)} of allocated budget ${formatNPR(r.budget)}`}
                  className="absolute inset-0 overflow-hidden rounded-full bg-slate-100"
                >
                  <div
                    className={`absolute inset-y-0 left-0 transition-all ${
                      over ? "bg-rose-600" : "bg-blue-600"
                    }`}
                    style={{ width: `${approvedW}%` }}
                  />
                  {pendingW > 0 && (
                    <div
                      className="absolute inset-y-0 bg-amber-300"
                      style={{ left: `${approvedW}%`, width: `${pendingW}%` }}
                    />
                  )}
                </div>
                {tick > 0 && tick < 100 && (
                  <span
                    title={`Confirmed funding: ${formatNPR(r.confirmed)}`}
                    className="absolute -bottom-1 -top-1 w-0.5 rounded bg-slate-800"
                    style={{ left: `${tick}%` }}
                  />
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-slate-500">
                <span>Confirmed: {formatNPR(r.confirmed)}</span>
                <div className="flex flex-wrap items-center gap-3">
                  {r.pending > 0 && (
                    <span className="font-medium text-amber-700">
                      Pending: {formatNPR(r.pending)} (excluded)
                    </span>
                  )}
                  {unallocatedOnProject > 0 && (
                    <span className="font-medium text-blue-700">
                      Allocate garna baki: {formatNPR(unallocatedOnProject)}
                    </span>
                  )}
                  {over && (
                    <span className="font-semibold text-rose-600">
                      Over by {formatNPR(r.approved - r.budget)}
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" /> Approved
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-300" /> Pending (not counted)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" /> Over budget
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-0.5 rounded bg-slate-800" /> Confirmed funding
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-slate-200 bg-slate-100" /> Allocated budget
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chart 2: Allocation Stacked Bar (Activity budgets | Shared pool)    */
/* ------------------------------------------------------------------ */

function AllocationStackedCard({
  allocatedTotal,
  activityTotal,
  sharedPoolTotal,
}: {
  allocatedTotal: number;
  activityTotal: number;
  sharedPoolTotal: number;
}) {
  if (allocatedTotal <= 0 && activityTotal <= 0) {
    return <EmptyText text="No allocated budgets yet." />;
  }

  const base = Math.max(allocatedTotal, activityTotal, 1);
  const actPct = Math.min(100, Math.max(0, (activityTotal / base) * 100));
  const sharedPositive = Math.max(0, sharedPoolTotal);
  const sharedPct = allocatedTotal > 0 ? Math.max(0, 100 - actPct) : 0;
  const overAllocated = sharedPoolTotal < 0;

  return (
    <div className="flex flex-col justify-between gap-5">
      <div>
        <div className="mb-2 flex items-baseline justify-between text-xs">
          <span className="font-medium text-slate-600">Total Allocated Budget</span>
          <span className="font-bold text-slate-900">{formatNPR(allocatedTotal)}</span>
        </div>

        <div
          role="img"
          aria-label={`Allocation: Activity budgets ${formatNPR(activityTotal)}, Shared pool ${formatNPR(sharedPoolTotal)}`}
          className="flex h-5 w-full overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className={`h-full transition-all ${overAllocated ? "bg-rose-500" : "bg-blue-600"}`}
            style={{ width: `${actPct}%` }}
            title={`Activity budgets: ${formatNPR(activityTotal)}`}
          />
          {!overAllocated && sharedPct > 0 && (
            <div
              className="h-full bg-slate-300 transition-all"
              style={{ width: `${sharedPct}%` }}
              title={`Shared pool: ${formatNPR(sharedPositive)}`}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className={`h-2.5 w-2.5 rounded-sm ${overAllocated ? "bg-rose-500" : "bg-blue-600"}`} />
            <span className="font-semibold">Activity budgets</span>
          </div>
          <p className="mt-1.5 text-sm font-bold text-slate-900">{formatNPR(activityTotal)}</p>
          <p className="text-[11px] text-slate-500">
            {allocatedTotal > 0 ? `${pct(activityTotal, allocatedTotal)}% of allocated` : "—"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className={`h-2.5 w-2.5 rounded-sm ${overAllocated ? "bg-rose-500" : "bg-slate-300"}`} />
            <span className="font-semibold">Shared pool</span>
          </div>
          <p className={`mt-1.5 text-sm font-bold ${overAllocated ? "text-rose-600" : "text-slate-900"}`}>
            {formatNPR(sharedPoolTotal)}
          </p>
          <p className="text-[11px] text-slate-500">
            {overAllocated
              ? "Activities exceed allocated budget"
              : allocatedTotal > 0
                ? `${pct(sharedPositive, allocatedTotal)}% of allocated`
                : "—"}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chart 3: Spending Over Time (Line + Budget Dashed Reference)        */
/* ------------------------------------------------------------------ */

function SpendingTrend({
  points,
  budget,
}: {
  points: { date: string; value: number }[];
  budget: number;
}) {
  if (points.length < 2) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center">
        <p className="text-xs font-semibold text-slate-600">Not enough data yet</p>
        <p className="mt-1 text-[11px] text-slate-400">
          {points.length === 1
            ? `1 approved date recorded (${formatDate(points[0].date)}: ${formatNPR(points[0].value)}). At least 2 dates are required to plot a trend.`
            : "At least 2 approved expense dates are needed to plot cumulative spending."}
        </p>
      </div>
    );
  }

  const W = 520;
  const H = 220;
  const R = 18;
  const T = 18;
  const B = 32;

  const times = points.map((p) => parseISO(p.date).getTime());
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const rawMax = Math.max(budget, ...points.map((p) => p.value), 100_000);
  // Nice rounded top tick for clean 0, 2.5L, 5L, 7.5L, 10L intervals
  const maxY =
    rawMax <= 1_000_000 && rawMax >= 600_000
      ? 1_000_000
      : Math.ceil((rawMax * 1.05) / 100_000) * 100_000;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxY);
  const L = 48;
  const x = (t: number) => (t1 === t0 ? L : L + ((t - t0) / (t1 - t0)) * (W - L - R));
  const y = (v: number) => T + (1 - v / maxY) * (H - T - B);

  const path = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(times[i]).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(" ");
  const last = points[points.length - 1];

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Cumulative approved spending over time. Latest ${formatNPR(last.value)} on ${formatDate(last.date)}`}
        className="h-auto w-full"
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth="1" />
            <text x={L - 8} y={y(v) + 3.5} textAnchor="end" fontSize="10" fill="#64748b">
              {formatAxisLakh(v)}
            </text>
          </g>
        ))}

        {budget > 0 && (
          <>
            <line
              x1={L}
              x2={W - R}
              y1={y(budget)}
              y2={y(budget)}
              stroke="#475569"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text x={W - R} y={Math.max(T + 10, y(budget) - 6)} textAnchor="end" fontSize="10" fill="#475569">
              Budget {formatAxisLakh(budget)}
            </text>
          </>
        )}

        <path d={path} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={p.date} cx={x(times[i])} cy={y(p.value)} r="3.5" fill="#2563eb">
            <title>{`${formatDate(p.date)}: ${formatNPR(p.value)}`}</title>
          </circle>
        ))}

        <text x={L} y={H - 8} textAnchor="start" fontSize="10" fill="#64748b">
          {formatDate(points[0].date)}
        </text>
        <text x={W - R} y={H - 8} textAnchor="end" fontSize="10" fill="#64748b">
          {formatDate(last.date)}
        </text>
      </svg>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-blue-600" /> Cumulative approved
        </span>
        {budget > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-600" /> Allocated budget
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chart 4: By Category (Horizontal Bars, Largest to Smallest)         */
/* ------------------------------------------------------------------ */

function CategoryBars({ rows }: { rows: { label: string; amount: number }[] }) {
  const items = rows.filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount);
  const total = items.reduce((s, r) => s + r.amount, 0);
  if (items.length === 0 || total <= 0) {
    return <EmptyText text="No approved expenses yet." />;
  }
  const max = Math.max(...items.map((r) => r.amount));

  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="font-semibold text-slate-800">{r.label}</span>
            <span className="whitespace-nowrap text-slate-500">
              {formatNPR(r.amount)} ·{" "}
              <strong className="text-slate-900">{pct(r.amount, total)}%</strong>
            </span>
          </div>
          <div
            role="img"
            aria-label={`${r.label}: ${formatNPR(r.amount)}`}
            className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
          >
            <div
              className="h-full rounded-full bg-blue-600"
              style={{ width: `${pctOf(r.amount, max)}%` }}
            />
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
  const [allProjects, setAllProjects] = useState<FinanceProjectOption[]>([]);
  const [allExpenses, setAllExpenses] = useState<FinanceExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    getFinanceExpensesData()
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          setLoadError(res.error);
          setLoading(false);
          return;
        }
        setAllProjects(res.data.projects);
        setAllExpenses(res.data.expenses.filter((e) => e.status !== "Withdrawn"));
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load budget vs expenses. Please refresh.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <>
        <FinanceTopBar
          title="Budget vs Expenses"
          subtitle="Compare allocated project and activity budgets against approved spending."
          showSearch={false}
        />
        <PortalPageSkeleton />
      </>
    );
  }
  if (loadError) {
    return (
      <>
        <FinanceTopBar
          title="Budget vs Expenses"
          subtitle="Compare allocated project and activity budgets against approved spending."
          showSearch={false}
        />
        <main className="flex w-full min-w-0 flex-col gap-6 p-6 sm:p-8 text-xs font-semibold text-rose-600">
          {loadError}
        </main>
      </>
    );
  }

  const projects =
    projectId === "All" ? allProjects : allProjects.filter((p) => p.id === projectId);
  const projectIds = new Set(projects.map((p) => p.id));
  const scoped = allExpenses.filter((e) => projectIds.has(e.projectId));

  const approvedList = scoped.filter(isApproved);
  const pendingList = scoped.filter(isPending);
  const rejectedList = scoped.filter(isRejected);

  // Totals (Approved ONLY counts toward actual spending, including approved shared costs on projects)
  const allocatedBudgetTotal = projects.reduce((s, p) => s + p.allocatedBudget, 0);
  const confirmedScope = projects.reduce((s, p) => s + p.confirmedFunding, 0);
  const approvedTotal = projects.reduce((s, p) => s + p.approvedExpenses, 0);
  const pendingTotal = projects.reduce((s, p) => s + p.pendingExpenses, 0);
  const unallocatedFunding = Math.max(0, confirmedScope - allocatedBudgetTotal);
  const unspentConfirmed = confirmedScope - approvedTotal;
  const remainingBudget = allocatedBudgetTotal - approvedTotal;

  const hasFundingGap = approvedTotal > confirmedScope;
  const overAllocatedProjects = projects.filter((p) => {
    const actSum = p.activities.reduce((s, a) => s + a.allocatedBudget, 0);
    return p.allocatedBudget > 0 && actSum > p.allocatedBudget;
  });
  const hasOverBudget =
    (allocatedBudgetTotal > 0 && approvedTotal > allocatedBudgetTotal) ||
    projects.some((p) => p.allocatedBudget > 0 && p.approvedExpenses > p.allocatedBudget);

  const projectsWithUnallocatedTip = projects.filter(
    (p) => p.confirmedFunding > p.allocatedBudget
  );

  const projectRows: BudgetRow[] = projects.map((p) => ({
    id: p.id,
    code: p.code,
    label: `${p.code} · ${p.name}`,
    budget: p.allocatedBudget,
    approved: p.approvedExpenses,
    pending: p.pendingExpenses,
    confirmed: p.confirmedFunding,
  }));

  // Cumulative approved spending by date (approved direct expenses)
  const byDate = new Map<string, number>();
  for (const e of approvedList) {
    byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amount);
  }
  const trendPoints = Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .reduce<{ date: string; value: number }[]>((acc, [date, amount]) => {
      const prev = acc.length > 0 ? acc[acc.length - 1].value : 0;
      return [...acc, { date, value: prev + amount }];
    }, []);

  // Category breakdown (including shared cost delta if approvedTotal > direct approved)
  const catMap = new Map<string, number>();
  for (const e of approvedList) {
    catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amount);
  }
  const directApprovedSum = sumAmount(approvedList);
  const sharedDelta = Math.round((approvedTotal - directApprovedSum) * 100) / 100;
  if (sharedDelta > 0.01) {
    catMap.set("Shared Costs", (catMap.get("Shared Costs") ?? 0) + sharedDelta);
  }
  const categoryRows = Array.from(catMap.entries()).map(([label, amount]) => ({
    label,
    amount,
  }));

  // Activity rows first, then Shared pool row(s) at the very bottom
  const activityTableRows: TableRow[] = projects.flatMap((p) =>
    p.activities.map((a) => {
      const actPending = sumPositive(
        pendingList.filter((e) => e.activityId === a.id)
      );
      return {
        key: a.id,
        code: a.code,
        title: a.title,
        projectName: `${p.code} · ${p.name}`,
        planned: a.allocatedBudget,
        approved: a.approvedExpenses,
        pending: Math.max(a.pendingExpenses, actPending),
        isShared: false,
        unitLabel: a.unitLabel ?? null,
        budgetedCostPerUnit: a.budgetedCostPerUnit ?? null,
        actualCostPerUnit: a.actualCostPerUnit ?? null,
      };
    })
  );

  const activityBudgetTotal = projects
    .flatMap((p) => p.activities)
    .reduce((s, a) => s + a.allocatedBudget, 0);
  const sharedPoolBudget = allocatedBudgetTotal - activityBudgetTotal;
  const activityApprovedSum = activityTableRows.reduce((s, r) => s + r.approved, 0);
  const sharedPoolApproved = Math.max(0, approvedTotal - activityApprovedSum);
  const activityPendingSum = activityTableRows.reduce((s, r) => s + r.pending, 0);
  const sharedPoolPending = Math.max(0, pendingTotal - activityPendingSum);

  const sharedPoolRow: TableRow | null =
    sharedPoolBudget !== 0 || sharedPoolApproved > 0 || sharedPoolPending > 0
      ? {
          key: `shared-pool-${projectId}`,
          code: "SHARED POOL",
          title: "Shared pool (unassigned to specific activities)",
          projectName:
            projects.length === 1
              ? `${projects[0].code} · ${projects[0].name}`
              : `${projects.length} projects`,
          planned: sharedPoolBudget,
          approved: sharedPoolApproved,
          pending: sharedPoolPending,
          isShared: true,
        }
      : null;

  const tableRows: TableRow[] = sharedPoolRow
    ? [...activityTableRows, sharedPoolRow]
    : activityTableRows;

  const plannedTotal = tableRows.reduce((s, r) => s + r.planned, 0);
  const tableApproved = tableRows.reduce((s, r) => s + r.approved, 0);
  const tablePending = tableRows.reduce((s, r) => s + r.pending, 0);

  return (
    <>
      <FinanceTopBar
        title="Budget vs Expenses"
        subtitle="Compare allocated project and activity budgets against approved spending. Only PM-approved expenses count as actual spending."
        searchPlaceholder="Search budgets, projects, or pages..."
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* 1. Funding Gap Banner (Highest severity: approved spending > confirmed funding) */}
        {hasFundingGap && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-5 py-4 text-xs text-rose-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">
                Funding Gap Alert: Approved spending ({formatNPR(approvedTotal)}) exceeds confirmed funding ({formatNPR(confirmedScope)})
              </p>
              <p className="mt-0.5 text-rose-800">
                Shortfall of {formatNPR(approvedTotal - confirmedScope)}. Confirm additional funding before approving further payments.
              </p>
            </div>
          </div>
        )}

        {/* 2. Top Filter Bar + Unallocated Tip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs">
          <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto">
            <label htmlFor={projectFilterId} className="shrink-0 text-xs font-semibold text-slate-600">
              Project:
            </label>
            <select
              id={projectFilterId}
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className={`${selectCls} min-w-0 flex-1 max-w-full sm:max-w-[320px] truncate`}
            >
              <option value="All">All Projects</option>
              {allProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </select>
          </div>

          {projectsWithUnallocatedTip.length > 0 && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-medium text-blue-800">
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>
                Allocate garna baki:{" "}
                {projectsWithUnallocatedTip
                  .map((p) => `${p.code} (${formatNPR(p.confirmedFunding - p.allocatedBudget)})`)
                  .join(", ")}
              </span>
            </div>
          )}
        </div>

        {/* 3. Summary Cards (4 cards in exact required order & naming) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Allocated Budget"
            value={formatNPR(allocatedBudgetTotal)}
            note={`${projects.length} project${projects.length === 1 ? "" : "s"}`}
            icon={<Wallet className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="Confirmed Funding"
            value={formatNPR(confirmedScope)}
            note={`Unallocated: ${formatNPR(unallocatedFunding)}`}
            icon={<Landmark className="h-5 w-5" />}
            tone="violet"
          />
          <StatCard
            label="Approved Expenses"
            value={formatNPR(approvedTotal)}
            note={
              allocatedBudgetTotal > 0
                ? `${pct(approvedTotal, allocatedBudgetTotal)}% of allocated budget`
                : "No allocated budget"
            }
            icon={<TrendingUp className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Unspent confirmed funding"
            value={formatNPR(unspentConfirmed)}
            note={`Allocated budget left: ${formatNPR(remainingBudget)}`}
            icon={<PiggyBank className="h-5 w-5" />}
            tone={unspentConfirmed < 0 ? "rose" : "slate"}
            danger={unspentConfirmed < 0}
          />
        </div>

        {/* 4. Over-Budget & Over-Allocation Alerts */}
        {overAllocatedProjects.length > 0 && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Activity allocation overrun: Activity budgets exceed the project budget on{" "}
              {overAllocatedProjects
                .map((p) => {
                  const actSum = p.activities.reduce((s, a) => s + a.allocatedBudget, 0);
                  return `${p.code} (${formatNPR(actSum)} allocated vs ${formatNPR(p.allocatedBudget)} budget)`;
                })
                .join(", ")}
              .
            </span>
          </div>
        )}

        {hasOverBudget && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              Over-budget alert: Approved spending has exceeded the allocated budget on{" "}
              {projects
                .filter((p) => p.allocatedBudget > 0 && p.approvedExpenses > p.allocatedBudget)
                .map((p) => `${p.code} (${formatNPR(p.approvedExpenses - p.allocatedBudget)} over)`)
                .join(", ") || "the selected scope"}.
            </span>
          </div>
        )}

        {/* 5. Row 1 Charts: Budget vs Spending by Project + Allocation */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">
              Budget vs Spending by Project
            </h2>
            <p className="mb-5 text-xs text-slate-500">
              Full bar = allocated budget. Only approved expenses count toward official spending.
            </p>
            <ProjectBudgetBars rows={projectRows} />
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Allocation</h2>
            <p className="mb-5 text-xs text-slate-500">
              How allocated project budgets are divided between activity budgets and the shared pool.
            </p>
            <AllocationStackedCard
              allocatedTotal={allocatedBudgetTotal}
              activityTotal={activityBudgetTotal}
              sharedPoolTotal={sharedPoolBudget}
            />
          </section>
        </div>

        {/* 6. Row 2 Charts: Spending Over Time + By Category */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Spending over time</h2>
            <p className="mb-5 text-xs text-slate-500">
              Cumulative approved expenses plotted against the allocated budget line.
            </p>
            <SpendingTrend points={trendPoints} budget={allocatedBudgetTotal} />
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">By category</h2>
            <p className="mb-5 text-xs text-slate-500">
              Approved expenditures ranked from highest to lowest.
            </p>
            <CategoryBars rows={categoryRows} />
          </section>
        </div>

        {/* 7. Needs Attention (2 small clickable cards or "Nothing is waiting") */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Needs attention</h2>
              <p className="text-xs text-slate-500">
                Pending and rejected items excluded from official approved spending.
              </p>
            </div>
          </div>

          {pendingList.length === 0 && rejectedList.length === 0 ? (
            <p className="rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-500">
              Nothing is waiting
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Link
                href="/finance/expenses?status=Pending"
                className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs transition hover:bg-amber-100/70"
              >
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-amber-700" />
                  <div>
                    <p className="font-bold text-amber-900">
                      Waiting for approval: {pendingList.length}
                    </p>
                    <p className="text-[11px] text-amber-700">
                      {formatNPR(sumPositive(pendingList))} awaiting PM review
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-amber-700" />
              </Link>

              <Link
                href="/finance/expenses?status=Rejected"
                className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs transition hover:bg-rose-100/70"
              >
                <div className="flex items-center gap-2.5">
                  <XCircle className="h-4 w-4 text-rose-700" />
                  <div>
                    <p className="font-bold text-rose-900">
                      Rejected: {rejectedList.length}
                    </p>
                    <p className="text-[11px] text-rose-700">
                      {rejectedList.length > 0
                        ? `${formatNPR(sumPositive(rejectedList))} needs fix & resubmit`
                        : "No rejected vouchers"}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-rose-700" />
              </Link>
            </div>
          )}
        </section>

        {/* 8. Activity Table (Used bar + exact status rules + Shared pool at bottom) */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">
              Activity Budgets vs Approved Spending
            </h2>
            <p className="text-xs text-slate-500">
              Activity-wise budgets, approved spending, unit cost, and status. Shared pool appears in the bottom row.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-6 py-3.5">Activity & Project</th>
                  <th className="px-4 py-3.5 text-right">Allocated</th>
                  <th className="px-4 py-3.5 text-right">Approved</th>
                  <th className="px-4 py-3.5 text-right">Pending</th>
                  <th className="px-4 py-3.5 text-right">Remaining</th>
                  <th className="px-4 py-3.5 text-right">Unit Cost (Budg / Act)</th>
                  <th className="px-4 py-3.5">Used</th>
                  <th className="px-6 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tableRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-slate-500">
                      No activities for this project yet.
                    </td>
                  </tr>
                ) : (
                  tableRows.map((r) => {
                    const hasBudget = r.planned > 0;
                    const used = hasBudget ? (r.approved / r.planned) * 100 : 0;
                    const over = hasBudget ? r.approved > r.planned : r.approved > 0;
                    const overAllocated = r.isShared && r.planned < 0;
                    const remaining = r.planned - r.approved;

                    let statusBadge: { text: string; cls: string };
                    if (overAllocated || over) {
                      statusBadge = {
                        text: overAllocated ? "Over-allocated" : "Over budget",
                        cls: "border-rose-200 bg-rose-50 text-rose-700",
                      };
                    } else if (r.approved === 0) {
                      statusBadge = {
                        text: "No spending yet",
                        cls: "border-slate-200 bg-slate-100 text-slate-600",
                      };
                    } else if (hasBudget && used >= 80) {
                      statusBadge = {
                        text: "Near limit",
                        cls: "border-amber-200 bg-amber-50 text-amber-800",
                      };
                    } else {
                      statusBadge = {
                        text: "Within budget",
                        cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
                      };
                    }

                    return (
                      <tr
                        key={r.key}
                        className={`transition hover:bg-slate-50/60 ${
                          r.isShared ? "bg-slate-50/80 font-medium" : ""
                        }`}
                      >
                        <td className="px-6 py-3.5">
                          <div className="flex flex-col">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-bold ${
                                  r.isShared
                                    ? "rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] text-indigo-700"
                                    : "text-blue-600"
                                }`}
                              >
                                {r.code}
                              </span>
                            </div>
                            <span className="mt-0.5 font-semibold text-slate-900">
                              {r.title}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {r.projectName}
                            </span>
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-semibold whitespace-nowrap ${
                            r.planned < 0 ? "text-rose-600" : "text-slate-900"
                          }`}
                        >
                          {formatNPR(r.planned)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                          {formatNPR(r.approved)}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap text-amber-700">
                          {r.pending > 0 ? formatNPR(r.pending) : "—"}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right whitespace-nowrap ${
                            over ? "font-semibold text-rose-600" : "text-slate-700"
                          }`}
                        >
                          {over
                            ? `Over by ${formatNPR(r.approved - Math.max(r.planned, 0))}`
                            : formatNPR(remaining)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-[11px] whitespace-nowrap text-slate-600">
                          {r.isShared ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <div>
                              <div>
                                Budg:{" "}
                                {r.budgetedCostPerUnit != null
                                  ? formatNPR(r.budgetedCostPerUnit)
                                  : "N/A"}
                              </div>
                              <div className="font-semibold text-slate-900">
                                Act:{" "}
                                {r.actualCostPerUnit != null
                                  ? `${formatNPR(r.actualCostPerUnit)}${r.unitLabel ? ` / ${r.unitLabel}` : ""}`
                                  : "N/A"}
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {!hasBudget ? (
                            <span className="text-xs text-slate-400">—</span>
                          ) : (
                            <div className="flex w-28 flex-col gap-1">
                              <span
                                className={`text-xs font-semibold ${
                                  over
                                    ? "text-rose-600"
                                    : used >= 80
                                      ? "text-amber-700"
                                      : "text-slate-700"
                                }`}
                              >
                                {used.toFixed(1)}%
                              </span>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${
                                    over
                                      ? "bg-rose-600"
                                      : used >= 80
                                        ? "bg-amber-400"
                                        : "bg-blue-600"
                                  }`}
                                  style={{ width: `${Math.min(Math.max(used, 0), 100)}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge.cls}`}
                          >
                            {statusBadge.text}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {tableRows.length > 0 && (
                <tfoot className="border-t border-slate-200 bg-slate-50/75 text-xs font-bold text-slate-900">
                  <tr>
                    <td className="px-6 py-3.5">Total</td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      {formatNPR(plannedTotal)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      {formatNPR(tableApproved)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap text-amber-700">
                      {tablePending > 0 ? formatNPR(tablePending) : "—"}
                    </td>
                    <td colSpan={4} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
