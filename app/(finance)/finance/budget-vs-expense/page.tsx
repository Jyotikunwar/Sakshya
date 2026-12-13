"use client";

import { useEffect, useId, useState } from "react";
import { Wallet, Landmark, TrendingUp, PiggyBank, Clock } from "lucide-react";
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
};

type BudgetRow = {
  id: string;
  label: string;
  budget: number;
  approved: number;
  pending: number;
  confirmed: number;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const parseISO = (iso: string) => new Date(`${iso}T00:00:00`);
const formatDate = (iso: string) =>
  parseISO(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const fmt = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const formatNPR = (n: number) =>
  `${n < 0 ? "-" : ""}NPR ${Math.abs(n).toLocaleString("en-IN", {
    maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0,
  })}`;

const pctOf = (n: number, d: number) => (d > 0 ? (n / d) * 100 : 0);
const pct = (n: number, d: number) => pctOf(n, d).toFixed(1);

const isApproved = (e: FinanceExpense) => e.status === "Approved";
const isPending = (e: FinanceExpense) => e.status === "Pending";
const isRejected = (e: FinanceExpense) => e.status === "Rejected";

const sumAmount = (list: FinanceExpense[]) => list.reduce((s, e) => s + e.amount, 0);
const sumNew = (list: FinanceExpense[]) =>
  list.reduce((s, e) => s + Math.max(e.amount, 0), 0);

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
          const over = r.approved > r.budget && r.budget > 0;
          const approvedW = Math.min(Math.max(used, 0), 100);
          const pendingW = Math.min(pctOf(r.pending, r.budget), 100 - approvedW);
          const tick = Math.min(pctOf(r.confirmed, r.budget), 100);
          const committedOver = !over && r.budget > 0 && r.approved + r.pending > r.budget;
          return (
            <li key={r.id}>
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="font-semibold text-slate-800">{r.label}</span>
                <span className="whitespace-nowrap text-slate-500">
                  {formatNPR(r.approved)} of {formatNPR(r.budget)} ·{" "}
                  <strong className={over ? "text-rose-600" : "text-slate-900"}>
                    {used.toFixed(1)}%
                  </strong>
                </span>
              </div>

              <div className="relative mt-1.5 h-3">
                <div
                  role="img"
                  aria-label={`${r.label}: approved ${formatNPR(r.approved)} of allocated budget ${formatNPR(r.budget)}`}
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
                    title={`Project confirmed funding ${formatNPR(r.confirmed)}`}
                    className="absolute -bottom-1 -top-1 w-0.5 rounded bg-slate-700"
                    style={{ left: `${tick}%` }}
                  />
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap justify-between gap-x-4 gap-y-0.5 text-[11px] text-slate-500">
                <span>Confirmed on project: {formatNPR(r.confirmed)}</span>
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
          <span className="h-3 w-0.5 rounded bg-slate-700" /> Project-direct confirmed funding
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-slate-200 bg-slate-100" /> Full bar = allocated budget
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
  points: { date: string; value: number }[];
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
  const maxY = Math.max(budget, ...points.map((p) => p.value), 1) * 1.08;
  const L = Math.max(52, fmt(Math.round(maxY)).length * 6 + 14);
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
        aria-label={`Cumulative approved spending over time. Latest ${formatNPR(last.value)} on ${formatDate(last.date)}`}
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

        <line
          x1={L}
          x2={W - R}
          y1={y(budget)}
          y2={y(budget)}
          stroke="#475569"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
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
          <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-600" /> Allocated budget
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
            aria-label={`${r.label}: ${formatNPR(r.amount)}`}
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
  const [allProjects, setAllProjects] = useState<FinanceProjectOption[]>([]);
  const [allExpenses, setAllExpenses] = useState<FinanceExpense[]>([]);
  const [orgConfirmed, setOrgConfirmed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    getFinanceExpensesData().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setLoadError(res.error);
        setLoading(false);
        return;
      }
      setAllProjects(res.data.projects);
      setAllExpenses(res.data.expenses.filter((e) => e.status !== "Withdrawn"));
      setOrgConfirmed(res.data.fundingOverview.totalConfirmedFunding);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <main className="p-8 text-sm text-slate-500">Loading budget vs expenses…</main>;
  }
  if (loadError) {
    return <main className="p-8 text-sm font-semibold text-rose-600">{loadError}</main>;
  }

  const projects =
    projectId === "All" ? allProjects : allProjects.filter((p) => p.id === projectId);
  const projectIds = new Set(projects.map((p) => p.id));
  const scoped = allExpenses.filter((e) => projectIds.has(e.projectId));
  const approvedList = scoped.filter(isApproved);
  const pendingList = scoped.filter(isPending);
  const rejectedList = scoped.filter(isRejected);
  const pendingNewList = pendingList.filter((e) => e.amount > 0);
  const pendingReversalList = pendingList.filter((e) => e.amount < 0);
  const pendingReversalTotal = sumAmount(pendingReversalList);

  const allocatedBudgetTotal = projects.reduce((s, p) => s + p.allocatedBudget, 0);
  const confirmedScope =
    projectId === "All"
      ? orgConfirmed
      : projects.reduce((s, p) => s + p.confirmedFunding, 0);
  const approvedTotal = sumAmount(approvedList);
  const pendingTotal = sumNew(pendingList);
  const remainingFunding = confirmedScope - approvedTotal;
  const remainingBudget = allocatedBudgetTotal - approvedTotal;

  const projectRows: BudgetRow[] = projects.map((p) => {
    const list = scoped.filter((e) => e.projectId === p.id);
    return {
      id: p.id,
      label: `${p.code} · ${p.name}`,
      budget: p.allocatedBudget,
      approved: sumAmount(list.filter(isApproved)),
      pending: sumNew(list.filter(isPending)),
      confirmed: p.confirmedFunding,
    };
  });

  const byDate = new Map<string, number>();
  for (const e of approvedList) byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amount);
  const trendPoints = Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .reduce<{ date: string; value: number }[]>((acc, [date, amount]) => {
      const prev = acc.length > 0 ? acc[acc.length - 1].value : 0;
      return [...acc, { date, value: prev + amount }];
    }, []);

  const categoryNames = Array.from(new Set(approvedList.map((e) => e.category)));
  const categoryRows = categoryNames.map((c) => ({
    label: c,
    amount: sumAmount(approvedList.filter((e) => e.category === c)),
  }));

  const tableRows: TableRow[] = projects.flatMap((p) => {
    const rows: TableRow[] = p.activities.map((a) => {
      const list = scoped.filter((e) => e.activityId === a.id);
      return {
        key: a.id,
        code: a.code,
        title: a.title,
        projectName: p.name,
        planned: a.allocatedBudget,
        approved: sumAmount(list.filter(isApproved)),
        pending: sumNew(list.filter(isPending)),
        isShared: false,
      };
    });
    const sharedList = scoped.filter((e) => e.projectId === p.id && e.activityId === null);
    const sharedBudget = p.allocatedBudget - p.activities.reduce((s, a) => s + a.allocatedBudget, 0);
    if (sharedBudget !== 0 || sharedList.length > 0) {
      rows.push({
        key: `shared-${p.id}`,
        code: "SHARED",
        title: "Shared costs & unallocated activity budget",
        projectName: p.name,
        planned: sharedBudget,
        approved: sumAmount(sharedList.filter(isApproved)),
        pending: sumNew(sharedList.filter(isPending)),
        isShared: true,
      });
    }
    return rows;
  });

  const plannedTotal = tableRows.reduce((s, r) => s + r.planned, 0);
  const tableApproved = tableRows.reduce((s, r) => s + r.approved, 0);
  const tablePending = tableRows.reduce((s, r) => s + r.pending, 0);
  const activityBudgetTotal = projects
    .flatMap((p) => p.activities)
    .reduce((s, a) => s + a.allocatedBudget, 0);
  const sharedBudgetTotal = allocatedBudgetTotal - activityBudgetTotal;

  return (
    <>
      <header className="border-b border-slate-200/80 bg-white px-6 py-5 sm:px-8">
        <h1 className="text-xl font-bold text-slate-900">Budget vs Expenses</h1>
        <p className="text-sm text-slate-500">
          Compare allocated project and activity budgets against approved spending. Only PM-approved expenses count as actual spending.
        </p>
      </header>

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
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
            {allProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Allocated Budget
              </span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">
                {formatNPR(allocatedBudgetTotal)}
              </span>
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
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Confirmed Funding
              </span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">
                {formatNPR(confirmedScope)}
              </span>
              <span className="text-xs text-slate-400">
                Unallocated: {formatNPR(Math.max(0, confirmedScope - allocatedBudgetTotal))}
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 border border-violet-100">
              <Landmark className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Approved Expenses
              </span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">
                {formatNPR(approvedTotal)}
              </span>
              <span className="text-xs text-emerald-600 font-medium">
                {pct(approvedTotal, allocatedBudgetTotal)}% of allocated budget
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <TrendingUp className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex min-w-0 flex-col gap-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Remaining
              </span>
              <div>
                <span className="text-[11px] font-semibold text-slate-600">Remaining allocated budget</span>
                <p
                  className={`text-lg font-bold tracking-tight ${
                    remainingBudget < 0 ? "text-rose-600" : "text-slate-900"
                  }`}
                >
                  {formatNPR(remainingBudget)}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-600">Confirmed funding minus spending</span>
                <p
                  className={`text-lg font-bold tracking-tight ${
                    remainingFunding < 0 ? "text-rose-600" : "text-slate-900"
                  }`}
                >
                  {formatNPR(remainingFunding)}
                </p>
              </div>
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
                waiting for Project Manager approval. Excluded from approved spending.
              </p>
            )}
            {pendingReversalList.length > 0 && (
              <p className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" />
                {pendingReversalList.length} reversal ({formatNPR(pendingReversalTotal)}) awaiting PM approval.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Allocated Budget vs Spending by Project</h2>
            <p className="mb-5 text-xs text-slate-500">Approved spending compared against each project&apos;s allocated budget.</p>
            <BudgetBars rows={projectRows} />
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Spending Over Time</h2>
            <p className="mb-5 text-xs text-slate-500">Cumulative approved expenses against allocated budget.</p>
            <SpendingTrend points={trendPoints} budget={allocatedBudgetTotal} />
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Approved Spending by Category</h2>
            <p className="mb-5 text-xs text-slate-500">Breakdown of approved expenditures.</p>
            <CategoryBreakdown rows={categoryRows} />
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Needs Attention</h2>
            <p className="mb-4 text-xs text-slate-500">Pending and rejected vouchers not counted in official spending.</p>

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
                        {e.recordedBy}, {formatDate(e.date)}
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
            <h2 className="text-base font-bold text-slate-900">Allocated Budget vs Approved Spending by Activity</h2>
            <p className="text-xs text-slate-500">Each activity shows its manager-allocated budget compared against approved and pending expenses.</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Activity & Project</th>
                  <th className="px-6 py-3.5 text-right">Allocated Budget</th>
                  <th className="px-6 py-3.5 text-right">Approved</th>
                  <th className="px-6 py-3.5 text-right">Pending</th>
                  <th className="px-6 py-3.5 text-right">Remaining</th>
                  <th className="px-6 py-3.5">Used</th>
                  <th className="px-6 py-3.5">Status</th>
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
                      ? { text: "Activity allocations exceed project budget", cls: "text-rose-600" }
                      : over
                        ? { text: "Budget overrun", cls: "text-rose-600" }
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
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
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
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">Allocation Breakdown</h3>
            <dl className="grid max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-1">
              <dt>Allocated Project Budgets</dt>
              <dd className="text-right font-semibold text-slate-900">{formatNPR(allocatedBudgetTotal)}</dd>
              <dt>Less: Activity Budgets</dt>
              <dd className="text-right">{formatNPR(activityBudgetTotal)}</dd>
              <dt className="font-semibold text-slate-800">Unallocated / Shared Activity Pool</dt>
              <dd className={`text-right font-semibold ${sharedBudgetTotal < 0 ? "text-rose-600" : "text-slate-900"}`}>
                {formatNPR(sharedBudgetTotal)}
              </dd>
            </dl>
          </div>
        </div>
      </main>
    </>
  );
}
