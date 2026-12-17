"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Layers,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import StatCard from "@/components/StatCard";
import { Modal } from "@/components/shared/Modal";
import { InlineTableSkeleton } from "@/components/shared/PageSkeleton";
import {
  getManagerApprovalsData,
  type ApprovalKind,
  type ApprovalStatus,
  type ManagerApprovalItem,
} from "@/app/actions/manager/approvals";
import {
  approveExpense,
  approveSharedCost,
  rejectExpense,
  rejectSharedCost,
} from "@/app/actions/manager/expenses";
import { approveUpdate, rejectUpdate } from "@/app/actions/manager/target";

const fmtDate = (iso: string) => {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });
};

const statusBadge: Record<ApprovalStatus, string> = {
  Pending: "border-amber-200 bg-amber-50 text-amber-800",
  Approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Rejected: "border-rose-200 bg-rose-50 text-rose-800",
};

const kindBadge: Record<ApprovalKind, string> = {
  "Expense Approval": "bg-blue-50 text-blue-700 border-blue-200/70",
  "Shared Cost Approval": "bg-indigo-50 text-indigo-700 border-indigo-200/70",
  "Target Result Approval": "bg-emerald-50 text-emerald-700 border-emerald-200/70",
};

export default function ApprovalsPage() {
  const [items, setItems] = useState<ManagerApprovalItem[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"All" | ApprovalStatus>("All");
  const [selectedKind, setSelectedKind] = useState<"All" | ApprovalKind>("All");
  const [selectedProject, setSelectedProject] = useState("All");

  const [reviewing, setReviewing] = useState<ManagerApprovalItem | null>(null);
  const [viewing, setViewing] = useState<ManagerApprovalItem | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [overAck, setOverAck] = useState(false);
  const [actionError, setActionError] = useState("");
  const [isPending, startTransition] = useTransition();

  async function refresh() {
    try {
      const res = await getManagerApprovalsData();
      if (!res.ok) {
        setLoadError(res.error);
        return;
      }
      setItems(res.data.items);
      setCurrentUserId(res.data.currentUserId);
      setLoadError("");
    } catch {
      setLoadError("Could not load approvals queue. Please refresh.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getManagerApprovalsData()
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          setLoadError(res.error);
          setLoading(false);
          return;
        }
        setItems(res.data.items);
        setCurrentUserId(res.data.currentUserId);
        setLoadError("");
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load approvals queue. Please refresh.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const projectNames = Array.from(new Set(items.map((i) => i.projectName))).sort();

  const filtered = items.filter((item) => {
    if (selectedStatus !== "All" && item.status !== selectedStatus) return false;
    if (selectedKind !== "All" && item.kind !== selectedKind) return false;
    if (selectedProject !== "All" && item.projectName !== selectedProject) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [item.code, item.title, item.submittedBy, item.projectName, item.projectCode]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  const pendingCount = items.filter((i) => i.status === "Pending").length;
  const approvedCount = items.filter((i) => i.status === "Approved").length;
  const rejectedCount = items.filter((i) => i.status === "Rejected").length;

  function openReview(item: ManagerApprovalItem) {
    setViewing(null);
    setReviewing(item);
    setDecisionNote("");
    setOverAck(false);
    setActionError("");
  }

  function handleApprove() {
    if (!reviewing) return;
    setActionError("");
    if (reviewing.requiresOverrunAck && !overAck) {
      setActionError("Acknowledge the budget/funding warning before approving.");
      return;
    }

    startTransition(async () => {
      if (reviewing.kind === "Expense Approval") {
        const res = await approveExpense(
          reviewing.targetId,
          overAck,
          reviewing.version ?? ""
        );
        if (!res.ok) {
          setActionError(res.error);
          return;
        }
      } else if (reviewing.kind === "Shared Cost Approval") {
        const res = await approveSharedCost(
          reviewing.targetId,
          overAck,
          reviewing.version
        );
        if (!res.ok) {
          setActionError(res.error);
          return;
        }
      } else {
        const res = await approveUpdate(reviewing.targetId, decisionNote || undefined);
        if (!res.ok) {
          setActionError(res.error);
          return;
        }
      }
      setToast(`${reviewing.code} approved.`);
      setReviewing(null);
      await refresh();
    });
  }

  function handleReject() {
    if (!reviewing) return;
    setActionError("");
    if (!decisionNote.trim()) {
      setActionError("A rejection reason is required.");
      return;
    }

    startTransition(async () => {
      if (reviewing.kind === "Expense Approval") {
        const res = await rejectExpense(reviewing.targetId, decisionNote);
        if (!res.ok) {
          setActionError(res.error);
          return;
        }
      } else if (reviewing.kind === "Shared Cost Approval") {
        const res = await rejectSharedCost(reviewing.targetId, decisionNote);
        if (!res.ok) {
          setActionError(res.error);
          return;
        }
      } else {
        const res = await rejectUpdate(reviewing.targetId, decisionNote);
        if (!res.ok) {
          setActionError(res.error);
          return;
        }
      }
      setToast(`${reviewing.code} rejected.`);
      setReviewing(null);
      await refresh();
    });
  }

  return (
    <>
      <ManagerTopBar
        title="Approvals"
        subtitle="Review Finance Officer expense submissions and Field Staff target results"
        searchPlaceholder="Search approval ID, title, submitter, project..."
        onSearch={setSearchQuery}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {toast && (
          <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="cursor-pointer font-bold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Pending Approvals"
            value={pendingCount}
            note="Awaiting your review"
            icon={<Clock className="h-5 w-5" />}
            tone="amber"
            highlight={pendingCount > 0}
          />
          <StatCard
            label="Approved Items"
            value={approvedCount}
            note="Verified & approved"
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Rejected Items"
            value={rejectedCount}
            note="Returned for revision"
            icon={<XCircle className="h-5 w-5" />}
            tone="rose"
          />
          <StatCard
            label="Total Records"
            value={items.length}
            note="Live submissions from team"
            icon={<Layers className="h-5 w-5" />}
            tone="blue"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code, title, submitter, project..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as "All" | ApprovalStatus)}
              aria-label="Filter by status"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select
              value={selectedKind}
              onChange={(e) => setSelectedKind(e.target.value as "All" | ApprovalKind)}
              aria-label="Filter by category"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="All">All Types</option>
              <option value="Expense Approval">Expense Approval</option>
              <option value="Shared Cost Approval">Shared Cost Approval</option>
              <option value="Target Result Approval">Target Result Approval</option>
            </select>

            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              aria-label="Filter by project"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="All">All Projects</option>
              {projectNames.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            {(searchQuery ||
              selectedStatus !== "All" ||
              selectedKind !== "All" ||
              selectedProject !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("All");
                  setSelectedKind("All");
                  setSelectedProject("All");
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          <Link
            href="/manager/expenses"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Open Expenses & Budgets
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <InlineTableSkeleton lines={5} />
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-xs font-medium text-rose-800">
            {loadError}
          </div>
        ) : (
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Approval Queue ({filtered.length})
              </h2>
              <span className="text-xs text-slate-500">
                Live submissions from Finance & Field Staff
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Ref & Title</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Submitted By</th>
                    <th className="px-4 py-3">Project</th>
                    <th className="px-4 py-3 text-right">Amount / Result</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                        No submissions match your filters.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((item) => {
                      const isOwn = item.submittedById === currentUserId;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <span className="font-mono font-bold text-blue-600">
                              {item.code}
                            </span>
                            <p className="mt-0.5 font-semibold text-slate-900">{item.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {fmtDate(item.submittedDate)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${kindBadge[item.kind]}`}
                            >
                              {item.kind}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-slate-900">{item.submittedBy}</p>
                            <p className="text-[11px] text-slate-500">{item.submittedRole}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-slate-900">
                              {item.projectCode} · {item.projectName}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900">
                            {item.valueLabel ?? "—"}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge[item.status]}`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewing(item)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </button>
                              {item.status === "Pending" && (
                                <button
                                  type="button"
                                  disabled={isOwn}
                                  title={
                                    isOwn
                                      ? "You submitted this item yourself"
                                      : "Review & Approve/Reject"
                                  }
                                  onClick={() => openReview(item)}
                                  className="cursor-pointer rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  Review
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {viewing && (
        <Modal
          title={`${viewing.code} · ${viewing.title}`}
          subtitle={`${viewing.kind} · ${viewing.status}`}
          onClose={() => setViewing(null)}
          wide
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <span className="text-slate-500">Submitted By</span>
                <p className="font-semibold text-slate-900">
                  {viewing.submittedBy} ({viewing.submittedRole})
                </p>
              </div>
              <div>
                <span className="text-slate-500">Amount / Value</span>
                <p className="font-bold text-slate-900">{viewing.valueLabel ?? "—"}</p>
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-slate-700">Details</h4>
              <p className="mt-1 text-slate-600">{viewing.details}</p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-700">Notes</h4>
              <p className="mt-1 text-slate-600">{viewing.justification}</p>
            </div>
            {viewing.billUrl && (
              <a
                href={viewing.billUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
              >
                Open Supporting Bill <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {viewing.decisionNote && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-800">
                <strong>Decision Note:</strong> {viewing.decisionNote}
              </div>
            )}
            <div className="flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 font-bold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {reviewing && (
        <Modal
          title={`Review ${reviewing.code}`}
          subtitle={`${reviewing.kind} · ${reviewing.projectCode} · ${reviewing.valueLabel ?? ""}`}
          onClose={() => !isPending && setReviewing(null)}
          wide
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-700">{reviewing.details}</p>

            {reviewing.billUrl && (
              <a
                href={reviewing.billUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
              >
                Open Supporting Bill <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            {reviewing.kind === "Expense Approval" && !reviewing.billUrl && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 font-medium text-rose-800">
                This expense has no supporting bill attached and cannot be approved.
              </p>
            )}

            {reviewing.requiresOverrunAck && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                  <span>Exceeds project planned budget or confirmed funding</span>
                </div>
                <label className="flex cursor-pointer items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={overAck}
                    onChange={(e) => setOverAck(e.target.checked)}
                    className="h-4 w-4 rounded border-rose-300"
                  />
                  I acknowledge this overrun and confirm approval.
                </label>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Review Note / Rejection Reason (required when rejecting)
              </label>
              <textarea
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Optional feedback when approving, required reason when rejecting..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
              />
            </div>

            {actionError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700">
                {actionError}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setReviewing(null)}
                className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleReject}
                className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                {isPending ? "Saving..." : "Reject"}
              </button>
              <button
                type="button"
                disabled={
                  isPending ||
                  (reviewing.kind === "Expense Approval" && !reviewing.billUrl) ||
                  (Boolean(reviewing.requiresOverrunAck) && !overAck)
                }
                onClick={handleApprove}
                className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? "Saving..." : "Approve"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
