"use client";

import { Fragment, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  History,
  Pencil,
} from "lucide-react";
import { npr } from "@/lib/format";
import { fmtDate } from "@/components/Manager/Expenses/ExpenseModals";
import type {
  ActivityBudgetInfo,
  BudgetHistoryEntry,
  ProjectInfo,
} from "@/app/actions/manager/expenses";

export default function BudgetsTab({
  projects,
  activities,
  budgetHistory,
  onEditProjectBudget,
  onEditActivityBudget,
}: {
  projects: ProjectInfo[];
  activities: ActivityBudgetInfo[];
  budgetHistory: BudgetHistoryEntry[];
  onEditProjectBudget: (project: ProjectInfo) => void;
  onEditActivityBudget: (activity: ActivityBudgetInfo, project: ProjectInfo) => void;
}) {
  const [expandedProjectIds, setExpandedProjectIds] = useState<Record<string, boolean>>({});
  const [showHistory, setShowHistory] = useState(false);

  function toggleExpand(projectId: string) {
    setExpandedProjectIds((prev) => ({ ...prev, [projectId]: !prev[projectId] }));
  }

  return (
    <div className="space-y-6">
      {/* Unified Project & Expandable Activity Budgets Table */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Project & Activity Budgets
            </h3>
            <p className="text-xs text-slate-500">
              Three core numbers per project: Planned Budget, Confirmed Funding, and Approved Spending. Expand a row to divide Planned Budget across activities.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <History className="h-3.5 w-3.5" />
            {showHistory ? "Hide Audit History" : `Audit History (${budgetHistory.length})`}
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No active projects found in your organization.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-4 py-3 text-right">Planned Budget</th>
                  <th className="px-4 py-3 text-right">Confirmed Funding</th>
                  <th className="px-4 py-3 text-right">Approved Spending</th>
                  <th className="px-4 py-3 text-right">Remaining Funding</th>
                  <th className="px-4 py-3 text-right">Cost / Result</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((p) => {
                  const projectActivities = activities.filter((a) => a.projectId === p.id);
                  const expanded = Boolean(expandedProjectIds[p.id]);
                  const sumExceedsPlanned =
                    p.budget > 0 && p.allocatedToActivities > p.budget;

                  return (
                    <Fragment key={p.id}>
                      <tr
                        className={`transition hover:bg-slate-50/60 ${
                          p.isOverrun ? "bg-rose-50/30" : ""
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleExpand(p.id)}
                            className="flex cursor-pointer items-start gap-2 text-left"
                          >
                            <span className="mt-0.5 text-slate-400">
                              {expanded ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </span>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] font-bold text-blue-600">
                                  {p.code}
                                </span>
                                <span className="font-bold text-slate-900">{p.name}</span>
                                {p.isOverrun && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                    <AlertTriangle className="h-3 w-3" />
                                    Overrun
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {projectActivities.length} activities · Assigned to activities:{" "}
                                <strong className={sumExceedsPlanned ? "text-rose-700" : "text-slate-700"}>
                                  {npr(p.allocatedToActivities)}
                                </strong>
                                {p.unallocatedForActivities >= 0
                                  ? ` (${npr(p.unallocatedForActivities)} unassigned)`
                                  : ` (exceeds planned by ${npr(Math.abs(p.unallocatedForActivities))})`}
                              </p>
                            </div>
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900">
                          {npr(p.budget)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-emerald-700">
                          {npr(p.confirmedFunding)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span className="font-mono font-semibold text-slate-900">
                            {npr(p.approvedExpenses)}
                          </span>
                          <span className="block text-[10px] text-slate-500">
                            {p.utilizationPct}% of planned
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-mono font-bold ${
                            p.remainingConfirmedFunding < 0 ? "text-rose-700" : "text-slate-900"
                          }`}
                        >
                          {npr(p.remainingConfirmedFunding)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-slate-700">
                          {p.costPerResult ? (
                            <div>
                              <span className="font-mono font-semibold text-slate-900">
                                {npr(p.costPerResult.amount)}
                              </span>
                              <span className="block text-[10px] text-slate-500">
                                per {p.costPerResult.unit}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">N/A</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => onEditProjectBudget(p)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit Budget
                          </button>
                        </td>
                      </tr>

                      {/* Expanded Activity Budgets */}
                      {expanded && (
                        <tr key={`${p.id}-activities`} className="bg-slate-50/70">
                          <td colSpan={7} className="px-6 py-4">
                            {projectActivities.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                No activities created for {p.code} yet.
                              </p>
                            ) : (
                              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                                <table className="w-full text-left text-xs">
                                  <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    <tr>
                                      <th className="px-4 py-2.5">Activity</th>
                                      <th className="px-3 py-2.5">Target</th>
                                      <th className="px-3 py-2.5 text-right">Activity Budget</th>
                                      <th className="px-3 py-2.5 text-right">Approved Spent</th>
                                      <th className="px-3 py-2.5 text-right">Remaining</th>
                                      <th className="px-3 py-2.5 text-right">Budgeted / Actual Unit</th>
                                      <th className="px-4 py-2.5 text-right">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {projectActivities.map((a) => (
                                      <tr key={a.id}>
                                        <td className="px-4 py-2.5">
                                          <span className="font-mono font-bold text-blue-600">
                                            {a.code}
                                          </span>{" "}
                                          <span className="font-medium text-slate-900">
                                            {a.title}
                                          </span>
                                        </td>
                                        <td className="px-3 py-2.5 text-slate-600">
                                          {a.targetLabel ?? "—"}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900">
                                          {npr(a.allocatedBudget)}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-mono text-slate-800">
                                          {npr(a.approvedExpenses)}
                                        </td>
                                        <td
                                          className={`px-3 py-2.5 text-right font-mono font-semibold ${
                                            a.remainingBudget < 0 ? "text-rose-700" : "text-slate-900"
                                          }`}
                                        >
                                          {npr(a.remainingBudget)}
                                        </td>
                                        <td className="px-3 py-2.5 text-right text-[11px] text-slate-600">
                                          {a.budgetedCostPerUnit !== null &&
                                          a.budgetedCostPerUnit !== undefined
                                            ? npr(a.budgetedCostPerUnit)
                                            : "N/A"}{" "}
                                          /{" "}
                                          {a.actualCostPerUnit !== null &&
                                          a.actualCostPerUnit !== undefined
                                            ? npr(a.actualCostPerUnit)
                                            : "N/A"}
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                          <button
                                            type="button"
                                            onClick={() => onEditActivityBudget(a, p)}
                                            className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                          >
                                            {a.allocatedBudget > 0 ? "Adjust" : "Set Budget"}
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Budget & Closure Audit History */}
      {showHistory && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Budget & Closure Audit History
          </h3>
          {budgetHistory.length === 0 ? (
            <p className="text-xs text-slate-500">No budget changes logged yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {budgetHistory.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-semibold text-slate-900">
                      {h.action.replaceAll("_", " ")}
                    </span>
                    {h.projectCode ? (
                      <span className="ml-2 font-mono text-[11px] text-blue-600">
                        {h.projectCode}
                        {h.activityCode ? ` · ${h.activityCode}` : ""}
                      </span>
                    ) : null}
                    {h.previousBudget !== undefined && h.newBudget !== undefined ? (
                      <span className="ml-2 text-slate-700">
                        {npr(h.previousBudget)} → <strong>{npr(h.newBudget)}</strong>
                      </span>
                    ) : null}
                    {h.reason ? (
                      <p className="text-[11px] text-slate-500 mt-0.5">{h.reason}</p>
                    ) : null}
                  </div>
                  <div className="text-right text-[11px] text-slate-500">
                    <p className="font-medium text-slate-700">{h.actorName}</p>
                    <p>{fmtDate(h.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
