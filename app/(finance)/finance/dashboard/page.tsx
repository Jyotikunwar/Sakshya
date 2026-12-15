"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Clock,
  Plus,
  Receipt,
  Wallet,
  CheckCircle2,
} from "lucide-react";
import {
  getFinanceDashboardData,
  type FinanceDashboardData,
  type FinanceDashboardExpenseStatus,
} from "@/app/actions/finance/dashboard";

const statusStyle: Record<FinanceDashboardExpenseStatus, string> = {
  Pending: "border-amber-200/80 bg-amber-50 text-amber-700",
  Approved: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  Rejected: "border-rose-200/80 bg-rose-50 text-rose-700",
};

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
// NPR in lakh/crore format, for example NPR 3,20,000
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;
const pct1 = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

// Dates are shown in AD for now. Bikram Sambat (BS) will be added with a date library.
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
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

function SummaryCard({
  label,
  value,
  note,
  icon,
  tone,
  tint,
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
  tint?: "amber" | "rose";
}) {
  const border =
    tint === "rose"
      ? "border-rose-300 bg-rose-50/60"
      : tint === "amber"
      ? "border-amber-300 bg-amber-50/60"
      : "border-slate-200/80 bg-white";
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-2xl border p-5 shadow-xs transition hover:shadow-md ${border}`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="mt-1 truncate text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        <p className="mt-0.5 text-xs text-slate-500">{note}</p>
      </div>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        {icon}
      </span>
    </div>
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

  const projects = useMemo(() => data?.projects ?? [], [data]);
  const expenses = useMemo(() => data?.expenses ?? [], [data]);

  if (loadError) {
    return (
      <>
        <header className="border-b border-slate-200/80 bg-white px-6 py-4 shadow-xs sm:px-8">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Dashboard</h2>
          <p className="text-xs text-slate-500">
            Your expenses, approvals and the money position of your projects.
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
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Dashboard</h2>
          <p className="text-xs text-slate-500">
            Your expenses, approvals and the money position of your projects.
          </p>
        </header>
        <main className="p-6 sm:p-8 text-sm text-slate-500">
          Loading dashboard...
        </main>
      </>
    );
  }

  const officerName = data.currentUser.name;
  const officerRole = data.currentUser.roleLabel;
  const myId = data.currentUser.id;

  // Only approved expenses count as spending. Only confirmed funding counts as funding.
  const approvedFor = (projectId: string) =>
    expenses
      .filter((e) => e.projectId === projectId && e.status === "Approved")
      .reduce((sum, e) => sum + e.amount, 0);

  const confirmedTotal = projects.reduce((s, p) => s + p.confirmedFunding, 0);
  const approvedTotal = expenses
    .filter((e) => e.status === "Approved")
    .reduce((s, e) => s + e.amount, 0);
  const leftOfConfirmed = confirmedTotal - approvedTotal;

  // Only this user's own entries can be edited, withdrawn or resubmitted.
  const pending = expenses.filter(
    (e) => e.status === "Pending" && e.createdById === myId
  );
  const rejected = expenses.filter(
    (e) => e.status === "Rejected" && e.createdById === myId
  );
  const pendingAmount = pending.reduce((s, e) => s + e.amount, 0);
  const rejectedAmount = rejected.reduce((s, e) => s + e.amount, 0);

  const recent = [...expenses]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const overspent = projects.filter((p) => approvedFor(p.id) > p.confirmedFunding);

  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.name ?? "Unknown project";

  return (
    <>
      {/* Top bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-6 py-4 shadow-xs sm:px-8">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Dashboard</h2>
          <p className="text-xs text-slate-500">
            Your expenses, approvals and the money position of your projects.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-4">
          <Link
            href="/finance/expenses"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Record New Expense
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-slate-900 to-blue-700 text-xs font-bold text-white">
              {getInitials(officerName)}
            </span>
            <div className="hidden leading-tight sm:block">
              <p className="text-xs font-bold text-slate-900">{officerName}</p>
              <p className="text-[11px] text-slate-500">{officerRole}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Warning: spending above confirmed funding */}
        {overspent.length > 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Spending is higher than confirmed funding</p>
              <ul className="mt-1 list-inside list-disc text-xs opacity-90">
                {overspent.map((p) => (
                  <li key={p.id}>
                    {p.name}: approved spending {npr(approvedFor(p.id))}, confirmed funding {npr(p.confirmedFunding)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Rejected expenses banner */}
        {rejected.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="text-sm font-bold">
                  {rejected.length} rejected {rejected.length === 1 ? "expense needs" : "expenses need"} your attention
                </p>
                <p className="text-xs opacity-90">
                  The Project Manager gave a reason for each. Correct them and submit again.
                </p>
              </div>
            </div>
            <Link
              href="/finance/expenses"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700"
            >
              Fix now
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Waiting for approval"
            value={String(pending.length)}
            note={`${npr(pendingAmount)} with the Project Manager`}
            icon={<Clock className="h-5 w-5" />}
            tone="bg-amber-100 text-amber-700"
            tint={pending.length > 0 ? "amber" : undefined}
          />
          <SummaryCard
            label="Rejected, need your fix"
            value={String(rejected.length)}
            note={`${npr(rejectedAmount)} to correct and resubmit`}
            icon={<AlertCircle className="h-5 w-5" />}
            tone="bg-rose-100 text-rose-700"
            tint={rejected.length > 0 ? "rose" : undefined}
          />
          <SummaryCard
            label="Approved expenses"
            value={npr(approvedTotal)}
            note={`${pct1(approvedTotal, confirmedTotal)}% of confirmed funding`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            label="Left of confirmed funding"
            value={npr(leftOfConfirmed)}
            note={`Confirmed funding ${npr(confirmedTotal)}`}
            icon={<Wallet className="h-5 w-5" />}
            tone={leftOfConfirmed < 0 ? "bg-rose-100 text-rose-700" : "bg-teal-100 text-teal-700"}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Left column */}
          <div className="flex min-w-0 flex-col gap-6 xl:col-span-2">
            <Panel
              title="Rejected expenses"
              subtitle="Read the Project Manager's reason, correct the expense and submit it again"
              linkHref="/finance/expenses"
              linkLabel="Go to Expenses"
            >
              {rejected.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Nothing is rejected. All your expenses are pending or approved.
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {rejected.map((e) => (
                    <li
                      key={e.id}
                      className="rounded-xl border border-rose-200 bg-rose-50/60 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-slate-500">{e.code}</p>
                          <p className="text-sm font-bold text-slate-900">{e.title}</p>
                          <p className="text-[11px] text-slate-500">
                            {projectName(e.projectId)} · {npr(e.amount)}
                          </p>
                        </div>
                        <Link
                          href="/finance/expenses"
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                        >
                          Fix & resubmit
                        </Link>
                      </div>
                      <div className="mt-3 rounded-lg border border-rose-200 bg-white p-3 text-xs text-rose-900">
                        <p className="font-bold">
                          Reason from {e.reviewedBy ?? "Project Manager"}
                          {e.reviewedOn ? ` (${fmtDate(e.reviewedOn)})` : ""}
                        </p>
                        <p className="mt-0.5">{e.rejectionReason ?? "No reason recorded."}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Recent expenses"
              subtitle="The latest entries from your team"
              linkHref="/finance/expenses"
              linkLabel="View All"
            >
              {recent.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No expenses recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200/80 text-xs font-semibold uppercase tracking-wider text-slate-400">
                        <th className="pb-2.5 pr-4">Expense</th>
                        <th className="pb-2.5 pr-4">Project</th>
                        <th className="pb-2.5 pr-4">Amount</th>
                        <th className="pb-2.5 pr-4">Date</th>
                        <th className="pb-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recent.map((e) => (
                        <tr key={e.id} className="align-top">
                          <td className="max-w-[240px] py-3 pr-4">
                            <p className="text-[11px] font-bold text-slate-500">{e.code}</p>
                            <p className="text-xs font-semibold leading-snug text-slate-900">{e.title}</p>
                          </td>
                          <td className="max-w-[160px] py-3 pr-4 text-xs text-slate-700">
                            {projectName(e.projectId)}
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4 text-xs font-bold text-slate-900">
                            {npr(e.amount)}
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4 text-xs text-slate-500">
                            {fmtDate(e.date)}
                          </td>
                          <td className="py-3">
                            <StatusPill status={e.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>

          {/* Right column */}
          <div className="flex min-w-0 flex-col gap-6">
            <Panel
              title="Waiting for approval"
              subtitle="Only the Project Manager can approve these"
            >
              {pending.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  Nothing is waiting for approval.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-slate-100">
                  {pending.map((e) => (
                    <li
                      key={e.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">{e.title}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {e.code} · {projectName(e.projectId)}
                        </p>
                        <p className="text-[11px] text-slate-400">Entered {fmtDate(e.date)}</p>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-slate-900">
                        {npr(e.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Money by project"
              subtitle="Approved spending against confirmed funding"
              linkHref="/finance/budget-vs-expense"
              linkLabel="Details"
            >
              {projects.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  No projects are assigned to you yet.
                </p>
              ) : (
                <ul className="flex flex-col gap-4">
                  {projects.map((p) => {
                    const spent = approvedFor(p.id);
                    const used = pct1(spent, p.confirmedFunding);
                    const over = spent > p.confirmedFunding;
                    return (
                      <li key={p.id}>
                        <div className="mb-1 flex items-start justify-between gap-2 text-xs">
                          <span className="min-w-0 truncate font-semibold text-slate-800">
                            {p.name}
                          </span>
                          <span className={`shrink-0 font-bold ${over ? "text-rose-600" : "text-slate-900"}`}>
                            {used}%
                          </span>
                        </div>
                        <div
                          className="h-2.5 w-full rounded-full bg-slate-100"
                          role="progressbar"
                          aria-valuenow={Math.min(used, 100)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${p.name} approved spending against confirmed funding`}
                        >
                          <div
                            className={`h-2.5 rounded-full bg-gradient-to-r ${
                              over ? "from-rose-600 to-rose-400" : "from-blue-700 to-blue-400"
                            }`}
                            style={{ width: `${Math.min(used, 100)}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {npr(spent)} of {npr(p.confirmedFunding)} confirmed
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs text-slate-400">
          <Receipt className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            You record expenses, but you cannot approve or reject them. Only expenses approved by the Project Manager count as spending, and only funding confirmed by the funder counts as funding. Dates are shown in AD for now.
          </p>
        </div>
      </main>
    </>
  );
}
