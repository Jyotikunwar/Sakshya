"use client";

// Donor: Funding Confirmations.
// The Project Manager records funding. The donor confirms it or disputes it here.
// Everything this page needs is in this one file (types, sample data, helpers, modal).
//
// Rules (BRD):
// - A donor cannot create or edit funding. Only Confirm or Dispute (RU-6).
// - Funding counts only after the donor confirms it (RU-5).
// - A confirmed entry is locked. A mistake is fixed with a NEW entry that must be confirmed again (RU-7).
// - "Confirmed" means the donor agrees with the amount. It does not mean the bank transfer was verified.

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { Clock, CheckCircle2, AlertCircle, ListChecks, Eye, FileText, Check, X } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

type FundingStatus = "Pending" | "Confirmed" | "Disputed";

type Funding = {
  id: string;
  projectId: string;
  label: string; // e.g. "Tranche 1"
  reference: string;
  amount: number; // NPR
  date: string; // ISO date the Project Manager recorded it
  recordedBy: string;
  recordedByRole: string;
  proof: { name: string; fileSize: string; type: "PDF" | "Images" };
  status: FundingStatus;
  respondedAt?: string; // ISO date the donor confirmed or disputed
  myComment?: string; // the donor's reason when disputing
};

/* ------------------------------------------------------------------ */
/* Sample data. TODO: replace with API data (same shapes).              */
/* The API must return only this donor's funding, for projects the      */
/* donor is linked to. Same numbers as the Donor Dashboard.             */
/* ------------------------------------------------------------------ */

const PROJECT_NAMES: Record<string, string> = {
  "PRJ-001": "Rural Student Digital Literacy",
  "PRJ-004": "Karnali Safe Drinking Water Initiative",
};

