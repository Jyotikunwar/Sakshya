"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Coins,
  Folder,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import { markManagerNotificationsReadAction } from "@/app/actions/manager/dashboard";
import { npr, nprCompact, pct } from "@/lib/format";
import type { DashboardData, DashboardNotice, FundingStatusLabel } from "@/lib/types/dashboard";

const fundingStyle: Record<FundingStatusLabel, string> = {
  Confirmed: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  Pending: "border-amber-200/80 bg-amber-50 text-amber-700",
  Disputed: "border-rose-200/80 bg-rose-50 text-rose-700",
  Withdrawn: "border-slate-200/80 bg-slate-100 text-slate-600",
};

function SummaryCard({
  label,
  value,
  note,
  icon,
  tone,
  highlight = false,
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-2xl border p-5 shadow-xs transition hover:shadow-md ${
        highlight ? "border-amber-300 bg-amber-50/60" : "border-slate-200/80 bg-white"
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <p className="mt-1 truncate text-2xl font-bold tracking-tight text-slate-900">
          {value}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">{note}</p>
      </div>
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}
      >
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

export default function ManagerDashboardClient({ data }: { data: DashboardData }) {
  const [query, setQuery] = useState("");
  const [notices, setNotices] = useState<DashboardNotice[]>(data.notices);

  function handleMarkAllRead() {
    setNotices((prev) => prev.map((n) => ({ ...n, read: true })));
    void markManagerNotificationsReadAction();
  }

  const q = query.trim().toLowerCase();

  const matchedProjects = data.projects.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sector.toLowerCase().includes(q)
  );
  // Show the 3 most recent projects, or every match while searching.
  const shownProjects = q ? matchedProjects : matchedProjects.slice(0, 3);

  const shownActivities = data.recentActivities.filter(
    (a) =>
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.detail.toLowerCase().includes(q)
  );

  const { summary, funding, approvals, recentFunding } = data;
  const confirmedShare = pct(funding.confirmed, funding.recorded);
  const overspent = summary.totalExpenses > funding.confirmed;

  const approvalsSubtitleParts = [
    `${approvals.expenseCount} ${approvals.expenseCount === 1 ? "expense" : "expenses"}`,
    `${approvals.reportCount} ${approvals.reportCount === 1 ? "activity report" : "activity reports"}`,
  ];
  if (approvals.goalCount > 0) {
    approvalsSubtitleParts.push(
      `${approvals.goalCount} ${approvals.goalCount === 1 ? "goal update" : "goal updates"}`
    );
  }

  return (
    <>
      {/* Unified Manager TopBar */}
      <ManagerTopBar
        title="Dashboard"
        subtitle="Overview of your organization's projects and activities."
        searchPlaceholder="Search projects, activities..."
        onSearch={setQuery}
        managerName={data.manager.name}
        managerRole={data.manager.role}
        managerInitials={data.manager.initials}
        managerAvatarUrl={data.manager.avatarUrl}
        notices={notices}
        onMarkAllRead={handleMarkAllRead}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {overspent && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Expenses are higher than confirmed funding</p>
              <p className="text-xs opacity-90">
                Approved expenses are {npr(summary.totalExpenses)} while only {npr(funding.confirmed)} of funding is confirmed.
              </p>
            </div>
          </div>
        )}

        {/* 6 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <SummaryCard
            label="Total Projects"
            value={String(summary.totalProjects)}
            note={`${summary.ongoingProjects} ongoing, ${summary.completedProjects} completed`}
            icon={<Folder className="h-5 w-5" />}
            tone="bg-blue-100 text-blue-700"
          />
          <SummaryCard
            label="Total Funding"
            value={nprCompact(funding.recorded)}
            note="Funding records"
            icon={<Coins className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            label="Verified Funding"
            value={nprCompact(funding.confirmed)}
            note="Donor-confirmed"
            icon={<Wallet className="h-5 w-5" />}
            tone="bg-teal-100 text-teal-700"
          />
          <SummaryCard
            label="Total Expenses"
            value={nprCompact(summary.totalExpenses)}
            note="Approved expenses"
            icon={<Receipt className="h-5 w-5" />}
            tone="bg-indigo-100 text-indigo-700"
          />
          <SummaryCard
            label="Target Achievement"
            value={`${summary.targetAchievement}%`}
            note="Approved vs target"
            icon={<TrendingUp className="h-5 w-5" />}
            tone="bg-sky-100 text-sky-700"
          />
          <SummaryCard
            label="Pending Approvals"
            value={String(summary.pendingApprovals)}
            note="Pending requests"
            icon={<ClipboardCheck className="h-5 w-5" />}
            tone="bg-amber-100 text-amber-700"
            highlight={summary.pendingApprovals > 0}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Left column */}
          <div className="flex min-w-0 flex-col gap-6 xl:col-span-2">
            <Panel
              title={q ? "Matching projects" : "Recent projects"}
              subtitle="Progress, budget used and cost per result"
              linkHref="/manager/projects"
              linkLabel="View All"
            >
              {shownProjects.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  {q ? "No projects match your search." : "No projects created yet."}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-slate-100">
                  {shownProjects.map((p) => (
                    <li key={p.id} className="flex flex-col gap-2.5 py-4 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-slate-400">{p.sector}</p>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-slate-900">
                          {p.progress}%
                        </span>
                      </div>

                      <div
                        className="h-2.5 w-full rounded-full bg-slate-100"
                        role="progressbar"
                        aria-valuenow={p.progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${p.name} progress`}
                      >
                        <div
                          className="h-2.5 rounded-full bg-gradient-to-r from-blue-700 to-blue-400"
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
                        <span>
                          Progress <strong className="text-slate-900">{p.progress}%</strong>
                        </span>
                        <span>
                          Budget used <strong className="text-slate-900">{p.budgetUsed}%</strong>
                        </span>
                        <span>
                          {p.costPerResult !== null ? (
                            <>
                              <strong className="text-slate-900">
                                {npr(p.costPerResult)}
                              </strong>{" "}
                              per {p.unit}
                            </>
                          ) : (
                            <span className="text-slate-400">No verified {p.unit} yet</span>
                          )}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Recent activities" subtitle="Latest updates from your team">
              {shownActivities.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  {q ? "No activities match your search." : "No recent activities yet."}
                </p>
              ) : (
                <ul className="flex flex-col gap-4">
                  {shownActivities.map((a) => (
                    <li key={a.id} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                        <Activity className="h-4 w-4" />
                      </span>
                      <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                          <p className="truncate text-xs text-slate-500">{a.detail}</p>
                        </div>
                        <span className="shrink-0 text-[11px] text-slate-400">{a.time}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          {/* Right column */}
          <div className="flex min-w-0 flex-col gap-6">
            <Panel
              title="Pending approvals"
              subtitle={approvalsSubtitleParts.join(", ")}
              linkHref="/manager/approvals"
              linkLabel="View All"
            >
              {approvals.items.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Nothing is waiting for approval.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-slate-100">
                  {approvals.items.map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{a.title}</p>
                        <p className="truncate text-xs text-slate-500">
                          {a.type} · {a.detail}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-amber-200/80 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                        Pending
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Funding summary"
              subtitle="Only confirmed funding is counted"
              linkHref="/manager/funding"
              linkLabel="View Funding"
            >
              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Total recorded</dt>
                  <dd className="text-sm font-bold text-slate-900">{npr(funding.recorded)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Confirmed</dt>
                  <dd className="text-sm font-bold text-emerald-700">{npr(funding.confirmed)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Pending confirmation</dt>
                  <dd className="text-sm font-bold text-amber-700">{npr(funding.pending)}</dd>
                </div>
              </dl>

              <div
                className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-amber-200"
                role="img"
                aria-label={`${confirmedShare}% of recorded funding is confirmed`}
              >
                <div
                  className="h-2.5 rounded-full bg-emerald-600"
                  style={{ width: `${confirmedShare}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {confirmedShare}% of recorded funding is confirmed by the funder.
              </p>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="mb-2 text-xs font-bold text-slate-900">Recent funding</p>
                {recentFunding.length === 0 ? (
                  <p className="py-3 text-xs text-slate-500">No funding records yet.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {recentFunding.map((f) => (
                      <li key={f.id} className="flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{f.source}</p>
                          <p className="truncate text-[11px] text-slate-400">{f.kind}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="font-bold text-slate-900">{npr(f.amount)}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${fundingStyle[f.status]}`}
                          >
                            {f.status}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Confirmed means the funder has agreed with the entry. It does not mean Sakshya checked a bank transfer.
        </p>
      </main>
    </>
  );
}
