"use client";

import { useState, useTransition } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { Modal } from "@/components/shared/Modal";
import { npr } from "@/lib/format";
import type {
  ActivityBudgetInfo,
  ProjectInfo,
  UnifiedExpenseRecord,
} from "@/app/actions/manager/expenses";
import {
  approveExpense,
  approveSharedCost,
  rejectExpense,
  rejectSharedCost,
  requestExpenseCorrectionNotice,
  setActivityBudget,
  updateProjectPlannedBudget,
} from "@/app/actions/manager/expenses";

export const fmtDate = (iso: string) => {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });
};

function isImageUrl(url: string | null) {
  if (!url) return false;
  return /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url);
}

function periodNote(p: ProjectInfo, dateIso: string): string | null {
  if (dateIso < p.startDate) {
    return `Dated before project start (${fmtDate(p.startDate)}).`;
  }
  if (dateIso > p.endDate) {
    return `Dated after project end (${fmtDate(p.endDate)}).`;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* 1. Review Modal (Direct Expense & Shared Cost, with version check)  */
/* ------------------------------------------------------------------ */

export function ReviewRecordModal({
  record,
  projects,
  activities,
  allRecords,
  currentUserId,
  onClose,
  onSuccess,
}: {
  record: UnifiedExpenseRecord;
  projects: ProjectInfo[];
  activities: ActivityBudgetInfo[];
  allRecords: UnifiedExpenseRecord[];
  currentUserId: string;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [overAck, setOverAck] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const isOwn = record.recordedById === currentUserId;
  const missingBill = record.recordKind === "direct" && !record.billUrl;

  const project = projects.find((p) => p.id === record.projectId) ?? null;
  const activity = record.activityId
    ? activities.find((a) => a.id === record.activityId) ?? null
    : null;

  // Bug 1 Fix: Compare strictly against each project's OWN limits (never org-wide pool)
  let exceedsPlanned = false;
  let exceedsFunding = false;
  let exceedsActivity = false;

  if (record.recordKind === "direct" && project) {
    const projectedSpend = project.approvedExpenses + record.amount;
    exceedsPlanned = project.budget > 0 && projectedSpend > project.budget;
    exceedsFunding = projectedSpend > project.confirmedFunding;
    if (activity && activity.allocatedBudget > 0) {
      exceedsActivity =
        activity.approvedExpenses + record.amount > activity.allocatedBudget;
    }
  } else if (record.recordKind === "shared" && record.projectShares) {
    for (const share of record.projectShares) {
      const p = projects.find((proj) => proj.id === share.projectId);
      if (!p) continue;
      const projected = p.approvedExpenses + share.amount;
      if (p.budget > 0 && projected > p.budget) exceedsPlanned = true;
      if (projected > p.confirmedFunding) exceedsFunding = true;
    }
  }

  const exceedsAny = exceedsPlanned || exceedsFunding || exceedsActivity;
  const dateNote =
    record.recordKind === "direct" && project
      ? periodNote(project, record.date)
      : null;

  const duplicate =
    record.recordKind === "direct"
      ? allRecords.find((e) => {
          if (
            e.recordKind !== "direct" ||
            e.id === record.id ||
            e.status === "Rejected" ||
            e.status === "Withdrawn"
          ) {
            return false;
          }
          const inv1 = e.invoiceRef.trim().toLowerCase();
          const inv2 = record.invoiceRef.trim().toLowerCase();
          const pay1 = e.payee.trim().toLowerCase();
          const pay2 = record.payee.trim().toLowerCase();
          if (!inv1 || !inv2 || !pay1 || !pay2) return false;
          if (inv1 === "not recorded" || pay1 === "not recorded") return false;
          return inv1 === inv2 && pay1 === pay2;
        })
      : undefined;

  function handleApprove() {
    setError("");
    if (exceedsAny && !overAck) {
      setError("Tick the overrun acknowledgement box before approving.");
      return;
    }
    startTransition(async () => {
      const res =
        record.recordKind === "direct"
          ? await approveExpense(record.id, overAck, record.version)
          : await approveSharedCost(record.id, overAck, record.version);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess(`${res.data.code} approved.`);
    });
  }

  function handleReject() {
    setError("");
    if (!rejectReason.trim()) {
      setError("Enter a rejection reason before rejecting.");
      return;
    }
    startTransition(async () => {
      const res =
        record.recordKind === "direct"
          ? await rejectExpense(record.id, rejectReason)
          : await rejectSharedCost(record.id, rejectReason);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess(`${res.data.code} rejected.`);
    });
  }

  return (
    <Modal
      title={`Review ${record.code}`}
      subtitle={`${record.recordKind === "shared" ? "Shared Cost" : "Direct Expense"} · Recorded by ${record.recordedBy} on ${fmtDate(record.date)}`}
      onClose={() => !isPending && onClose()}
      wide
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-3">
          <div>
            <span className="text-slate-500">Amount</span>
            <p className="text-sm font-bold text-slate-900">{npr(record.amount)}</p>
          </div>
          <div>
            <span className="text-slate-500">Category</span>
            <p className="font-semibold text-slate-900">{record.category}</p>
          </div>
          <div>
            <span className="text-slate-500">Project</span>
            <p className="font-semibold text-slate-900">
              {record.projectCode} · {record.projectName}
            </p>
          </div>
          {record.recordKind === "direct" ? (
            <>
              <div>
                <span className="text-slate-500">Payee / Vendor</span>
                <p className="font-semibold text-slate-900">{record.payee}</p>
              </div>
              <div>
                <span className="text-slate-500">Invoice Ref</span>
                <p className="font-semibold text-slate-900">{record.invoiceRef}</p>
              </div>
              <div>
                <span className="text-slate-500">Linked To</span>
                <p className="font-semibold text-slate-900">
                  {record.link.kind === "activity"
                    ? `${record.link.code} · ${record.link.name}`
                    : `Shared (${record.link.category})`}
                </p>
              </div>
            </>
          ) : (
            <div className="col-span-2 sm:col-span-3">
              <span className="text-slate-500">Allocation Split ({record.allocationMethod})</span>
              <div className="mt-1.5 space-y-1">
                {record.projectShares?.map((ps) => (
                  <div
                    key={ps.sharedCostId}
                    className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 border border-slate-200/70"
                  >
                    <span className="font-medium text-slate-800">
                      {ps.projectCode} · {ps.projectName}
                      {ps.activities.length > 0
                        ? ` (${ps.activities.map((a) => a.activityCode).join(", ")})`
                        : ""}
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {npr(ps.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Supporting Bill */}
        {record.recordKind === "direct" && (
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-slate-800">
                <FileText className="h-4 w-4 text-slate-500" />
                Supporting Bill: {record.billFile}
              </div>
              {record.billUrl ? (
                <a
                  href={record.billUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                >
                  Open Bill <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </div>
            {isImageUrl(record.billUrl) && record.billUrl ? (
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={record.billUrl}
                  alt={record.billFile}
                  className="max-h-56 w-full object-contain"
                />
              </div>
            ) : null}
          </div>
        )}

        {/* Warnings */}
        {isOwn && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <p>You recorded this entry yourself. Maker-checker separation requires another manager to approve it.</p>
          </div>
        )}

        {missingBill && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <p>No supporting bill is attached. Direct expenses cannot be approved without a bill.</p>
          </div>
        )}

        {dateNote && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <p>{dateNote}</p>
          </div>
        )}

        {duplicate && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              Possible duplicate invoice: <strong>{duplicate.code}</strong> uses the same payee and invoice ref.
            </p>
          </div>
        )}

        {exceedsAny && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900 space-y-2">
            <div className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <div>
                <p>Budget / Confirmed Funding Overrun Warning</p>
                <p className="font-normal text-rose-800 mt-0.5">
                  {exceedsFunding && "Projected spending exceeds this project's confirmed funding. "}
                  {exceedsPlanned && "Projected spending exceeds this project's planned budget. "}
                  {exceedsActivity && "Projected activity spending exceeds this activity's budget."}
                </p>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 font-medium text-rose-950">
              <input
                type="checkbox"
                checked={overAck}
                onChange={(e) => setOverAck(e.target.checked)}
                className="h-4 w-4 rounded border-rose-300 text-rose-600"
              />
              I acknowledge this overrun and confirm approval.
            </label>
          </div>
        )}

        {/* Rejection Input */}
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Rejection Reason (required only if rejecting)
          </label>
          <textarea
            rows={2}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explain why this entry needs revision..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
          />
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending || isOwn}
            onClick={handleReject}
            className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 font-bold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? "Saving..." : "Reject"}
          </button>
          <button
            type="button"
            disabled={isPending || isOwn || missingBill || (exceedsAny && !overAck)}
            onClick={handleApprove}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isPending ? "Approving..." : "Approve"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Record Detail Modal                                              */
/* ------------------------------------------------------------------ */

export function RecordDetailModal({
  record,
  onClose,
}: {
  record: UnifiedExpenseRecord;
  onClose: () => void;
}) {
  return (
    <Modal
      title={`${record.code} · ${record.title}`}
      subtitle={`${record.recordKind === "shared" ? "Shared Cost Allocation" : "Direct Activity Expense"} · ${record.status}`}
      onClose={onClose}
      wide
    >
      <div className="space-y-4 text-xs">
        <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">Amount</dt>
            <dd className="text-sm font-bold text-slate-900">{npr(record.amount)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Date</dt>
            <dd className="font-semibold text-slate-900">{fmtDate(record.date)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Category</dt>
            <dd className="font-semibold text-slate-900">{record.category}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Recorded By</dt>
            <dd className="font-semibold text-slate-900">
              {record.recordedBy} ({record.recordedByRole})
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Project</dt>
            <dd className="font-semibold text-slate-900">
              {record.projectCode} · {record.projectName}
            </dd>
          </div>
          {record.reviewedBy && (
            <div>
              <dt className="text-slate-500">Reviewed By</dt>
              <dd className="font-semibold text-slate-900">
                {record.reviewedBy} {record.reviewedOn ? `(${fmtDate(record.reviewedOn)})` : ""}
              </dd>
            </div>
          )}
        </dl>

        {record.description && (
          <div>
            <h4 className="font-semibold text-slate-700">Description</h4>
            <p className="mt-1 text-slate-600">{record.description}</p>
          </div>
        )}

        {record.rejectionReason && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
            <strong>Rejection Reason:</strong> {record.rejectionReason}
          </div>
        )}

        {record.projectShares && record.projectShares.length > 0 && (
          <div>
            <h4 className="font-semibold text-slate-700 mb-1.5">Project Allocation Split</h4>
            <div className="space-y-1.5">
              {record.projectShares.map((ps) => (
                <div
                  key={ps.sharedCostId}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                >
                  <span>
                    <strong>{ps.projectCode}</strong> · {ps.projectName}
                  </span>
                  <span className="font-mono font-bold text-slate-900">{npr(ps.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {record.billUrl && (
          <div className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">{record.billFile}</span>
              <a
                href={record.billUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
              >
                Open Original Bill <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            {isImageUrl(record.billUrl) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={record.billUrl}
                alt={record.billFile}
                className="mt-3 max-h-64 w-full rounded-lg object-contain bg-slate-50"
              />
            )}
          </div>
        )}

        <div className="flex justify-end border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Request Correction Modal (for Approved Direct Expenses)          */
/* ------------------------------------------------------------------ */

export function CorrectionModal({
  record,
  onClose,
  onSuccess,
}: {
  record: UnifiedExpenseRecord;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit() {
    setError("");
    if (!reason.trim()) {
      setError("Describe what needs to be reversed or corrected.");
      return;
    }
    startTransition(async () => {
      const res = await requestExpenseCorrectionNotice(record.id, reason);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess(`Correction notice sent to ${res.data.recipientName} for ${res.data.code}.`);
    });
  }

  return (
    <Modal
      title={`Request Correction · ${record.code}`}
      subtitle="Approved expenses cannot be edited directly. This notifies Finance to submit a reversal entry."
      onClose={() => !isPending && onClose()}
    >
      <div className="space-y-4 text-xs">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex justify-between">
          <span className="font-semibold text-slate-800">{record.title}</span>
          <span className="font-mono font-bold text-slate-900">{npr(record.amount)}</span>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Correction / Reversal Note *
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain the discrepancy or reversal needed..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
          />
        </div>
        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={handleSubmit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 font-bold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isPending ? "Sending..." : "Send Correction Notice"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Edit Project Planned Budget Modal (Option C)                     */
/* ------------------------------------------------------------------ */

export function ProjectPlannedBudgetModal({
  project,
  onClose,
  onSuccess,
}: {
  project: ProjectInfo;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [amount, setAmount] = useState(String(project.budget));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    setError("");
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Planned budget must be greater than 0 NPR.");
      return;
    }
    if (!reason.trim()) {
      setError("Provide a reason for the budget audit log.");
      return;
    }
    startTransition(async () => {
      const res = await updateProjectPlannedBudget(project.id, num, reason);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess(`${res.data.projectName} planned budget updated to ${npr(res.data.budget)}.`);
    });
  }

  return (
    <Modal
      title={`Edit Planned Budget · ${project.code}`}
      subtitle={project.name}
      onClose={() => !isPending && onClose()}
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div>
            <span className="text-slate-500">Current Planned</span>
            <p className="font-bold text-slate-900">{npr(project.budget)}</p>
          </div>
          <div>
            <span className="text-slate-500">Confirmed Funding</span>
            <p className="font-bold text-slate-900">{npr(project.confirmedFunding)}</p>
          </div>
          <div>
            <span className="text-slate-500">Approved Spending</span>
            <p className="font-bold text-slate-900">{npr(project.approvedExpenses)}</p>
          </div>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            New Planned Budget (NPR) *
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Must be at least {npr(Math.max(project.approvedExpenses, project.allocatedToActivities))} (approved spending & activity allocations).
          </p>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Reason for Change (recorded in Audit Log) *
          </label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Revised scope per donor amendment"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
          />
        </div>
        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={handleSave}
            className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isPending ? "Saving..." : "Save Planned Budget"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Set / Adjust Activity Budget Modal                               */
/* ------------------------------------------------------------------ */

export function ActivityBudgetModal({
  activity,
  project,
  onClose,
  onSuccess,
}: {
  activity: ActivityBudgetInfo;
  project?: ProjectInfo;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const isAdjust = activity.allocatedBudget > 0;
  const [amount, setAmount] = useState(
    isAdjust ? String(activity.allocatedBudget) : ""
  );
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const maxForActivity = project
    ? Math.max(0, project.budget - (project.allocatedToActivities - activity.allocatedBudget))
    : undefined;

  function handleSave() {
    setError("");
    const num = Number(amount);
    if (!Number.isFinite(num) || num < 0) {
      setError("Activity budget cannot be negative.");
      return;
    }
    if (isAdjust && !reason.trim()) {
      setError("Provide a reason for adjusting this activity budget.");
      return;
    }
    startTransition(async () => {
      const res = await setActivityBudget(activity.id, num, reason);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess(`${activity.code} budget updated to ${npr(res.data.allocatedBudget)}.`);
    });
  }

  return (
    <Modal
      title={`${isAdjust ? "Adjust" : "Set"} Activity Budget · ${activity.code}`}
      subtitle={`${activity.title} (${activity.projectCode})`}
      onClose={() => !isPending && onClose()}
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div>
            <span className="text-slate-500">Current Budget</span>
            <p className="font-bold text-slate-900">{npr(activity.allocatedBudget)}</p>
          </div>
          <div>
            <span className="text-slate-500">Approved Spent</span>
            <p className="font-bold text-slate-900">{npr(activity.approvedExpenses)}</p>
          </div>
          {maxForActivity !== undefined && (
            <div>
              <span className="text-slate-500">Max Allowed</span>
              <p className="font-bold text-slate-900">{npr(maxForActivity)}</p>
            </div>
          )}
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Activity Budget (NPR) *
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Reason {isAdjust ? "*" : "(Optional)"}
          </label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for setting or adjusting this activity budget..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
          />
        </div>
        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={handleSave}
            className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isPending ? "Saving..." : "Save Activity Budget"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
