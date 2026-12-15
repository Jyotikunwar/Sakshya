"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import StatCard from "@/components/StatCard";
import { npr } from "@/lib/format";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Eye,
  FileWarning,
  Layers,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Wallet,
} from "lucide-react";
import {
  getFinanceDashboardData,
  type FinanceDashboardData,
  type FinanceDashboardExpense,
  type FinanceDashboardExpenseStatus,
  type FinanceDashboardNotification,
} from "@/app/actions/finance/dashboard";

const statusStyle: Record<FinanceDashboardExpenseStatus, string> = {
  Pending: "border-amber-200/80 bg-amber-50 text-amber-700",
  Approved: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  Rejected: "border-rose-200/80 bg-rose-50 text-rose-700",
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-600",
};

const statusBarColor: Record<FinanceDashboardExpenseStatus, string> = {
  Approved: "bg-emerald-500",
  Pending: "bg-amber-500",
  Rejected: "bg-rose-500",
  Withdrawn: "bg-slate-400",
};

const notificationToneStyle: Record<
  FinanceDashboardNotification["tone"],
  string
> = {
  emerald: "border-emerald-200/80 bg-emerald-50/60 text-emerald-900",
  rose: "border-rose-200/80 bg-rose-50/70 text-rose-900",
  amber: "border-amber-200/80 bg-amber-50/70 text-amber-900",
  violet: "border-violet-200/80 bg-violet-50/70 text-violet-900",
  blue: "border-blue-200/80 bg-blue-50/60 text-blue-900",
};

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function StatusPill({ status }: { status: FinanceDashboardExpenseStatus }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusStyle[status]}`}
    >
      {status}
    </span>
  );
}

function Panel({
  title,
  subtitle,
  linkHref,
  linkLabel,
  children,
}: {
  title: string;
  subtitle?: string;
  linkHref?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>
        {linkHref && linkLabel && (
          <Link
            href={linkHref}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
          >
            {linkLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FO";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function renderExpenseAction(e: FinanceDashboardExpense, myId: string) {
  const isMine = e.createdById === myId;
  if (e.status === "Pending" && isMine) {
    return (
      <Link
        href="/finance/expenses?status=Pending"
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        <Pencil className="h-3 w-3" />
        Edit / View
      </Link>
    );
  }
  if (e.status === "Rejected" && !e.resubmittedAs) {
    return (
      <Link
        href="/finance/expenses?status=Rejected"
        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-rose-700"
      >
        <RotateCcw className="h-3 w-3" />
        Fix &amp; Resubmit
      </Link>
    );
  }
  return (
    <Link
      href={`/finance/expenses?status=${e.status}`}
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
    >
      <Eye className="h-3 w-3" />
      View
    </Link>
  );
}

// ---------------------------------------------------------------
// Page
// ---------------------------------------------------------------
export default function FinanceDashboardPage() {
  const [data, setData] = useState<FinanceDashboardData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getFinanceDashboardData()
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          setLoadError(res.error);
          return;
        }
        setData(res.data);
        setLoadError(null);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load the dashboard. Please try again.");
      });
    return () => {
      active = false;
    };
  }, []);

  if (loadError) {
    return (
      <>
        <header className="border-b border-slate-200/80 bg-white px-6 py-4 shadow-xs sm:px-8">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Finance Dashboard
          </h2>
          <p className="text-xs text-slate-500">
            Manage expenses, financial records and supporting documents.
          </p>
        </header>
        <main className="p-6 sm:p-8">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs font-semibold text-rose-700">
            {loadError}
          </div>
        </main>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <header className="border-b border-slate-200/80 bg-white px-6 py-4 shadow-xs sm:px-8">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Finance Dashboard
          </h2>
          <p className="text-xs text-slate-500">
            Manage expenses, financial records and supporting documents.
          </p>
        </header>
        <main className="p-6 text-sm text-slate-500 sm:p-8">
          Loading dashboard...
        </main>
      </>
    );
  }

  const {
    currentUser,
    summary,
    projects,
    statusDistribution,
    recentExpenses,
    rejectedExpenses,
    notifications,
  } = data;

  const overspentProjects = projects.filter(
    (p) => p.approvedSpending > p.confirmedFunding
  );

  return (
    <>
      {/* Top bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-6 py-4 shadow-xs sm:px-8">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Finance Dashboard
          </h2>
          <p className="text-xs text-slate-500">
            Welcome back, <span className="font-semibold text-slate-700">{currentUser.name}</span> — Manage expenses, financial records and supporting documents.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-4">
          <Link
            href="/finance/expenses?action=new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Record New Expense
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-slate-900 to-blue-700 text-xs font-bold text-white">
              {getInitials(currentUser.name)}
            </span>
            <div className="hidden leading-tight sm:block">
              <p className="text-xs font-bold text-slate-900">{currentUser.name}</p>
              <p className="text-[11px] text-slate-500">{currentUser.roleLabel}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Urgent Alerts */}
        {overspentProjects.length > 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">
                Approved spending exceeds confirmed funding
              </p>
              <ul className="mt-1 list-inside list-disc text-xs opacity-90">
                {overspentProjects.map((p) => (
                  <li key={p.id}>
                    {p.name}: approved spending {npr(p.approvedSpending)}, confirmed funding{" "}
                    {npr(p.confirmedFunding)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {summary.rejectedCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="text-sm font-bold">
                  {summary.rejectedCount} rejected{" "}
                  {summary.rejectedCount === 1 ? "expense needs" : "expenses need"}{" "}
                  correction
                </p>
                <p className="text-xs opacity-90">
                  Review the Project Manager&apos;s feedback, update the details or bill, and resubmit for approval.
                </p>
              </div>
            </div>
            <Link
              href="/finance/expenses?status=Rejected"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700"
            >
              Fix &amp; Resubmit
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* A. Financial Summary Cards */}
        <section className="space-y-3">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Expenses"
              value={npr(summary.totalSubmittedAmount)}
              note={`All submitted records (${summary.totalSubmittedCount} entries)`}
              icon={<Receipt className="h-5 w-5" />}
              tone="blue"
            />
            <StatCard
              label="Approved Expenses"
              value={npr(summary.approvedAmount)}
              note={`${summary.approvedCount} PM approved`}
              icon={<CheckCircle2 className="h-5 w-5" />}
              tone="emerald"
            />
            <StatCard
              label="Pending Approval"
              value={npr(summary.pendingAmount)}
              note={`${summary.pendingCount} waiting for PM review`}
              icon={<Clock className="h-5 w-5" />}
              tone="amber"
              highlight={summary.pendingCount > 0}
            />
            <StatCard
              label="Rejected Expenses"
              value={npr(summary.rejectedAmount)}
              note={`${summary.rejectedCount} needs correction`}
              icon={<AlertCircle className="h-5 w-5" />}
              tone="rose"
              danger={summary.rejectedCount > 0}
            />
          </div>

          {/* Secondary Status Indicators */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <Link
              href="/finance/expenses?status=Withdrawn"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              Withdrawn: <strong className="text-slate-900">{summary.withdrawnCount}</strong>
            </Link>
            <Link
              href="/finance/expenses?filter=corrections"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50/60 px-3 py-1.5 font-semibold text-violet-700 transition hover:bg-violet-100/70"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Correction Requested:{" "}
              <strong>{summary.correctionRequestedCount}</strong>
            </Link>
            {summary.rejectedSharedCostCount > 0 && (
              <Link
                href="/finance/shared-costs"
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                <Layers className="h-3.5 w-3.5" />
                Rejected Shared Costs:{" "}
                <strong>{summary.rejectedSharedCostCount}</strong>
              </Link>
            )}
            {summary.missingBillCount > 0 && (
              <Link
                href="/finance/expenses"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                <FileWarning className="h-3.5 w-3.5" />
                Missing Bills: <strong>{summary.missingBillCount}</strong>
              </Link>
            )}
          </div>
        </section>

        {/* B. Quick Actions */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Quick Actions</h3>
              <p className="text-xs text-slate-400">
                Jump directly to expense recording, shared costs, and correction tasks
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Link
              href="/finance/expenses?action=new"
              className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-left transition hover:bg-blue-100/70"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Plus className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">
                  Record New Expense
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  Submit voucher &amp; bill
                </p>
              </div>
            </Link>

            <Link
              href="/finance/expenses"
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:bg-slate-100"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
                <Receipt className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">
                  View All Expenses
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  Browse &amp; filter records
                </p>
              </div>
            </Link>

            <Link
              href="/finance/shared-costs"
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:bg-slate-100"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Layers className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">
                  Record Shared Cost
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  Allocate across projects
                </p>
              </div>
            </Link>

            <Link
              href="/finance/expenses?status=Rejected"
              className="flex items-center gap-3 rounded-xl border border-rose-200/80 bg-rose-50/50 p-3 text-left transition hover:bg-rose-100/60"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white">
                <AlertCircle className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-900">
                  View Rejected
                </p>
                <p className="truncate text-[11px] text-rose-700">
                  {summary.rejectedCount} needing fix
                </p>
              </div>
            </Link>

            <Link
              href="/finance/expenses?filter=corrections"
              className="flex items-center gap-3 rounded-xl border border-violet-200/80 bg-violet-50/50 p-3 text-left transition hover:bg-violet-100/60"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white">
                <RotateCcw className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-900">
                  Correction Requests
                </p>
                <p className="truncate text-[11px] text-violet-700">
                  {summary.correctionRequestedCount} reversal entries
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* Main 2-Column Content */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Left 2 Columns */}
          <div className="flex min-w-0 flex-col gap-6 xl:col-span-2">
            {/* C. Project-wise Expense Overview */}
            <Panel
              title="Project-wise Expense Overview"
              subtitle="Approved spending, pending vouchers, and remaining confirmed funding across authorized NGO projects"
              linkHref="/finance/budget-vs-expense"
              linkLabel="Budget vs Expense"
            >
              {projects.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No authorized projects found for your organization.
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200/80 text-xs font-semibold uppercase tracking-wider text-slate-400">
                          <th className="pb-2.5 pr-4">Project</th>
                          <th className="pb-2.5 pr-4 text-right">Approved</th>
                          <th className="pb-2.5 pr-4 text-right">Pending</th>
                          <th className="pb-2.5 pr-4 text-right">Remaining Funding</th>
                          <th className="pb-2.5 pr-4 text-right">Budget Remaining</th>
                          <th className="pb-2.5 text-right">Cost / Unit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {projects.map((p) => {
                          const overFunding = p.remainingFunding < 0;
                          const overBudget = p.remainingBudget < 0;
                          return (
                            <tr key={p.id} className="align-middle">
                              <td className="max-w-[240px] py-3 pr-4">
                                <p className="text-[11px] font-bold text-slate-400">
                                  {p.code}
                                </p>
                                <p className="truncate text-xs font-semibold text-slate-900">
                                  {p.name}
                                </p>
                              </td>
                              <td className="whitespace-nowrap py-3 pr-4 text-right text-xs font-bold text-emerald-700 tabular-nums">
                                {npr(p.approvedSpending)}
                              </td>
                              <td className="whitespace-nowrap py-3 pr-4 text-right text-xs font-semibold text-amber-700 tabular-nums">
                                {npr(p.pendingSpending)}
                              </td>
                              <td
                                className={`whitespace-nowrap py-3 pr-4 text-right text-xs font-bold tabular-nums ${
                                  overFunding ? "text-rose-600" : "text-slate-900"
                                }`}
                              >
                                {npr(p.remainingFunding)}
                              </td>
                              <td
                                className={`whitespace-nowrap py-3 pr-4 text-right text-xs font-semibold tabular-nums ${
                                  overBudget ? "text-rose-600" : "text-slate-600"
                                }`}
                              >
                                {npr(p.remainingBudget)}
                              </td>
                              <td className="whitespace-nowrap py-3 text-right text-[11px] tabular-nums">
                                <p className="font-bold text-slate-900">
                                  {p.actualCostPerUnit != null
                                    ? `${npr(p.actualCostPerUnit)}${p.unitLabel ? ` / ${p.unitLabel}` : ""}`
                                    : "N/A"}
                                </p>
                                {p.budgetedCostPerUnit != null && (
                                  <p className="text-[10px] text-slate-400">
                                    Budg: {npr(p.budgetedCostPerUnit)}
                                  </p>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Wallet className="h-3.5 w-3.5 shrink-0" />
                    Remaining Funding = Confirmed Funding minus Approved Spending. Budget Remaining = Project Allocated Budget minus Approved Spending.
                  </p>
                </>
              )}
            </Panel>

            {/* E. Recent Expense Records */}
            <Panel
              title="Recent Expense Records"
              subtitle="Latest expense submissions and their PM approval status"
              linkHref="/finance/expenses"
              linkLabel="View All Expenses"
            >
              {recentExpenses.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No expenses recorded yet. Click &quot;Record New Expense&quot; to submit the first voucher.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200/80 text-xs font-semibold uppercase tracking-wider text-slate-400">
                        <th className="pb-2.5 pr-3">Expense ID</th>
                        <th className="pb-2.5 pr-3">Project</th>
                        <th className="pb-2.5 pr-3">Activity / Shared Cost</th>
                        <th className="pb-2.5 pr-3">Category</th>
                        <th className="pb-2.5 pr-3 text-right">Amount</th>
                        <th className="pb-2.5 pr-3">Date</th>
                        <th className="pb-2.5 pr-3">Status</th>
                        <th className="pb-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentExpenses.map((e) => (
                        <tr key={e.id} className="align-top">
                          <td className="max-w-[180px] py-3 pr-3">
                            <p className="font-mono text-[11px] font-bold text-slate-500">
                              {e.code}
                            </p>
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {e.title}
                            </p>
                            {e.reversalOf && (
                              <span className="text-[10px] font-semibold text-violet-700">
                                Reversal of {e.reversalOf}
                              </span>
                            )}
                          </td>
                          <td className="max-w-[140px] py-3 pr-3 text-xs text-slate-700">
                            <span className="line-clamp-2">{e.projectName}</span>
                          </td>
                          <td className="max-w-[160px] py-3 pr-3 text-xs text-slate-600">
                            <span className="line-clamp-2">{e.linkLabel}</span>
                          </td>
                          <td className="whitespace-nowrap py-3 pr-3 text-xs text-slate-600">
                            {e.category}
                          </td>
                          <td className="whitespace-nowrap py-3 pr-3 text-right text-xs font-bold text-slate-900 tabular-nums">
                            {e.amount < 0 ? `- ${npr(-e.amount)}` : npr(e.amount)}
                          </td>
                          <td className="whitespace-nowrap py-3 pr-3 text-xs text-slate-500">
                            {fmtDate(e.date)}
                          </td>
                          <td className="py-3 pr-3">
                            <StatusPill status={e.status} />
                          </td>
                          <td className="whitespace-nowrap py-3 text-right">
                            {renderExpenseAction(e, currentUser.id)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>

          {/* Right Column */}
          <div className="flex min-w-0 flex-col gap-6">
            {/* D. Expense Status Overview */}
            <Panel
              title="Expense Submission Status"
              subtitle="Distribution by expense count across approval stages"
            >
              {statusDistribution.every((s) => s.count === 0) ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  No expense submissions recorded yet.
                </p>
              ) : (
                <ul className="space-y-3.5">
                  {statusDistribution.map((slice) => (
                    <li key={slice.status} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <StatusPill status={slice.status} />
                          <span className="font-medium text-slate-600">
                            {slice.count} {slice.count === 1 ? "entry" : "entries"}
                          </span>
                        </div>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {slice.percentage}%
                        </span>
                      </div>
                      <div
                        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                        role="progressbar"
                        aria-valuenow={Math.min(slice.percentage, 100)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${slice.status} expense share`}
                      >
                        <div
                          className={`h-full rounded-full transition-all ${statusBarColor[slice.status]}`}
                          style={{ width: `${Math.min(slice.percentage, 100)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Total amount: {npr(slice.amount)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            {/* Rejected Expenses needing fix */}
            {rejectedExpenses.length > 0 && (
              <Panel
                title="Rejected Expenses to Fix"
                subtitle="Correct the PM feedback and resubmit"
                linkHref="/finance/expenses?status=Rejected"
                linkLabel="Fix All"
              >
                <ul className="space-y-3">
                  {rejectedExpenses.slice(0, 3).map((e) => (
                    <li
                      key={e.id}
                      className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-bold text-slate-500">
                            {e.code}
                          </p>
                          <p className="truncate font-bold text-slate-900">
                            {e.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {e.projectName} · {npr(e.amount)}
                          </p>
                        </div>
                        <Link
                          href="/finance/expenses?status=Rejected"
                          className="shrink-0 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          Fix &amp; Resubmit
                        </Link>
                      </div>
                      <p className="mt-2 rounded-lg border border-rose-200/80 bg-white p-2 text-[11px] text-rose-900">
                        <strong className="font-semibold">
                          {e.reviewedBy ?? "Project Manager"}:
                        </strong>{" "}
                        {e.rejectionReason ?? "Correction requested."}
                      </p>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            {/* F. Notifications & Reminders */}
            <Panel
              title="Notifications & Reminders"
              subtitle="Approvals, rejections, correction alerts, and missing documents"
            >
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <Bell className="h-6 w-6 text-slate-300" />
                  <p className="mt-2 text-xs text-slate-500">
                    No new notifications or reminders.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {notifications.map((n) => (
                    <li key={n.id}>
                      <Link
                        href={n.href}
                        className={`block rounded-xl border p-3 transition hover:shadow-xs ${notificationToneStyle[n.tone]}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold">{n.title}</p>
                          <span className="shrink-0 text-[10px] font-medium opacity-75">
                            {fmtDate(n.date)}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] opacity-90">
                          {n.message}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>

        {/* Role boundary note */}
        <div className="flex items-start gap-2 text-xs text-slate-400">
          <Receipt className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            Finance Officers record expenses, upload bills, edit or withdraw pending vouchers, and resubmit rejected entries. Only the Project Manager can approve or reject expenses or adjust project budgets; approved vouchers and their bills are locked.
          </p>
        </div>
      </main>
    </>
  );
}
