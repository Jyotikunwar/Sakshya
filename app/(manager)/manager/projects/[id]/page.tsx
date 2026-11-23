"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Coins,
  FileCheck2,
  FileText,
  FolderKanban,
  MapPin,
  Plus,
  Receipt,
  Search,
  Target,
  User,
  Users,
  Download,
  Clock,
  AlertCircle,
  Tag,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import {
  initialProjects,
  npr,
  type Project,
  type ProjectStatus,
} from "@/lib/projects-data";

type ProjectTab =
  | "overview"
  | "goals"
  | "activities"
  | "funding"
  | "expenses"
  | "team"
  | "documents";

const statusStyles: Record<ProjectStatus, { badge: string; bar: string; dot: string }> = {
  Ongoing: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    bar: "bg-emerald-500",
    dot: "bg-emerald-500",
  },
  Completed: {
    badge: "bg-blue-50 text-blue-700 border-blue-200/60",
    bar: "bg-blue-600",
    dot: "bg-blue-600",
  },
  Delayed: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/60",
    bar: "bg-rose-500",
    dot: "bg-rose-500",
  },
};

function ProjectDetailsContent() {
  const router = useRouter();
  const params = useParams();
  const projectId = (params?.id as string) || "PRJ-001";

  const [activeTab, setActiveTab] = useState<ProjectTab>("overview");

  // Find project or fallback to first
  const project =
    initialProjects.find((p) => p.id === projectId || p.code === projectId) ||
    initialProjects[0];

  const st = statusStyles[project.status];

  return (
    <>
      <ManagerTopBar
        title="Project Details"
        subtitle={`${project.code} · ${project.name}`}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Navigation Breadcrumb / Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/manager/projects"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-blue-600 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            ← Back to Projects Portfolio
          </Link>
          <span className="text-xs text-slate-400">
            Project ID: <strong className="text-slate-700 font-mono">{project.id}</strong>
          </span>
        </div>

        {/* Project Header Banner Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                  {project.code}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${st.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                  {project.status}
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span className="text-xs font-medium text-slate-600">{project.category}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {project.name}
              </h1>
            </div>

            {/* Quick Metrics on Banner */}
            <div className="flex items-center gap-4 sm:border-l sm:border-slate-100 sm:pl-6 shrink-0">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                  Approved Budget
                </span>
                <p className="text-lg font-bold text-slate-900">{npr(project.budget)}</p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                  Progress
                </span>
                <p className="text-lg font-bold text-blue-600">{project.progress}%</p>
              </div>
            </div>
          </div>

          {/* 7 Tabs Navigation (Requested in specification) */}
          <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 pt-3 scrollbar-none">
            {[
              { id: "overview", label: "Overview", icon: FolderKanban },
              { id: "goals", label: "Goals & Targets", icon: Target, badge: project.targets.length },
              { id: "activities", label: "Activities", icon: Clock, badge: project.activities.length },
              { id: "funding", label: "Funding", icon: Coins, badge: project.funding.length },
              { id: "expenses", label: "Expenses", icon: Receipt, badge: project.expenses.length },
              { id: "team", label: "Team", icon: Users, badge: project.team.length },
              { id: "documents", label: "Documents", icon: FileText, badge: project.documents.length },
            ].map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as ProjectTab)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* =========================================================================
            TAB CONTENT SECTIONS (Fetched using Project ID from related tables)
           ========================================================================= */}

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 flex flex-col gap-6">
              {/* Description */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide mb-2">
                  Project Scope & Description
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">{project.description}</p>

                <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
                  <div>
                    <span className="text-xs text-slate-400">Location</span>
                    <p className="font-semibold text-slate-900 text-sm mt-0.5">{project.location}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Province</span>
                    <p className="font-semibold text-slate-900 text-sm mt-0.5">{project.province}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Project Manager</span>
                    <p className="font-semibold text-slate-900 text-sm mt-0.5">{project.projectManager}</p>
                  </div>
                </div>
              </div>

              {/* Timeline & Schedule */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide mb-3">
                  Implementation Schedule Window
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                    <span className="text-xs font-semibold text-slate-400 uppercase">Commencement</span>
                    <p className="text-base font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-blue-600" />
                      {project.startDate}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                    <span className="text-xs font-semibold text-slate-400 uppercase">Target Completion</span>
                    <p className="text-base font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-slate-500" />
                      {project.endDate}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Financial & Impact Summary Card */}
            <div className="flex flex-col gap-6">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide mb-4">
                  Financial Utilization
                </h3>

                <div className="flex flex-col gap-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-500">Expenditure:</span>
                      <span className="font-bold text-slate-900">
                        {npr(project.spent)} / {npr(project.budget)}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${Math.min((project.spent / project.budget) * 100, 100)}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-1">
                      {((project.spent / project.budget) * 100).toFixed(1)}% of total approved budget disbursed
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 mt-2">
                    <span className="text-xs text-slate-400">Target Beneficiaries</span>
                    <p className="text-xl font-bold text-slate-900 mt-0.5">
                      {project.targetBeneficiaries.toLocaleString()} people
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: GOALS & TARGETS */}
        {activeTab === "goals" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Project Goals & Measurable Targets</h3>
                <p className="text-xs text-slate-500">M&E logical framework indicators linked to this project</p>
              </div>
              <span className="text-xs font-bold text-blue-600">
                {project.targets.length} Tracked Indicators
              </span>
            </div>

            {project.targets.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No measurable targets defined yet for this project.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/75 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Indicator / Objective</th>
                      <th className="px-4 py-3">Target Goal</th>
                      <th className="px-4 py-3">Actual Achieved</th>
                      <th className="px-4 py-3">Achievement %</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {project.targets.map((tgt) => {
                      const pct = tgt.target > 0 ? Math.round((tgt.actual / tgt.target) * 100) : 0;
                      return (
                        <tr key={tgt.id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-3 font-semibold text-slate-900">{tgt.indicator}</td>
                          <td className="px-4 py-3 text-slate-700 font-bold">
                            {tgt.target} {tgt.unit}
                          </td>
                          <td className="px-4 py-3 text-blue-600 font-extrabold">
                            {tgt.actual} {tgt.unit}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-blue-600"
                                  style={{ width: `${Math.min(pct, 100)}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold text-slate-700">{pct}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                tgt.status === "Achieved"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : tgt.status === "On Track"
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                              }`}
                            >
                              {tgt.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ACTIVITIES */}
        {activeTab === "activities" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Project Operational Activities</h3>
                <p className="text-xs text-slate-500">Execution tasks, responsible staff, and due dates</p>
              </div>
              <span className="text-xs font-bold text-blue-600">
                {project.activities.length} Activities Scheduled
              </span>
            </div>

            {project.activities.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No activity tasks scheduled yet for this project.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/75 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Activity Title & Code</th>
                      <th className="px-4 py-3">Assigned Staff</th>
                      <th className="px-4 py-3">Due Date</th>
                      <th className="px-4 py-3">Progress</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {project.activities.map((act) => (
                      <tr key={act.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-bold text-blue-600 block">{act.code}</span>
                          <span className="font-semibold text-slate-900">{act.title}</span>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{act.assignedStaff}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{act.dueDate}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-16 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-blue-600"
                                style={{ width: `${Math.min(act.progress, 100)}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold text-slate-700">{act.progress}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                              act.status === "Completed"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : act.status === "In Progress"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {act.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: FUNDING */}
        {activeTab === "funding" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Donor Funding Records</h3>
                <p className="text-xs text-slate-500">Grants committed and verified disbursements for this project</p>
              </div>
              <span className="text-xs font-bold text-blue-600">
                {project.funding.length} Grants Recorded
              </span>
            </div>

            {project.funding.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No funding records linked yet to this project.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/75 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Donor / Foundation</th>
                      <th className="px-4 py-3">Pledged Amount</th>
                      <th className="px-4 py-3">Received Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Agreement File</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {project.funding.map((f) => (
                      <tr key={f.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3 font-semibold text-slate-900">{f.donor}</td>
                        <td className="px-4 py-3 font-bold text-slate-800">{npr(f.pledgedAmount)}</td>
                        <td className="px-4 py-3 font-bold text-emerald-600">{npr(f.receivedAmount)}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                              f.status === "Verified"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {f.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="text-xs font-mono text-blue-600 underline cursor-pointer">
                            {f.agreementDoc}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: EXPENSES */}
        {activeTab === "expenses" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Project Expenses & Claims</h3>
                <p className="text-xs text-slate-500">Approved vouchers and submitted expense line items</p>
              </div>
              <span className="text-xs font-bold text-blue-600">
                {project.expenses.length} Records
              </span>
            </div>

            {project.expenses.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No expense vouchers filed yet for this project.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/75 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Expense ID & Title</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Submitted By</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {project.expenses.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-bold text-blue-600 block">{e.code}</span>
                          <span className="font-semibold text-slate-900">{e.title}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{e.category}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{npr(e.amount)}</td>
                        <td className="px-4 py-3 text-xs text-slate-700">{e.submittedBy}</td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                              e.status === "Approved"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {e.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 6: TEAM */}
        {activeTab === "team" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Assigned Project Staff</h3>
                <p className="text-xs text-slate-500">Personnel allocated to execution of this project</p>
              </div>
              <span className="text-xs font-bold text-blue-600">{project.team.length} Members</span>
            </div>

            {project.team.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No team members assigned yet to this project.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {project.team.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs flex items-start gap-3"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 font-bold text-sm">
                      {m.name.charAt(0)}
                    </span>
                    <div className="flex flex-col">
                      <p className="font-bold text-slate-900 text-sm">{m.name}</p>
                      <p className="text-xs font-medium text-blue-600">{m.role}</p>
                      <p className="text-xs text-slate-400 mt-1">{m.email}</p>
                      <p className="text-xs text-slate-400">{m.phone}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 7: DOCUMENTS */}
        {activeTab === "documents" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Project-Related Documents & Files</h3>
                <p className="text-xs text-slate-500">Legal agreements, audit receipts, blueprints, and field photos</p>
              </div>
              <span className="text-xs font-bold text-blue-600">{project.documents.length} Files</span>
            </div>

            {project.documents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No documents uploaded yet for this project.
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {project.documents.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3.5 hover:bg-slate-50/50 transition"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <FileText className="h-5 w-5" />
                      </span>
                      <div className="flex flex-col">
                        <p className="font-bold text-slate-900 text-sm">{d.title}</p>
                        <p className="text-xs text-slate-400 font-mono">
                          {d.fileName} · {d.size} · Uploaded on {d.date}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => alert(`Downloading ${d.fileName}...`)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </>
  );
}

export default function ProjectDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 shadow-2xs">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
            Loading project details...
          </div>
        </div>
      }
    >
      <ProjectDetailsContent />
    </Suspense>
  );
}

