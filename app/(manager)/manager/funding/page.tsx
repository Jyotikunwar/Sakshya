"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  Coins,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Search,
  RotateCcw,
  X,
  Check,
  FolderKanban,
  Building2,
  FileText,
  CreditCard,
  ArrowRight,
  Pencil,
  Trash2,
  ExternalLink,
  MessageSquare,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import StatCard from "@/components/StatCard";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import { npr as formatNPR } from "@/lib/format";
import { computeRemainingCash } from "@/lib/metrics";
import {
  addFunding,
  deleteFunding,
  getFundingPageData,
  replyToDisputedFunding,
  updateFunding,
  uploadManagerFundingProof,
} from "@/app/actions/manager/funding";
import type {
  FundingConfirmationStatus,
  FundingDonorOption,
  FundingPageData,
  FundingProjectOption,
  FundingRecord,
  NewFundingInput,
  PaymentMethod,
} from "@/app/actions/manager/funding";

const PAYMENT_METHODS: PaymentMethod[] = [
  "Bank Transfer",
  "Cheque Deposit",
  "Digital Wallet",
  "Direct Cash",
];

/* ------------------------------------------------------------------ */
/* Styles & helpers                                                    */
/* ------------------------------------------------------------------ */

const statusStyles: Record<
  FundingConfirmationStatus,
  { badge: string; dot: string; label: string }
> = {
  Confirmed: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
    label: "Confirmed",
  },
  Waiting: {
    badge: "bg-amber-50 text-amber-700 border-amber-200/60",
    dot: "bg-amber-500",
    label: "Waiting",
  },
  Disputed: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/60",
    dot: "bg-rose-500",
    label: "Disputed",
  },
  Withdrawn: {
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
    label: "Withdrawn",
  },
};

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";
const labelCls = "text-xs font-bold text-slate-700 uppercase tracking-wide";
const selectCls =
  "rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer";

// yyyy-mm-dd in the user's local time (for <input type="date">)
const todayLocal = () => new Date().toLocaleDateString("en-CA");

