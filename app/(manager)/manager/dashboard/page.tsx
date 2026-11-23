"use client";

import Link from "next/link";
import {
  FolderKanban,
  Coins,
  CheckCircle2,
  Receipt,
  Target,
  Clock,
  FileText,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

// 1. Summary Cards Data (Strictly 6 Cards in Nepalese Rupees)
const summaryMetrics = {
  totalProjects: 12,
  totalFunding: "NPR 24,00,000",
  verifiedFunding: "NPR 18,00,000",
  totalExpenses: "NPR 12,00,000",
  targetAchievement: "72%",
  pendingApprovals: 4,
};

// 2. Recent Projects Data (Latest projects)
type ProjectStatus = "On Track" | "At Risk" | "Delayed";

type RecentProject = {
  id: string;
  name: string;
  progress: number;
  status: ProjectStatus;
};

const recentProjects: RecentProject[] = [
  {
    id: "p1",
    name: "Rural Student Digital Literacy",
    progress: 88,
    status: "On Track",
  },
  {
    id: "p2",
    name: "Women Health Camp",
    progress: 40,
    status: "At Risk",
  },
  {
    id: "p3",
    name: "Youth Skills Training",
    progress: 20,
    status: "Delayed",
  },
];

const projectStatusBadge: Record<ProjectStatus, { cls: string; bar: string }> = {
  "On Track": {
    cls: "bg-emerald-50 text-emerald-700 border border-emerald-200/60",
    bar: "bg-emerald-500",
  },
  "At Risk": {
    cls: "bg-amber-50 text-amber-700 border border-amber-200/60",
    bar: "bg-amber-500",
  },
  Delayed: {
    cls: "bg-rose-50 text-rose-700 border border-rose-200/60",
    bar: "bg-rose-500",
  },
};

// 3. Funding Overview Data
const fundingSummary = {
  totalRecorded: "NPR 24,00,000",
  verified: "NPR 18,00,000",
  pendingConfirmation: "NPR 6,00,000",
};

const recentFundingList = [
  { id: "f1", donor: "ABC Foundation", amount: "NPR 5,00,000", status: "Verified" },
  { id: "f2", donor: "XYZ Foundation", amount: "NPR 2,00,000", status: "Pending" },
];

// 4. Pending Requests Data
const pendingRequests = [
  { id: "pr-1", title: "Expense Request", count: 2, icon: Receipt },
  { id: "pr-2", title: "Activity Report", count: 1, icon: FileText },
  { id: "pr-3", title: "Goal Achievement", count: 1, icon: Target },
];

// 5. Recent Activities Data
const recentActivities = [
  {
    id: "act-1",
    title: "Funding record added",
    detail: "ABC Foundation – NPR 5,00,000",
    time: "10 min ago",
    icon: Coins,
    color: "text-emerald-600 bg-emerald-50 border-emerald-100",
  },
  {
    id: "act-2",
    title: "Expense submitted",
    detail: "Women Health Camp – NPR 30,000",
    time: "1 hour ago",
    icon: Receipt,
    color: "text-blue-600 bg-blue-50 border-blue-100",
  },
  {
    id: "act-3",
    title: "Goal progress updated",
    detail: "Digital Literacy – 50 students",
    time: "3 hours ago",
    icon: Target,
    color: "text-purple-600 bg-purple-50 border-purple-100",
  },
];

export default function DashboardPage() {
  return (
    <>
      {/* 1. Top Header */}
      <ManagerTopBar
        title="Dashboard"
        subtitle="Overview of your organization's projects and activities."
        showSearch={true}
        searchPlaceholder="Search projects, activities, expenses..."
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* 2. Summary Cards (Only 6 cards in Nepalese Rupees, no extra subtexts) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
          {/* Card 1: Total Projects */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Projects
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                <FolderKanban className="h-4 w-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 tracking-tight">
              {summaryMetrics.totalProjects}
            </p>
          </div>

          {/* Card 2: Total Funding */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Funding
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
                <Coins className="h-4 w-4" />
              </span>
            </div>
            <p className="text-xl font-bold text-slate-900 tracking-tight truncate" title={summaryMetrics.totalFunding}>
              {summaryMetrics.totalFunding}
            </p>
          </div>

          {/* Card 3: Verified Funding */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Verified Funding
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="text-xl font-bold text-slate-900 tracking-tight truncate" title={summaryMetrics.verifiedFunding}>
              {summaryMetrics.verifiedFunding}
            </p>
          </div>

          {/* Card 4: Total Expenses */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Expenses
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                <Receipt className="h-4 w-4" />
              </span>
            </div>
            <p className="text-xl font-bold text-slate-900 tracking-tight truncate" title={summaryMetrics.totalExpenses}>
              {summaryMetrics.totalExpenses}
            </p>
          </div>

          {/* Card 5: Target Achievement */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Target Achievement
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600 border border-teal-100">
                <Target className="h-4 w-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 tracking-tight">
              {summaryMetrics.targetAchievement}
            </p>
          </div>

          {/* Card 6: Pending Approvals */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/40 p-4.5 shadow-xs ring-1 ring-amber-200/70">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-900 uppercase tracking-wide">
                Pending Approvals
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700 border border-amber-200">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-amber-900 tracking-tight">
              {summaryMetrics.pendingApprovals}
            </p>
          </div>
        </div>

        {/* 2-Column Main Dashboard Layout */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Left Column: Recent Projects & Funding Overview */}
          <div className="flex flex-col gap-6 xl:col-span-2">
            {/* 3. Project Overview */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Recent Projects</h3>
                <Link
                  href="/manager/projects"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  View All →
                </Link>
              </div>

              <div className="flex flex-col divide-y divide-slate-100">
                {recentProjects.map((project) => {
                  const bStyle = projectStatusBadge[project.status];
                  return (
                    <div key={project.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold text-slate-900 text-sm">{project.name}</p>
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-medium text-slate-600">
                            {project.progress}% progress
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${bStyle.cls}`}
                          >
                            {project.status}
                          </span>
                        </div>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${bStyle.bar}`}
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 4. Funding Overview */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="mb-4">
                <h3 className="text-base font-bold text-slate-900">Funding Summary</h3>
              </div>

              {/* 3 Summary Blocks */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <span className="text-xs text-slate-500 font-medium">Total Recorded</span>
                  <p className="text-lg font-bold text-slate-900 mt-1">
                    {fundingSummary.totalRecorded}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5">
                  <span className="text-xs text-emerald-700 font-semibold">Verified</span>
                  <p className="text-lg font-bold text-emerald-900 mt-1">
                    {fundingSummary.verified}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-3.5">
                  <span className="text-xs text-amber-700 font-semibold">Pending Confirmation</span>
                  <p className="text-lg font-bold text-amber-900 mt-1">
                    {fundingSummary.pendingConfirmation}
                  </p>
                </div>
              </div>

              {/* Recent Funding Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200/80 mb-3">
                <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-2">
                  <span className="text-xs font-bold text-slate-700">Recent Funding</span>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/30 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="px-4 py-2">Donor</th>
                      <th className="px-4 py-2">Amount</th>
                      <th className="px-4 py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentFundingList.map((fund) => (
                      <tr key={fund.id}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{fund.donor}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-800">{fund.amount}</td>
                        <td className="px-4 py-2.5 text-right">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                              fund.status === "Verified"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                fund.status === "Verified" ? "bg-emerald-500" : "bg-amber-500"
                              }`}
                            />
                            {fund.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Link
                href="/manager/funding"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
              >
                View Funding Records →
              </Link>
            </section>
          </div>

          {/* Right Column: Pending Approvals & Recent Activities */}
          <div className="flex flex-col gap-6">
            {/* 5. Pending Approvals */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="mb-4">
                <h3 className="text-base font-bold text-slate-900">Pending Requests</h3>
              </div>

              <div className="flex flex-col gap-2.5 mb-4">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-3"
                  >
                    <span className="text-xs font-semibold text-slate-800">{req.title}</span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 border border-amber-200">
                      {req.count} Pending
                    </span>
                  </div>
                ))}
              </div>

              <Link
                href="/manager/approvals"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
              >
                View All Approvals →
              </Link>
            </section>

            {/* 6. Recent Activities */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="mb-4">
                <h3 className="text-base font-bold text-slate-900">Recent Activities</h3>
              </div>

              <ul className="flex flex-col divide-y divide-slate-100">
                {recentActivities.map((act) => {
                  const Icon = act.icon;
                  return (
                    <li key={act.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${act.color} mt-0.5`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-bold text-slate-900 truncate">{act.title}</p>
                          <span className="text-[11px] text-slate-400 shrink-0">{act.time}</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{act.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}