const initialFunding: Funding[] = [
  {
    id: "f-1", projectId: "PRJ-001", label: "Tranche 1", reference: "Grant agreement, first release", amount: 600000,
    date: "2026-01-20", recordedBy: "Sita Sharma", recordedByRole: "Project Manager",
    proof: { name: "Bank_Slip_Tranche1.pdf", fileSize: "0.9 MB", type: "PDF" },
    status: "Confirmed", respondedAt: "2026-01-22",
  },
  {
    id: "f-2", projectId: "PRJ-001", label: "Tranche 2", reference: "Grant agreement, second release", amount: 400000,
    date: "2026-03-18", recordedBy: "Sita Sharma", recordedByRole: "Project Manager",
    proof: { name: "Bank_Slip_Tranche2.pdf", fileSize: "1.1 MB", type: "PDF" },
    status: "Confirmed", respondedAt: "2026-03-20",
  },
  {
    id: "f-3", projectId: "PRJ-001", label: "Tranche 3", reference: "Grant agreement, third release", amount: 200000,
    date: "2026-07-20", recordedBy: "Sita Sharma", recordedByRole: "Project Manager",
    proof: { name: "Bank_Slip_Tranche3.pdf", fileSize: "1.0 MB", type: "PDF" },
    status: "Pending",
  },
  {
    id: "f-4", projectId: "PRJ-004", label: "Tranche 1", reference: "Water programme, first release", amount: 500000,
    date: "2025-11-18", recordedBy: "Sita Sharma", recordedByRole: "Project Manager",
    proof: { name: "Transfer_Advice_Nov2025.pdf", fileSize: "0.7 MB", type: "PDF" },
    status: "Confirmed", respondedAt: "2025-11-20",
  },
  {
    id: "f-5", projectId: "PRJ-004", label: "Tranche 2", reference: "Water programme, second release", amount: 300000,
    date: "2026-06-03", recordedBy: "Sita Sharma", recordedByRole: "Project Manager",
    proof: { name: "Transfer_Advice_Jun2026.jpg", fileSize: "2.3 MB", type: "Images" },
    status: "Disputed", respondedAt: "2026-06-10",
    myComment: "Our bank record shows NPR 2,95,000 after transfer charges.",
  },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

// Dates are ISO strings and only formatted for display. TODO: show Bikram Sambat for Nepali.
const parseISO = (iso: string) => new Date(`${iso}T00:00:00`);
const formatDate = (iso: string) =>
  parseISO(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function toISO(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
// Do not call while rendering (Next.js prerenders pages). It is called once after mount below.
const todayISO = () => toISO(new Date());
const daysBetween = (fromIso: string, toIso: string) =>
  Math.round((parseISO(toIso).getTime() - parseISO(fromIso).getTime()) / 86_400_000);

// Lakh/crore grouping, e.g. 600000 -> NPR 6,00,000
const formatNPR = (n: number) =>
  `NPR ${n.toLocaleString("en-IN", { maximumFractionDigits: n < 100 ? 2 : 0 })}`;

const sumAmount = (list: Funding[]) => list.reduce((s, f) => s + f.amount, 0);
const projectNameOf = (id: string) => PROJECT_NAMES[id] ?? id;

const statusStyles: Record<FundingStatus, { badge: string; dot: string; label: string }> = {
  Pending: { badge: "bg-amber-50 text-amber-700 border-amber-200/60", dot: "bg-amber-500", label: "Waiting for my confirmation" },
  Confirmed: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60", dot: "bg-emerald-500", label: "Confirmed by me" },
  Disputed: { badge: "bg-rose-50 text-rose-700 border-rose-200/60", dot: "bg-rose-500", label: "Disputed by me" },
};

const selectCls =
  "rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer";

// Waiting entries first (oldest first), then decided ones (newest decision first).
function compareFunding(a: Funding, b: Funding) {
  if (a.status === "Pending" && b.status !== "Pending") return -1;
  if (a.status !== "Pending" && b.status === "Pending") return 1;
  if (a.status === "Pending") return a.date.localeCompare(b.date);
  return (b.respondedAt ?? "").localeCompare(a.respondedAt ?? "");
}

/* ------------------------------------------------------------------ */
/* Modal shell (Esc closes, Tab stays inside, focus returns)            */
/* ------------------------------------------------------------------ */

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Modal({
  title,
  eyebrow,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  onClose: () => void;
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
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => !el.hasAttribute("disabled")
    );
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
        className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="min-w-0">
            {eyebrow && <span className="text-xs font-bold text-blue-600">{eyebrow}</span>}
            <h3 id={titleId} className="text-base font-bold text-slate-900">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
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

/* ------------------------------------------------------------------ */
/* Review modal: details + Confirm / Dispute                           */
/* ------------------------------------------------------------------ */

type Stage = "idle" | "confirming" | "disputing";

function ReviewModal({
  funding: f,
  today,
  onClose,
  onConfirm,
  onDispute,
}: {
  funding: Funding;
  today: string;
  onClose: () => void;
  onConfirm: () => void;
  onDispute: (comment: string) => void;
}) {
  const [stage, setStage] = useState<Stage>("idle");
  const [comment, setComment] = useState("");
  const st = statusStyles[f.status];
  const waiting = Math.max(daysBetween(f.date, today), 0);

  return (
    <Modal
      eyebrow={f.label}
      title={projectNameOf(f.projectId)}
      subtitle={`Funding recorded by ${f.recordedBy}`}
      onClose={onClose}
    >
      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-sm">
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div>
            <span className="text-xs font-medium text-slate-400">Amount recorded</span>
            <p className="text-xl font-bold text-slate-900">{formatNPR(f.amount)}</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
            {st.label}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
          <div>
            <dt className="text-slate-400">Project</dt>
            <dd className="font-semibold text-slate-900">{projectNameOf(f.projectId)}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Tranche</dt>
            <dd className="font-semibold text-slate-900">{f.label}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Reference</dt>
            <dd className="font-semibold text-slate-900">{f.reference}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Recorded on</dt>
            <dd className="font-semibold text-slate-900">{formatDate(f.date)}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Recorded by</dt>
            <dd className="font-semibold text-slate-900">
              {f.recordedBy}, {f.recordedByRole}
            </dd>
          </div>
        </dl>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <FileText className="h-4 w-4" />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-xs font-bold text-slate-900">{f.proof.name}</span>
            <span className="text-[11px] text-slate-400">Proof attached by the organization · {f.proof.fileSize}</span>
          </div>
        </div>

        {f.status === "Confirmed" && (
          <p className="text-xs text-slate-500">
            You confirmed this on {f.respondedAt ? formatDate(f.respondedAt) : ""}. Confirmed entries are locked. If
            something is wrong, ask the organization to record a new entry.
          </p>
        )}

        {f.status === "Disputed" && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-rose-800">You disputed this</p>
            {f.myComment && <p className="mt-1 text-xs text-rose-900">Your comment: {f.myComment}</p>}
            <p className="mt-1 text-[11px] text-rose-700">
              {f.respondedAt ? `On ${formatDate(f.respondedAt)}. ` : ""}It is not counted as funding. The Project
              Manager will record a corrected entry for you to confirm.
            </p>
          </div>
        )}

        {f.status === "Pending" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-800">
              <Clock className="h-3.5 w-3.5" />
              Waiting {waiting} day{waiting === 1 ? "" : "s"} for your decision
            </p>

            {stage === "idle" && (
              <>
                <p className="mt-1 text-xs text-amber-900">
                  Check the amount and date against your own bank record. It is not counted as funding until you
                  confirm it.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStage("confirming")}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage("disputing")}
                    className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    Dispute
                  </button>
                </div>
              </>
            )}

            {stage === "confirming" && (
              <>
                <p className="mt-1 text-xs text-amber-900">
                  Confirm {formatNPR(f.amount)}? After you confirm, this entry is locked and cannot be edited. A
                  mistake can only be fixed with a new entry.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={onConfirm}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Yes, confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage("idle")}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Back
                  </button>
                </div>
              </>
            )}

            {stage === "disputing" && (
              <>
                <label className="mt-2 block">
                  <span className="text-xs font-semibold text-amber-900">What is different? (required)</span>
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="For example: the amount or date does not match our bank record."
                    className="mt-1 w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </label>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={comment.trim() === ""}
                    onClick={() => onDispute(comment.trim())}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Send dispute
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage("idle")}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Back
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
      <div className="flex justify-end border-t border-slate-100 p-4">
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
/* Page                                                                */
/* ------------------------------------------------------------------ */

function ConfirmationsContent({ today }: { today: string }) {
  const statusFilterId = useId();
  const projectFilterId = useId();

  // Local copy of the sample data. TODO: replace with API calls.
  const [funding, setFunding] = useState<Funding[]>(initialFunding);
  const [statusFilter, setStatusFilter] = useState<"All" | FundingStatus>("Pending");
  const [projectFilter, setProjectFilter] = useState("All");
  const [viewingId, setViewingId] = useState<string | null>(null);

  const pending = funding.filter((f) => f.status === "Pending");
  const confirmed = funding.filter((f) => f.status === "Confirmed");
  const disputed = funding.filter((f) => f.status === "Disputed");

  const rows = funding
    .filter((f) => (statusFilter === "All" || f.status === statusFilter) && (projectFilter === "All" || f.projectId === projectFilter))
    .sort(compareFunding);

  const viewing = funding.find((f) => f.id === viewingId) ?? null;
  const isDefaultFilters = statusFilter === "Pending" && projectFilter === "All";
  const projectOptions = Array.from(new Set(funding.map((f) => f.projectId)));

  // TODO: tell the Project Manager by email and in the app, and write an audit log entry.
  // TODO: update the "waiting" number in the donor sidebar after a decision.
  function decide(id: string, status: "Confirmed" | "Disputed", comment?: string) {
    setFunding((prev) =>
      prev.map((f) =>
        f.id === id && f.status === "Pending"
          ? { ...f, status, respondedAt: today, myComment: status === "Disputed" ? comment : undefined }
          : f
      )
    );
  }

  return (
    <>
      {/* TODO: use your donor top bar here */}
      <header className="border-b border-slate-200/80 bg-white px-6 py-5 sm:px-8">
        <h1 className="text-xl font-bold text-slate-900">Funding Confirmations</h1>
        <p className="text-sm text-slate-500">
          Check the funding the Project Manager recorded for you, then confirm it or dispute it. You cannot create or
          edit funding.
        </p>
      </header>

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Waiting for My Confirmation</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{pending.length}</span>
              <span className={`text-xs ${pending.length > 0 ? "text-amber-600 font-medium" : "text-slate-400"}`}>
                {pending.length > 0 ? formatNPR(sumAmount(pending)) : "Nothing is waiting"}
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <Clock className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Confirmed</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{confirmed.length}</span>
              <span className="text-xs text-emerald-600 font-medium">{formatNPR(sumAmount(confirmed))} counted as funding</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Disputed</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{disputed.length}</span>
              <span className="text-xs text-rose-500 font-medium">
                {disputed.length > 0 ? `${formatNPR(sumAmount(disputed))} waiting for correction` : "None"}
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <AlertCircle className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Recorded</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{funding.length}</span>
              <span className="text-xs text-slate-400">{formatNPR(sumAmount(funding))} recorded for you</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-600 border border-slate-200">
              <ListChecks className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <label htmlFor={statusFilterId} className="text-xs font-semibold text-slate-500">Status:</label>
            <select
              id={statusFilterId}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "All" | FundingStatus)}
              className={selectCls}
            >
              <option value="Pending">Waiting for my confirmation</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Disputed">Disputed</option>
              <option value="All">All Statuses</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor={projectFilterId} className="text-xs font-semibold text-slate-500">Project:</label>
            <select
              id={projectFilterId}
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className={`${selectCls} max-w-[240px] truncate`}
            >
              <option value="All">All Projects</option>
              {projectOptions.map((id) => (
                <option key={id} value={id}>
                  {projectNameOf(id)}
                </option>
              ))}
            </select>
          </div>

          {!isDefaultFilters && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("Pending");
                setProjectFilter("All");
              }}
              className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Show waiting only
            </button>
          )}
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-6 py-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Funding Entries ({rows.length})</h2>
              <p className="text-xs text-slate-500">
                Confirmed means you agree with the amount. Sakshya does not verify bank transfers.
              </p>
            </div>
            <span className="text-xs text-slate-500">
              Showing {rows.length} of {funding.length} entries
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Recorded</th>
                  <th className="px-6 py-3.5">Project & Tranche</th>
                  <th className="px-6 py-3.5">Recorded By</th>
                  <th className="px-6 py-3.5 text-right">Amount</th>
                  <th className="px-6 py-3.5">Proof</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      <p className="font-medium text-slate-700">
                        {isDefaultFilters ? "Nothing is waiting for your confirmation" : "No funding entries found"}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {isDefaultFilters ? "New entries from the Project Manager will appear here." : "Try changing the filters."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  rows.map((f) => {
                    const st = statusStyles[f.status];
                    const waiting = Math.max(daysBetween(f.date, today), 0);
                    return (
                      <tr key={f.id} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4 text-xs text-slate-600 whitespace-nowrap">{formatDate(f.date)}</td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-900">{projectNameOf(f.projectId)}</span>
                            <span className="text-[11px] text-slate-500">
                              {f.label} · {f.reference}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col text-xs">
                            <span className="font-semibold text-slate-900">{f.recordedBy}</span>
                            <span className="text-[11px] text-slate-500">{f.recordedByRole}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {formatNPR(f.amount)}
                        </td>
                        <td className="px-6 py-4">
                          <span className="flex max-w-[170px] items-center gap-1.5 text-[11px] text-slate-600">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{f.proof.name}</span>
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col items-start gap-1">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                              {st.label}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {f.status === "Pending"
                                ? `Waiting ${waiting} day${waiting === 1 ? "" : "s"}`
                                : f.respondedAt
                                  ? `On ${formatDate(f.respondedAt)}`
                                  : ""}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => setViewingId(f.id)}
                            aria-label={`${f.status === "Pending" ? "Review" : "View"} ${f.label} of ${projectNameOf(f.projectId)}`}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                              f.status === "Pending"
                                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "border-slate-200 text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {f.status === "Pending" ? "Review" : "Details"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          You can only confirm or dispute funding here. You cannot create or edit it. A confirmed entry is locked. If
          you dispute an entry, it is not counted as funding until the Project Manager records a corrected entry and you
          confirm that one. Numbers here are sample data.
        </p>
      </main>

      {viewing && (
        <ReviewModal
          key={viewing.id}
          funding={viewing}
          today={today}
          onClose={() => setViewingId(null)}
          onConfirm={() => decide(viewing.id, "Confirmed")}
          onDispute={(comment) => decide(viewing.id, "Disputed", comment)}
        />
      )}
    </>
  );
}

export default function FundingConfirmationsPage() {
  // The current date must not be read while rendering (Next.js prerenders this page),
  // so it is read once after mount and the content is shown from then on.
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    setToday(todayISO());
  }, []);

  if (!today) {
    return (
      <>
        <header className="border-b border-slate-200/80 bg-white px-6 py-5 sm:px-8">
          <h1 className="text-xl font-bold text-slate-900">Funding Confirmations</h1>
        </header>
        <main className="p-6 sm:p-8">
          <p className="text-sm text-slate-500" role="status">
            Loading funding entries...
          </p>
        </main>
      </>
    );
  }

  return <ConfirmationsContent today={today} />;
}