/* ------------------------------------------------------------------ */
/* Accessible Modal Shell                                             */
/* ------------------------------------------------------------------ */

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Modal({
  title,
  subtitle,
  eyebrow,
  icon,
  onClose,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  icon?: ReactNode;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus();
  }, []);

  function handleKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
    ).filter((el) => !el.hasAttribute("disabled"));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`flex max-h-[90vh] w-full ${
          wide ? "max-w-xl" : "max-w-lg"
        } flex-col rounded-2xl bg-white shadow-2xl outline-none`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon}
            <div className="min-w-0">
              {eyebrow && (
                <span className="text-xs font-bold text-blue-600">{eyebrow}</span>
              )}
              <h3 id={titleId} className="text-base font-bold text-slate-900">
                {title}
              </h3>
              {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const iconBox = (bg: string, fg: string, icon: ReactNode) => (
  <span
    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${bg} ${fg}`}
  >
    {icon}
  </span>
);

/* ------------------------------------------------------------------ */
/* Modal 1: Add / Edit Funding Form                                   */
/* ------------------------------------------------------------------ */

function FundingFormModal({
  projects,
  donors,
  initialRecord,
  onClose,
  onSave,
}: {
  projects: FundingProjectOption[];
  donors: FundingDonorOption[];
  initialRecord?: FundingRecord | null;
  onClose: () => void;
  // returns an error message, or null when saved
  onSave: (input: NewFundingInput) => Promise<string | null>;
}) {
  const isEditing = Boolean(initialRecord);
  const initialEmailLower = initialRecord?.donorEmail.toLowerCase() ?? "";
  const [projectId, setProjectId] = useState(
    initialRecord?.projectId ?? projects[0]?.id ?? ""
  );
  const [selectedDonorEmail, setSelectedDonorEmail] = useState(
    donors.some((d) => d.email === initialEmailLower) ? initialEmailLower : ""
  );
  const [donorName, setDonorName] = useState(initialRecord?.donorName ?? "");
  const [donorEmail, setDonorEmail] = useState(initialRecord?.donorEmail ?? "");
  const [amount, setAmount] = useState(
    initialRecord ? String(initialRecord.amount) : ""
  );
  const [dateReceived, setDateReceived] = useState(
    initialRecord?.dateReceivedIso ?? todayLocal()
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialRecord?.paymentMethod ?? "Bank Transfer"
  );
  const [paymentReference, setPaymentReference] = useState(
    initialRecord?.paymentReference ?? ""
  );
  const [paymentProofFileName, setPaymentProofFileName] = useState(
    initialRecord?.paymentProofFileName ?? ""
  );
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [notes, setNotes] = useState(initialRecord?.notes ?? "");
  const [managerReply, setManagerReply] = useState(
    initialRecord?.managerReply ?? ""
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const numAmount = Number(amount);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!projectId) return setError("Please select a project.");
    if (!donorName.trim()) return setError("Donor name is required.");
    if (!donorEmail.trim()) return setError("Donor email is required.");
    if (!(numAmount > 0)) return setError("Amount received must be greater than 0.");
    if (!dateReceived) return setError("Date received is required.");

    setError("");
    setSaving(true);

    let uploadedProofUri: string | undefined;
    let finalProofName = paymentProofFileName.trim();

    if (proofFile) {
      const fd = new FormData();
      fd.append("proofFile", proofFile);
      const up = await uploadManagerFundingProof(fd);
      if (!up.ok) {
        setSaving(false);
        setError(up.error);
        return;
      }
      uploadedProofUri = up.uri;
      finalProofName = up.fileName;
    }

    const message = await onSave({
      projectId,
      donorName: donorName.trim(),
      donorEmail: donorEmail.trim(),
      amount: numAmount,
      dateReceived,
      paymentMethod,
      paymentReference: paymentReference.trim(),
      paymentProofFileName: finalProofName,
      ...(uploadedProofUri ? { paymentProofUrl: uploadedProofUri } : {}),
      notes: notes.trim(),
      ...(initialRecord?.status === "Disputed" && managerReply.trim()
        ? { managerReply: managerReply.trim() }
        : {}),
    });
    setSaving(false);
    if (message) setError(message);
  }

  return (
    <Modal
      wide
      eyebrow={
        initialRecord
          ? initialRecord.trancheLabel
            ? `${initialRecord.code} · ${initialRecord.trancheLabel}`
            : initialRecord.code
          : undefined
      }
      title={isEditing ? "Edit Funding" : "Add Funding"}
      subtitle={
        isEditing
          ? "Update details before the donor confirms this payment"
          : "Fill in the details after receiving payment from the donor"
      }
      icon={iconBox(
        "bg-blue-50",
        "text-blue-600",
        isEditing ? <Pencil className="h-4 w-4" /> : <Coins className="h-4 w-4" />
      )}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
        {/* Project Selection */}
        <div>
          <label className="block">
            <span className={labelCls}>
              Select Project <span className="text-rose-500">*</span>
            </span>
            <select
              required
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className={`${inputCls} cursor-pointer`}
            >
              {projects.length === 0 && <option value="">No projects yet</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Registered Donor Quick-Select */}
        {donors.length > 0 && (
          <div>
            <label className="block">
              <span className={labelCls}>Registered Donor (Quick Select)</span>
              <select
                value={selectedDonorEmail}
                onChange={(e) => {
                  const chosenEmail = e.target.value;
                  setSelectedDonorEmail(chosenEmail);
                  const found = donors.find((d) => d.email === chosenEmail);
                  if (found) {
                    setError("");
                    setDonorName(found.name);
                    setDonorEmail(found.email);
                  }
                }}
                className={`${inputCls} cursor-pointer`}
              >
                <option value="">Choose a registered donor or type below...</option>
                {donors.map((d) => (
                  <option key={d.email} value={d.email}>
                    {d.name} ({d.email})
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Use the donor&apos;s exact login email so this funding appears on their Donor
                Confirmations page for approval or rejection.
              </span>
            </label>
          </div>
        )}

        {/* Donor Name & Email */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block">
              <span className={labelCls}>
                Donor Name <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                placeholder="e.g. Sita Foundation"
                value={donorName}
                onChange={(e) => {
                  setError("");
                  setDonorName(e.target.value);
                }}
                className={inputCls}
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className={labelCls}>
                Donor Email <span className="text-rose-500">*</span>
              </span>
              <input
                type="email"
                required
                placeholder="e.g. contact@sitafoundation.org"
                value={donorEmail}
                onChange={(e) => {
                  setError("");
                  setDonorEmail(e.target.value);
                }}
                className={inputCls}
              />
            </label>
          </div>
        </div>

        {/* Amount & Date Received */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block">
              <span className={labelCls}>
                Amount Received (NPR) <span className="text-rose-500">*</span>
              </span>
              <input
                type="number"
                required
                min="1"
                step="any"
                placeholder="e.g. 500000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={inputCls}
              />
              {numAmount > 0 && (
                <span className="text-[11px] font-semibold text-emerald-600 mt-1 block">
                  {formatNPR(numAmount)}
                </span>
              )}
            </label>
          </div>

          <div>
            <label className="block">
              <span className={labelCls}>
                Date Received <span className="text-rose-500">*</span>
              </span>
              <input
                type="date"
                required
                max={todayLocal()}
                value={dateReceived}
                onChange={(e) => setDateReceived(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
        </div>

        {/* Payment Method & Reference */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block">
              <span className={labelCls}>Payment Method</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className={`${inputCls} cursor-pointer`}
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <label className="block">
              <span className={labelCls}>Payment Reference (Optional)</span>
              <input
                type="text"
                placeholder="e.g. NABIL-TRF-99214 or Cheque #"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
        </div>

        {/* Payment Proof */}
        <div>
          <label className="block">
            <span className={labelCls}>Payment Proof (Optional)</span>
            <input
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) {
                  setProofFile(picked);
                  setPaymentProofFileName(picked.name);
                }
              }}
              className={`${inputCls} cursor-pointer text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700`}
            />
            <input
              type="text"
              placeholder="Or enter receipt/bank slip name (e.g. Nabil_Bank_Slip_500k.pdf)"
              value={paymentProofFileName}
              onChange={(e) => setPaymentProofFileName(e.target.value)}
              className={`${inputCls} mt-2`}
            />
          </label>
        </div>

        {/* Reply to Donor Dispute (when fixing a disputed entry) */}
        {initialRecord?.status === "Disputed" && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-2">
            <p className="text-xs font-bold text-rose-800">
              Donor Disputed: &quot;{initialRecord.donorResponseText}&quot;
            </p>
            <label className="block">
              <span className={labelCls}>Clarification / Reply to Donor (Optional)</span>
              <textarea
                rows={2}
                placeholder="Explain what was corrected before resending for donor confirmation..."
                value={managerReply}
                onChange={(e) => setManagerReply(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
        )}

        {/* Notes */}
        <div>
          <label className="block">
            <span className={labelCls}>Notes (Optional)</span>
            <textarea
              rows={2}
              placeholder="Add any remarks or details for records..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Check className="h-4 w-4" />
            {saving ? "Saving..." : isEditing ? "Save Changes" : "Save Funding"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Modal 2: View Details Modal                                        */
/* ------------------------------------------------------------------ */

function ViewFundingDetailsModal({
  record,
  onClose,
  onEdit,
  onDelete,
  onReplyDispute,
}: {
  record: FundingRecord;
  onClose: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onReplyDispute?: (reply: string) => Promise<string | null>;
}) {
  const st = statusStyles[record.status];
  const canModify = record.status !== "Confirmed";
  const [replyText, setReplyText] = useState(record.managerReply ?? "");
  const [sendingReply, setSendingReply] = useState(false);
  const [replyErr, setReplyErr] = useState("");
  const [replySent, setReplySent] = useState(false);

  async function submitReply() {
    if (!onReplyDispute || !replyText.trim() || sendingReply) return;
    setReplyErr("");
    setSendingReply(true);
    const err = await onReplyDispute(replyText.trim());
    setSendingReply(false);
    if (err) {
      setReplyErr(err);
    } else {
      setReplySent(true);
    }
  }

  return (
    <Modal
      wide
      eyebrow={record.trancheLabel ? `${record.code} · ${record.trancheLabel}` : record.code}
      title={record.donorName}
      subtitle={record.projectName}
      icon={iconBox("bg-blue-50", "text-blue-600", <Building2 className="h-4 w-4" />)}
      onClose={onClose}
    >
      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-sm">
        {/* Amount & Status Highlights */}
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div>
            <span className="text-xs font-medium text-slate-400">Amount Added</span>
            <p className="text-xl font-extrabold text-slate-900">{formatNPR(record.amount)}</p>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
              {st.label}
            </span>
            <span className="text-[11px] text-slate-500">
              {record.status === "Confirmed"
                ? `Confirmed: ${record.confirmationDate ?? "-"}`
                : record.status === "Waiting"
                ? "Not received yet"
                : record.status === "Disputed"
                ? "Donor reported an issue"
                : "Funding withdrawn"}
            </span>
          </div>
        </div>

        {/* Details Definition List */}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 text-xs">
          <div>
            <dt className="text-slate-400">Funding ID</dt>
            <dd className="font-mono font-bold text-blue-600 mt-0.5">{record.code}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Donor Name</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.donorName}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Project Name</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.projectName}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Date Received</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.dateReceived}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Payment Method</dt>
            <dd className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
              <CreditCard className="h-3.5 w-3.5 text-slate-400" />
              {record.paymentMethod}
            </dd>
          </div>

          <div>
            <dt className="text-slate-400">Payment Reference</dt>
            <dd className="font-mono font-semibold text-slate-700 mt-0.5">
              {record.paymentReference || "N/A"}
            </dd>
          </div>

          <div>
            <dt className="text-slate-400">Added By</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.addedBy}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Donor Email</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.donorEmail || "N/A"}</dd>
          </div>
        </dl>

        {/* Donor Response & Issue Box */}
        {record.status === "Disputed" && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-rose-800 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4" />
                Donor Response: Issue Reported
              </p>
              <p className="mt-1 text-xs text-rose-900 font-medium">
                &quot;{record.donorResponseText}&quot;
              </p>
              {record.notes && <p className="mt-1 text-xs text-rose-700">{record.notes}</p>}
            </div>

            {onReplyDispute && (
              <div className="border-t border-rose-200/80 pt-3 space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wide text-rose-800">
                  Reply / Clarification to Donor
                </label>
                <textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => {
                    setReplyText(e.target.value);
                    setReplySent(false);
                  }}
                  placeholder="Write a clarification for the donor, or use Edit below to fix and resend..."
                  className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500"
                />
                {replyErr && <p className="text-[11px] font-semibold text-rose-700">{replyErr}</p>}
                {replySent && (
                  <p className="text-[11px] font-semibold text-emerald-700">
                    Reply sent to donor and saved.
                  </p>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={sendingReply || !replyText.trim()}
                    onClick={submitReply}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    {sendingReply ? "Sending..." : record.managerReply ? "Update Reply" : "Send Reply"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {record.status === "Confirmed" && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <p className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Confirmed by Donor on {record.confirmationDate ?? "-"}
            </p>
            <p className="mt-1 text-xs text-emerald-900">
              The donor verified this payment record and confirmed the amount matches their transfer.
            </p>
          </div>
        )}

        {record.status === "Waiting" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
            <p className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-amber-600" />
              Waiting for Donor Confirmation
            </p>
            <p className="mt-1 text-xs text-amber-900">
              The record will change to Confirmed once the donor logs in to their dashboard and confirms the amount.
            </p>
          </div>
        )}

        {/* Notes (non-disputed) */}
        {record.notes && record.status !== "Disputed" && (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
            <p className="font-bold text-slate-700">Notes</p>
            <p className="mt-1 text-slate-600">{record.notes}</p>
          </div>
        )}

        {/* Payment Proof */}
        {(record.paymentProofFileName || record.paymentProofUrl) && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <FileText className="h-4 w-4" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="truncate text-xs font-bold text-slate-900">
                  {record.paymentProofFileName || "Payment proof"}
                </span>
                <span className="text-[11px] text-slate-400">
                  Payment proof / bank deposit slip
                </span>
              </div>
            </div>
            {record.paymentProofUrl && (
              <a
                href={record.paymentProofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-slate-50"
              >
                <span>Open proof</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}

        {/* Important Explanation Note */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-500 leading-relaxed">
          <strong className="text-slate-700">Important Note:</strong> Donor confirmation verifies that the donor agreed to the amount added. Independent proof of money in the bank is verified via the uploaded receipt or bank slip.
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 p-4">
        <div className="flex items-center gap-2">
          {canModify && onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
          )}
          {canModify && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Modal 3: Delete Confirmation Modal                                 */
/* ------------------------------------------------------------------ */

function DeleteFundingModal({
  record,
  onClose,
  onConfirm,
}: {
  record: FundingRecord;
  onClose: () => void;
  onConfirm: () => Promise<string | null>;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleConfirm() {
    if (deleting) return;
    setError("");
    setDeleting(true);
    const err = await onConfirm();
    setDeleting(false);
    if (err) setError(err);
  }

  return (
    <Modal
      eyebrow={record.trancheLabel ? `${record.code} · ${record.trancheLabel}` : record.code}
      title="Delete Funding Record?"
      subtitle="This action cannot be undone"
      icon={iconBox("bg-rose-50", "text-rose-600", <Trash2 className="h-4 w-4" />)}
      onClose={onClose}
    >
      <div className="p-6 flex flex-col gap-4 text-sm">
        <p className="text-slate-600">
          Are you sure you want to delete{" "}
          <span className="font-semibold text-slate-900">{record.code}</span> (
          <span className="font-semibold text-slate-900">{formatNPR(record.amount)}</span>{" "}
          from <span className="font-semibold text-slate-900">{record.donorName}</span> for{" "}
          <span className="font-semibold text-slate-900">{record.projectName}</span>)?
        </p>
        <p className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
          This funding has not been confirmed by the donor yet. Deleting it will permanently
          remove the entry from Manager Funding and Donor Confirmations.
        </p>
        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleting ? "Deleting..." : "Delete Funding"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Page Content                                                       */
/* ------------------------------------------------------------------ */

function FundingContent({ initial }: { initial: FundingPageData }) {
  const statusFilterId = useId();
  const projectFilterId = useId();

  const [records, setRecords] = useState<FundingRecord[]>(initial.records);
  const [donors, setDonors] = useState<FundingDonorOption[]>(initial.donors);
  const [approvedExpenses, setApprovedExpenses] = useState<number>(
    initial.approvedExpenses
  );
  const projects = initial.projects;

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<
    "All" | FundingConfirmationStatus
  >("All");
  const [selectedProject, setSelectedProject] = useState("All");

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<FundingRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<FundingRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<FundingRecord | null>(null);

  // Summary (withdrawn funding total ma ginindaina)
  const sumBy = (status: FundingConfirmationStatus) =>
    records.filter((r) => r.status === status).reduce((s, r) => s + r.amount, 0);

  const confirmedTotal = useMemo(() => sumBy("Confirmed"), [records]); // eslint-disable-line react-hooks/exhaustive-deps
  const waitingTotal = useMemo(() => sumBy("Waiting"), [records]); // eslint-disable-line react-hooks/exhaustive-deps
  const disputedTotal = useMemo(() => sumBy("Disputed"), [records]); // eslint-disable-line react-hooks/exhaustive-deps
  const totalMoneyAdded = confirmedTotal + waitingTotal + disputedTotal;
  const remainingCash = computeRemainingCash(confirmedTotal, approvedExpenses);

  // Filtered rows
  const query = searchQuery.trim().toLowerCase();
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const matchesSearch =
        query === "" ||
        r.donorName.toLowerCase().includes(query) ||
        r.code.toLowerCase().includes(query) ||
        r.projectName.toLowerCase().includes(query) ||
        r.paymentMethod.toLowerCase().includes(query);

      const matchesStatus = selectedStatus === "All" || r.status === selectedStatus;
      const matchesProject = selectedProject === "All" || r.projectId === selectedProject;

      return matchesSearch && matchesStatus && matchesProject;
    });
  }, [records, query, selectedStatus, selectedProject]);

  async function refreshFundingData() {
    const fresh = await getFundingPageData();
    setRecords(fresh.records);
    setDonors(fresh.donors);
    setApprovedExpenses(fresh.approvedExpenses);
  }

  async function handleSaveFunding(input: NewFundingInput): Promise<string | null> {
    try {
      const result = await addFunding(input);
      if (!result.ok) return result.error;
      await refreshFundingData();
      setIsAddModalOpen(false);
      return null;
    } catch {
      return "Could not save the funding record. Please try again.";
    }
  }

  async function handleUpdateFunding(input: NewFundingInput): Promise<string | null> {
    if (!editingRecord) return "No funding record selected.";
    try {
      const result = await updateFunding(editingRecord.id, input);
      if (!result.ok) return result.error;
      await refreshFundingData();
      setEditingRecord(null);
      return null;
    } catch {
      return "Could not update the funding record. Please try again.";
    }
  }

  async function handleDeleteFunding(): Promise<string | null> {
    if (!deletingRecord) return "No funding record selected.";
    try {
      const result = await deleteFunding(deletingRecord.id);
      if (!result.ok) return result.error;
      await refreshFundingData();
      setDeletingRecord(null);
      return null;
    } catch {
      return "Could not delete the funding record. Please try again.";
    }
  }

  return (
    <>
      <ManagerTopBar
        title="Funding"
        subtitle="Manage donor payments and track confirmations"
        searchPlaceholder="Search funding records by donor, ID, project..."
        onSearch={setSearchQuery}
        managerName={initial.currentUser.name}
        managerRole={initial.currentUser.role}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* 1. Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Money Added"
            value={formatNPR(totalMoneyAdded)}
            note="All funding records"
            icon={<Coins className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="Confirmed by Donors"
            value={formatNPR(confirmedTotal)}
            note={`Remaining cash: ${formatNPR(remainingCash)}`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Waiting for Confirmation"
            value={formatNPR(waitingTotal)}
            note="Donors have not responded yet"
            icon={<Clock className="h-5 w-5" />}
            tone="amber"
            highlight={waitingTotal > 0}
          />
          <StatCard
            label="Disputed Records"
            value={formatNPR(disputedTotal)}
            note="Donors reported an issue"
            icon={<AlertTriangle className="h-5 w-5" />}
            tone="rose"
            danger={disputedTotal > 0}
          />
        </div>

        {/* 2. Search, Filters & Action Toolbar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1 sm:max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search records by donor, ID, project..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor={statusFilterId} className="text-xs font-semibold text-slate-500">
                Status:
              </label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) =>
                  setSelectedStatus(e.target.value as "All" | FundingConfirmationStatus)
                }
                className={selectCls}
              >
                <option value="All">All Statuses</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Waiting">Waiting</option>
                <option value="Disputed">Disputed</option>
                <option value="Withdrawn">Withdrawn</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor={projectFilterId} className="text-xs font-semibold text-slate-500">
                Project:
              </label>
              <select
                id={projectFilterId}
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className={`${selectCls} max-w-[200px] truncate`}
              >
                <option value="All">All Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {(searchQuery || selectedStatus !== "All" || selectedProject !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("All");
                  setSelectedProject("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Funding
          </button>
        </div>

        {/* 3. Section Title & List */}
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-base font-bold text-slate-900">Funding Records</h2>
            <p className="text-xs text-slate-500">
              Showing {filteredRecords.length} of {records.length} records
            </p>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-slate-500 shadow-xs">
            <Coins className="mx-auto h-8 w-8 text-slate-300 mb-2" />
            <p className="font-medium text-slate-700">
              {records.length === 0 ? "No funding recorded yet" : "No funding records found"}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {records.length === 0
                ? "Use “Add Funding” after you receive a payment from a donor."
                : "Try adjusting your filters or search terms."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredRecords.map((rec) => {
              const st = statusStyles[rec.status];

              return (
                <div
                  key={rec.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md"
                >
                  <div className="flex flex-col gap-3.5">
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <span className="font-mono text-xs font-bold text-blue-600">
                        {rec.code}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${st.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                        {st.label}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900">{rec.donorName}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <FolderKanban className="h-3 w-3 text-slate-400 shrink-0" />
                        <span className="truncate">{rec.projectName}</span>
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-slate-900">
                          {formatNPR(rec.amount)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Added on: {rec.dateReceived}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-100 p-2.5 bg-white text-xs">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase">
                        <span>
                          {rec.status === "Confirmed"
                            ? "Confirmed by donor"
                            : rec.status === "Waiting"
                            ? "Donor confirmation"
                            : "Donor response"}
                        </span>
                      </div>
                      <p
                        className={`font-semibold text-xs mt-0.5 ${
                          rec.status === "Confirmed"
                            ? "text-emerald-700"
                            : rec.status === "Waiting"
                            ? "text-amber-700"
                            : rec.status === "Disputed"
                            ? "text-rose-700"
                            : "text-slate-600"
                        }`}
                      >
                        {rec.status === "Confirmed"
                          ? rec.confirmationDate || "Confirmed"
                          : rec.donorResponseText || "Not received yet"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 mt-4">
                    <div className="flex items-center gap-1.5">
                      {rec.status !== "Confirmed" && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingRecord(rec)}
                            aria-label={`Edit ${rec.code}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingRecord(rec)}
                            aria-label={`Delete ${rec.code}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingRecord(rec)}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-600 hover:text-white transition cursor-pointer"
                    >
                      View Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {(isAddModalOpen || editingRecord) && (
        <FundingFormModal
          key={editingRecord?.id ?? "new"}
          projects={projects}
          donors={donors}
          initialRecord={editingRecord}
          onClose={() => {
            setIsAddModalOpen(false);
            setEditingRecord(null);
          }}
          onSave={editingRecord ? handleUpdateFunding : handleSaveFunding}
        />
      )}

      {viewingRecord && (
        <ViewFundingDetailsModal
          record={viewingRecord}
          onClose={() => setViewingRecord(null)}
          onEdit={() => {
            const target = viewingRecord;
            setViewingRecord(null);
            setEditingRecord(target);
          }}
          onDelete={() => {
            const target = viewingRecord;
            setViewingRecord(null);
            setDeletingRecord(target);
          }}
          onReplyDispute={async (reply) => {
            try {
              const res = await replyToDisputedFunding(viewingRecord.id, reply);
              if (!res.ok) return res.error;
              await refreshFundingData();
              setViewingRecord((prev) =>
                prev && prev.id === viewingRecord.id
                  ? { ...prev, managerReply: res.record.managerReply, managerRepliedAt: res.record.managerRepliedAt }
                  : prev
              );
              return null;
            } catch {
              return "Could not send reply. Please try again.";
            }
          }}
        />
      )}

      {deletingRecord && (
        <DeleteFundingModal
          record={deletingRecord}
          onClose={() => setDeletingRecord(null)}
          onConfirm={handleDeleteFunding}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Page: loads data from the server action                            */
/* ------------------------------------------------------------------ */

export default function FundingPage() {
  const [data, setData] = useState<FundingPageData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getFundingPageData()
      .then(setData)
      .catch(() =>
        setError(
          "Could not load funding records. Make sure you are logged in as a manager linked to an organization."
        )
      );
  }, []);

  if (data) return <FundingContent initial={data} />;

  return (
    <>
      <ManagerTopBar
        title="Funding"
        subtitle="Manage donor payments and track confirmations"
        searchPlaceholder="Search funding records by donor, ID, project..."
        onSearch={() => {}}
      />
      <main className="p-6 sm:p-8">
        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
          >
            {error}
          </div>
        ) : (
          <PortalPageSkeleton />
        )}
      </main>
    </>
  );
}