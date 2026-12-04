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

type FundingStatus = "Confirmed" | "Pending" | "Disputed";

// ---------------------------------------------------------------
// Sample data. Real values will come from the database later.
// ---------------------------------------------------------------
const projects = [
  { id: "p1", name: "Rural Student Digital Literacy", sector: "Education", progress: 88, budget: 1000000, spent: 850000, results: 430, unit: "student" },
  { id: "p2", name: "Women Health Camp", sector: "Health", progress: 40, budget: 600000, spent: 450000, results: 120, unit: "participant" },
  { id: "p3", name: "Youth Skills Training", sector: "Livelihood", progress: 20, budget: 800000, spent: 200000, results: 50, unit: "trainee" },
  { id: "p4", name: "Clean Water for Schools", sector: "WASH", progress: 64, budget: 350000, spent: 210000, results: 14, unit: "school" },
  { id: "p5", name: "Community Reading Corners", sector: "Education", progress: 55, budget: 200000, spent: 140000, results: 7, unit: "corner" },
];

const approvals = [
  { id: "a1", type: "Expense Request", title: "Women Health Camp medical supplies", detail: "Women Health Camp · NPR 30,000" },
  { id: "a2", type: "Expense Request", title: "Training venue & equipment rental", detail: "Digital Literacy · NPR 40,000" },
  { id: "a3", type: "Activity Report", title: "Teacher training session completion", detail: "Digital Literacy · 28 teachers" },
  { id: "a4", type: "Goal Achievement", title: "Digital Literacy target milestone", detail: "Digital Literacy · 50 students reached" },
];

const funding = { recorded: 2400000, confirmed: 1800000, pending: 600000 };
const approvedExpenses = 1200000;
const totalProjects = 12;
const averageProgress = 72;

const recentFunding: {
  id: string;
  source: string;
  kind: string;
  amount: number;
  status: FundingStatus;
}[] = [
  { id: "f1", source: "ABC Foundation", kind: "Donor grant", amount: 500000, status: "Confirmed" },
  { id: "f2", source: "XYZ Foundation", kind: "Donor grant", amount: 200000, status: "Pending" },
  { id: "f3", source: "Sita Foundation", kind: "Donor grant", amount: 500000, status: "Confirmed" },
];

const recentActivities = [
  { id: "r1", title: "Funding record added", time: "10 min ago", detail: "ABC Foundation · NPR 5,00,000" },
  { id: "r2", title: "Expense submitted", time: "1 hour ago", detail: "Women Health Camp · NPR 30,000" },
  { id: "r3", title: "Goal progress updated", time: "3 hours ago", detail: "Digital Literacy · 50 students" },
];

const fundingStyle: Record<FundingStatus, string> = {
  Confirmed: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  Pending: "border-amber-200/80 bg-amber-50 text-amber-700",
  Disputed: "border-rose-200/80 bg-rose-50 text-rose-700",
};

// NPR in lakh/crore format, for example NPR 10,00,000
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

// ---------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------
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

// ---------------------------------------------------------------
// Page
// ---------------------------------------------------------------
export default function ManagerDashboardPage() {
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();

  const matchedProjects = projects.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sector.toLowerCase().includes(q)
  );
  // Show the 3 most recent projects, or every match while searching.
  const shownProjects = q ? matchedProjects : matchedProjects.slice(0, 3);

  const shownActivities = recentActivities.filter(
    (a) =>
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.detail.toLowerCase().includes(q)
  );

  const expenseApprovals = approvals.filter((a) => a.type === "Expense").length;
  const reportApprovals = approvals.filter((a) => a.type === "Activity report").length;
  const pendingTotal = approvals.length;

  const confirmedShare = pct(funding.confirmed, funding.recorded);
  const spendOfConfirmed = pct(approvedExpenses, funding.confirmed);
  const overspent = approvedExpenses > funding.confirmed;

  return (
    <>
      {/* Unified Manager TopBar */}
      <ManagerTopBar
        title="Dashboard"
        subtitle="Overview of your organization's projects and activities."
        searchPlaceholder="Search projects, activities..."
        onSearch={setQuery}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {overspent && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Expenses are higher than confirmed funding</p>
              <p className="text-xs opacity-90">
                Approved expenses are {npr(approvedExpenses)} while only {npr(funding.confirmed)} of funding is confirmed.
              </p>
            </div>
          </div>
        )}

        {/* 6 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <SummaryCard
            label="Total Projects"
            value="12"
            note="8 ongoing, 3 completed"
            icon={<Folder className="h-5 w-5" />}
            tone="bg-blue-100 text-blue-700"
          />
          <SummaryCard
            label="Total Funding"
            value="NPR 24L"
            note="Funding records"
            icon={<Coins className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            label="Verified Funding"
            value="NPR 18L"
            note="Donor-confirmed"
            icon={<Wallet className="h-5 w-5" />}
            tone="bg-teal-100 text-teal-700"
          />
          <SummaryCard
            label="Total Expenses"
            value="NPR 12L"
            note="Approved expenses"
            icon={<Receipt className="h-5 w-5" />}
            tone="bg-indigo-100 text-indigo-700"
          />
          <SummaryCard
            label="Target Achievement"
            value="72%"
            note="Approved vs target"
            icon={<TrendingUp className="h-5 w-5" />}
            tone="bg-sky-100 text-sky-700"
          />
          <SummaryCard
            label="Pending Approvals"
            value="4"
            note="Pending requests"
            icon={<ClipboardCheck className="h-5 w-5" />}
            tone="bg-amber-100 text-amber-700"
            highlight={true}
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
                  No projects match your search.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-slate-100">
                  {shownProjects.map((p) => {
                    const budgetUsed = pct(p.spent, p.budget);
                    return (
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
                            Budget used <strong className="text-slate-900">{budgetUsed}%</strong>
                          </span>
                          <span>
                            <strong className="text-slate-900">
                              {npr(Math.round(p.spent / p.results))}
                            </strong>{" "}
                            per {p.unit}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>

            <Panel title="Recent activities" subtitle="Latest updates from your team">
              {shownActivities.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No activities match your search.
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
              subtitle={`${expenseApprovals} expenses, ${reportApprovals} activity report`}
              linkHref="/manager/approvals"
              linkLabel="View All"
            >
              {approvals.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Nothing is waiting for approval.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-slate-100">
                  {approvals.map((a) => (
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
              </div>
            </Panel>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Confirmed means the funder has agreed with the entry. It does not mean Sakshya checked a bank transfer. Numbers shown here are sample data.
        </p>
      </main>
    </>
  );
}