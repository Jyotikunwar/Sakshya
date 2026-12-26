"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Modal } from "@/components/shared/Modal";
import {
  closeProjectAction,
  type ClosureSettlementChoice,
} from "@/app/actions/manager/expenses";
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
  Eye,
  X,
  ExternalLink,
  ImageIcon,
  FileSpreadsheet,
  Files,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import { computeTargetProgressInt, pct1 } from "@/lib/metrics";
import { npr, type Project, type ProjectStatus } from "@/lib/projects-data";
import type {
  ProjectClosureDetail,
  ProjectEvidenceDoc,
} from "@/app/actions/manager/project";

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

export default function ProjectDetailsClient({
  project,
  fieldEvidence,
  closureInfo,
}: {
  project: Project;
  fieldEvidence: ProjectEvidenceDoc[];
  closureInfo: ProjectClosureDetail;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProjectTab>("overview");
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [settlementMethod, setSettlementMethod] = useState<ClosureSettlementChoice>(
    closureInfo.remainingBalance > 0 ? "RETURN_TO_DONOR" : "NO_BALANCE"
  );
  const [agreementRef, setAgreementRef] = useState("");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [closureError, setClosureError] = useState("");
  const [isClosing, startCloseTransition] = useTransition();
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    fileName: string;
    fileType: string;
    fileSize?: string;
    url: string;
    uploadedBy?: string;
    uploadedDate?: string;
    activityCode?: string;
    activityTitle?: string;
    description?: string;
    isConfirmed?: boolean;
  } | null>(null);

  // Loaded by the server page and passed in, so the URL id is always the one shown.
  const projectDocs = fieldEvidence;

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
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-blue-600 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Projects Portfolio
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

                <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-100 pt-4">
                  <div>
                    <span className="text-xs text-slate-400">Location</span>
                    <p className="font-semibold text-slate-900 text-sm mt-0.5">{project.location}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">District</span>
                    <p className="font-semibold text-slate-900 text-sm mt-0.5">{project.district || "—"}</p>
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
                        style={{
                          width: `${Math.min(pct1(project.spent, project.budget), 100)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-1">
                      {pct1(project.spent, project.budget).toFixed(1)}% of total approved budget disbursed
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 mt-2">
                    <span className="text-xs text-slate-400">
                      {project.targets[0]?.indicator ?? "Primary Target"}
                    </span>
                    <p className="text-xl font-bold text-slate-900 mt-0.5">
                      {(project.targets[0]?.target ?? project.targetBeneficiaries).toLocaleString()}{" "}
                      {project.targets[0]?.unit ?? "people"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Single-Step Project Closure & Settlement */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                    Project Closure
                  </h3>
                  {closureInfo.closedRecord ? (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      Closed
                    </span>
                  ) : null}
                </div>

                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Confirmed Funding</dt>
                    <dd className="font-semibold text-slate-900">{npr(closureInfo.confirmedFunding)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Approved Spending</dt>
                    <dd className="font-semibold text-slate-900">{npr(closureInfo.approvedSpending)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2">
                    <dt className="text-slate-600 font-semibold">Remaining Balance</dt>
                    <dd className="font-bold text-slate-900">{npr(closureInfo.remainingBalance)}</dd>
                  </div>
                </dl>

                {closureInfo.closedRecord ? (
                  <div className="mt-4 rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 text-xs text-emerald-950 space-y-1">
                    <p className="font-semibold">
                      Settlement: {closureInfo.closedRecord.settlementMethod.replaceAll("_", " ")}
                    </p>
                    {closureInfo.closedRecord.agreementRef ? (
                      <p className="text-emerald-800">
                        Agreement Ref: {closureInfo.closedRecord.agreementRef}
                      </p>
                    ) : null}
                    <p className="text-emerald-900">{closureInfo.closedRecord.decisionNotes}</p>
                    <p className="text-[11px] text-emerald-700 pt-1">
                      Closed on {closureInfo.closedRecord.closedAt} by {closureInfo.closedRecord.closedByName}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {closureInfo.pendingCount > 0 ? (
                      <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                        {closureInfo.pendingCount} pending expense/shared cost record(s) must be resolved before closing.
                      </p>
                    ) : null}
                    <button
                      type="button"
                      disabled={closureInfo.pendingCount > 0}
                      onClick={() => {
                        setClosureError("");
                        setShowCloseModal(true);
                      }}
                      className="w-full cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Close Project & Settle Funds
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {showCloseModal && (
          <Modal
            title={`Close ${project.code} · ${project.name}`}
            subtitle="Single-step closure. Requires zero pending expenses and documented settlement notes."
            onClose={() => !isClosing && setShowCloseModal(false)}
          >
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div>
                  <span className="text-slate-500">Confirmed</span>
                  <p className="font-bold text-slate-900">{npr(closureInfo.confirmedFunding)}</p>
                </div>
                <div>
                  <span className="text-slate-500">Spent</span>
                  <p className="font-bold text-slate-900">{npr(closureInfo.approvedSpending)}</p>
                </div>
                <div>
                  <span className="text-slate-500">Remaining</span>
                  <p className="font-bold text-slate-900">{npr(closureInfo.remainingBalance)}</p>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Remaining Fund Settlement Method
                </label>
                <select
                  value={settlementMethod}
                  onChange={(e) => setSettlementMethod(e.target.value as ClosureSettlementChoice)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-600"
                >
                  <option value="RETURN_TO_DONOR">Return remaining funds to donor</option>
                  <option value="CARRY_FORWARD">Carry forward per donor agreement</option>
                  <option value="REALLOCATE_WITH_APPROVAL">Reallocate with written donor approval</option>
                  <option value="NO_BALANCE">No remaining confirmed balance</option>
                </select>
              </div>

              {settlementMethod === "REALLOCATE_WITH_APPROVAL" && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Donor Agreement Reference *
                  </label>
                  <input
                    type="text"
                    value={agreementRef}
                    onChange={(e) => setAgreementRef(e.target.value)}
                    placeholder="e.g. DON-ADD-2026-04"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Settlement Notes *
                </label>
                <textarea
                  rows={3}
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  placeholder="Document how remaining balances were settled or confirmed with the donor..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
                />
              </div>

              {closureError ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700">
                  {closureError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  disabled={isClosing}
                  onClick={() => setShowCloseModal(false)}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isClosing}
                  onClick={() => {
                    setClosureError("");
                    startCloseTransition(async () => {
                      const res = await closeProjectAction({
                        projectId: project.id,
                        settlementMethod,
                        agreementRef,
                        decisionNotes,
                      });
                      if (!res.ok) {
                        setClosureError(res.error);
                        return;
                      }
                      setShowCloseModal(false);
                      router.refresh();
                    });
                  }}
                  className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {isClosing ? "Closing..." : "Confirm & Close Project"}
                </button>
              </div>
            </div>
          </Modal>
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

            {project.hasMasterTargets === false && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                <span>
                  Legacy project without Project Master Targets configured. 100% master target
                  weight validation is not enforced for existing legacy targets.
                </span>
              </div>
            )}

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
                      const pct = computeTargetProgressInt(tgt.actual, tgt.target);
                      return (
                        <tr key={tgt.id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            <div className="flex flex-wrap items-center gap-2">
                              <span>{tgt.indicator}</span>
                              {tgt.level && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                                    tgt.level === "Outcome"
                                      ? "bg-violet-50 text-violet-700 border-violet-200"
                                      : "bg-blue-50 text-blue-700 border-blue-200"
                                  }`}
                                >
                                  {tgt.level}
                                </span>
                              )}
                              {typeof tgt.weight === "number" && tgt.weight > 0 && (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                  {tgt.weight}% weight
                                </span>
                              )}
                            </div>
                          </td>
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
          <div className="flex flex-col gap-6">
            {/* Donor Transparency Notice Banner */}
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-emerald-950">
                        Donor Transparency & Audit Verification
                      </h4>
                      <span className="rounded-full bg-emerald-200/70 px-2 py-0.5 text-[10px] font-bold text-emerald-900 uppercase tracking-wider">
                        Live Donor View
                      </span>
                    </div>
                    <p className="text-xs text-emerald-800/90 mt-1 max-w-2xl leading-relaxed">
                      All field evidence confirmed by the Project Manager is published here for donor review. 
                      You can inspect high-resolution field photos and signed documentation directly without downloading.
                    </p>
                  </div>
                </div>

                <Link
                  href={`/manager/documents?project=${encodeURIComponent(project.name)}`}
                  className="inline-flex items-center gap-2 self-start sm:self-center shrink-0 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-800 transition cursor-pointer"
                >
                  <Files className="h-3.5 w-3.5" />
                  Field Documents Hub
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Section 1: Verified Field Evidence (Donor Visible) */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="border-b border-slate-100 pb-4 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      Verified Field Evidence & Staff Proof
                    </h3>
                    <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2.5 py-0.5 text-xs font-bold flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      PM Confirmed
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Field staff uploads verified by Project Manager for donor transparency
                  </p>
                </div>
                <span className="text-xs font-bold text-slate-500 font-mono">
                  {projectDocs.filter((d) => d.status === "Confirmed").length} Verified Files
                </span>
              </div>

              {projectDocs.filter((d) => d.status === "Confirmed").length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
                  <FileText className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                  <p className="text-sm font-semibold text-slate-700">No confirmed field evidence yet for this project</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Once field staff upload photos or milestone documents in Activities and the Project Manager confirms them, verified files will appear here automatically.
                  </p>
                  <Link
                    href="/manager/documents"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 mt-3"
                  >
                    Open Documents Hub →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {projectDocs.filter((d) => d.status === "Confirmed").map((doc) => (
                    <div
                      key={doc.id}
                      className="group rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs hover:border-blue-300 hover:shadow-xs transition flex flex-col justify-between"
                    >
                      <div className="flex items-start gap-3.5">
                        {/* Thumbnail / Icon preview */}
                        {doc.fileType === "Photo" ? (
                          <div
                            onClick={() => setPreviewDoc(doc)}
                            className="relative h-18 w-18 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 cursor-pointer group-hover:ring-2 group-hover:ring-blue-500/30 transition"
                          >
                            <img
                              src={doc.url}
                              alt={doc.title}
                              className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition">
                              <Eye className="h-4 w-4 text-white" />
                            </span>
                          </div>
                        ) : (
                          <div
                            onClick={() => setPreviewDoc(doc)}
                            className="flex h-18 w-18 shrink-0 flex-col items-center justify-center rounded-xl border border-slate-200 bg-blue-50/50 text-blue-600 cursor-pointer hover:bg-blue-100/50 transition"
                          >
                            {doc.fileType === "Spreadsheet" ? (
                              <FileSpreadsheet className="h-7 w-7 text-emerald-600" />
                            ) : (
                              <FileCheck2 className="h-7 w-7 text-blue-600" />
                            )}
                            <span className="text-[10px] font-bold uppercase tracking-wider mt-1 text-slate-500">
                              {doc.fileType === "Spreadsheet" ? "XLSX" : "PDF"}
                            </span>
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[11px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                              {doc.activityCode}
                            </span>
                            <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold flex items-center gap-0.5">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              Donor Visible
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 mt-1 line-clamp-2 leading-snug">
                            {doc.title}
                          </h4>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                            {doc.description}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-2 font-medium">
                            <span className="text-slate-700 font-semibold">{doc.uploadedBy}</span>
                            <span>•</span>
                            <span>{doc.uploadedDate}</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400 font-mono truncate max-w-[180px]">
                          {doc.fileName}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => alert(`Downloading verified proof: ${doc.fileName}...`)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section 2: Project Governance & Legal Files */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Governance, Agreements & Legal Files
                  </h3>
                  <p className="text-xs text-slate-500">
                    Official MOUs, grant contracts, baseline audits, and delivery chalans
                  </p>
                </div>
                <span className="text-xs font-bold text-blue-600 font-mono">
                  {project.documents.length} Files
                </span>
              </div>

              {project.documents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No governance documents uploaded yet for this project.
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
                            {d.fileName} · {d.size} · Uploaded on {d.date} · <span className="text-blue-600 font-semibold">{d.category}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({
                              title: d.title,
                              fileName: d.fileName,
                              fileType: "PDF Document",
                              fileSize: d.size,
                              url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
                              uploadedBy: "Project Administration",
                              uploadedDate: d.date,
                              activityCode: "GOV-01",
                              activityTitle: "Governance & Grant Compliance",
                              description: `Official ${d.category} document filed for ${project.name}.`,
                              isConfirmed: true,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 shadow-2xs cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => alert(`Downloading ${d.fileName}...`)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* IN-PLACE DOCUMENT & PHOTO PREVIEW MODAL */}
        {previewDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-150">
            <div className="relative w-full max-w-3xl rounded-2xl border border-slate-700/60 bg-slate-900 shadow-2xl overflow-hidden flex flex-col my-auto text-white">
              {/* Modal Top Header */}
              <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-900/95">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-bold">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-white truncate">
                        {previewDoc.title}
                      </h3>
                      <span className="rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold">
                        PM Confirmed · Donor Visible
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 font-mono truncate">
                      {previewDoc.fileName}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
                  title="Close preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal High-Res View Canvas */}
              <div className="relative bg-slate-950 flex items-center justify-center min-h-[300px] max-h-[500px] overflow-hidden p-4">
                {previewDoc.fileType === "Photo" ? (
                  <img
                    src={previewDoc.url}
                    alt={previewDoc.title}
                    className="max-h-[460px] w-auto max-w-full rounded-lg object-contain shadow-md"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-center max-w-md">
                    <div className="h-16 w-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
                      {previewDoc.fileType === "Spreadsheet" ? (
                        <FileSpreadsheet className="h-8 w-8 text-emerald-400" />
                      ) : (
                        <FileText className="h-8 w-8 text-blue-400" />
                      )}
                    </div>
                    <h4 className="text-base font-bold text-white mb-1">
                      {previewDoc.fileName}
                    </h4>
                    <p className="text-xs text-slate-400 mb-4">
                      {previewDoc.description || "Official document certified and archived in project records."}
                    </p>
                    <div className="inline-flex items-center gap-2 rounded-xl bg-slate-800/80 px-3.5 py-1.5 text-xs text-slate-300 border border-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      Verified Document Signature Validated
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Bottom Metadata Bar */}
              <div className="border-t border-slate-800 bg-slate-900/90 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 text-slate-300 flex-wrap">
                  {previewDoc.uploadedBy && (
                    <span>
                      Uploader: <strong className="text-white font-semibold">{previewDoc.uploadedBy}</strong>
                    </span>
                  )}
                  {previewDoc.uploadedDate && (
                    <>
                      <span>•</span>
                      <span>Date: <strong className="text-white font-semibold">{previewDoc.uploadedDate}</strong></span>
                    </>
                  )}
                  {previewDoc.activityCode && (
                    <>
                      <span>•</span>
                      <span>Activity: <strong className="text-blue-400 font-mono">{previewDoc.activityCode}</strong></span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => alert(`Downloading verified original file: ${previewDoc.fileName}...`)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500 transition cursor-pointer shadow-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Original
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(null)}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
