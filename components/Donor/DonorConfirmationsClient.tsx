"use client";

import { PageHeader } from "@/components/Donor/ui";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import StatCard from "@/components/StatCard";
import { npr as formatNPR } from "@/lib/format";
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  ListChecks,
  Eye,
  FileText,
  Check,
  X,
  Loader2,
  ExternalLink,
  Upload,
} from "lucide-react";
import {
  attachDonorFundingProof,
  confirmFunding,
  disputeFunding,
  getMyFundings,
  type DonorFunding,
  type DonorFundingStatus,
} from "@/app/actions/donor/confirmations";

const parseISO = (iso: string) => new Date(`${iso}T00:00:00`);
const formatDate = (iso: string) =>
  parseISO(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const daysBetween = (fromIso: string, toIso: string) =>
  Math.round((parseISO(toIso).getTime() - parseISO(fromIso).getTime()) / 86_400_000);

const sumAmount = (list: DonorFunding[]) => list.reduce((s, f) => s + f.amount, 0);

const statusStyles: Record<DonorFundingStatus, { badge: string; dot: string; label: string }> = {
  Pending: {
    badge: "bg-amber-50 text-amber-700 border-amber-200/60",
    dot: "bg-amber-500",
    label: "Waiting for my confirmation",
  },
  Confirmed: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
    label: "Confirmed by me",
  },
  Disputed: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/60",
    dot: "bg-rose-500",
    label: "Disputed by me",
  },
};

const selectCls =
  "rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer";

function compareFunding(a: DonorFunding, b: DonorFunding) {
  if (a.status === "Pending" && b.status !== "Pending") return -1;
  if (a.status !== "Pending" && b.status === "Pending") return 1;
  if (a.status === "Pending") return a.date.localeCompare(b.date);
  return (b.respondedAt ?? "").localeCompare(a.respondedAt ?? "");
}

function isSafeProofUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  return url.startsWith("https://") || url.startsWith("http://") || url.startsWith("/");
}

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

type Stage = "idle" | "confirming" | "disputing";

function ReviewModal({
  funding: f,
  today,
  pending,
  actionError,
  onClose,
  onConfirm,
  onDispute,
  onAttachProof,
}: {
  funding: DonorFunding;
  today: string;
  pending: boolean;
  actionError: string;
  onClose: () => void;
  onConfirm: (proofFile?: File | null) => void;
  onDispute: (comment: string, proofFile?: File | null) => void;
  onAttachProof: (proofFile: File) => void;
}) {
  const [stage, setStage] = useState<Stage>("idle");
  const [comment, setComment] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [localFileErr, setLocalFileErr] = useState("");
  const st = statusStyles[f.status];
  const waiting = Math.max(daysBetween(f.date, today), 0);

  function pickProof(file: File | null) {
    if (!file) return;
    if (!/\.(pdf|jpe?g|png|webp)$/i.test(file.name)) {
      setLocalFileErr("Use a PDF, JPG, PNG, or WebP file.");
      return;
    }
    if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
      setLocalFileErr("File size must be under 5 MB.");
      return;
    }
    setLocalFileErr("");
    setProofFile(file);
  }

  return (
    <Modal
      eyebrow={`${f.code} · ${f.label}`}
      title={f.projectName}
      subtitle={`Funding recorded by ${f.recordedBy}`}
      onClose={onClose}
    >
      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-sm">
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div>
            <span className="text-xs font-medium text-slate-400">Amount recorded</span>
            <p className="text-xl font-bold text-slate-900">{formatNPR(f.amount)}</p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
            {st.label}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
          <div>
            <dt className="text-slate-400">Funding ID</dt>
            <dd className="font-mono font-bold text-blue-600">{f.code}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Project</dt>
            <dd className="font-semibold text-slate-900">{f.projectName}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Tranche</dt>
            <dd className="font-semibold text-slate-900">{f.label}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Payment Method</dt>
            <dd className="font-semibold text-slate-900">{f.paymentMethod}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Payment Reference</dt>
            <dd className="font-semibold text-slate-900">{f.paymentReference || f.reference}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Date Received</dt>
            <dd className="font-semibold text-slate-900">{formatDate(f.date)}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Recorded by</dt>
            <dd className="font-semibold text-slate-900">
              {f.recordedBy}, {f.recordedByRole}
            </dd>
          </div>
          {f.notes && (
            <div className="col-span-2">
              <dt className="text-slate-400">Notes</dt>
              <dd className="mt-0.5 text-slate-700">{f.notes}</dd>
            </div>
          )}
        </dl>

        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <FileText className="h-4 w-4" />
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-xs font-bold text-slate-900">
                  {proofFile ? proofFile.name : f.proof ? f.proof.name : "No payment proof attached"}
                </span>
                <span className="text-[11px] text-slate-400">
                  {proofFile
                    ? "Selected file ready to upload"
                    : f.proof
                    ? `Payment proof · ${f.proof.type}`
                    : "You or the organization can attach a bank transfer slip / receipt."}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isSafeProofUrl(f.proof?.url) && (
                <a
                  href={f.proof.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-slate-50"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {f.status === "Pending" && (
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3 w-3" />
                  <span>{f.proof ? "Replace" : "Attach proof"}</span>
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      pickProof(e.target.files?.[0] ?? null);
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {localFileErr && (
            <p className="text-[11px] font-semibold text-rose-600">{localFileErr}</p>
          )}

          {f.status === "Pending" && proofFile && (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-blue-50/70 px-3 py-2 text-[11px] text-blue-900">
              <span className="truncate">Selected: {proofFile.name}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onAttachProof(proofFile)}
                  className="cursor-pointer rounded-md bg-blue-600 px-2.5 py-1 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {pending ? "Uploading..." : "Save proof only"}
                </button>
                <button
                  type="button"
                  onClick={() => setProofFile(null)}
                  className="cursor-pointer text-slate-600 hover:text-slate-900"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>

        {f.managerReply && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900">
            <p className="font-bold uppercase tracking-wide text-[10px] text-blue-700">
              Manager&apos;s Clarification / Response
              {f.managerRepliedAt ? ` · ${formatDate(f.managerRepliedAt)}` : ""}
            </p>
            <p className="mt-1">{f.managerReply}</p>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{actionError}</p>
          </div>
        )}

        {f.status === "Confirmed" && (
          <p className="text-xs text-slate-500">
            You confirmed this on {f.respondedAt ? formatDate(f.respondedAt) : ""}. Confirmed
            entries are locked. If something is wrong, ask the organization to record a new entry.
          </p>
        )}

        {f.status === "Disputed" && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-rose-800">
              You disputed this
            </p>
            {f.myComment && <p className="mt-1 text-xs text-rose-900">Your comment: {f.myComment}</p>}
            <p className="mt-1 text-[11px] text-rose-700">
              {f.respondedAt ? `On ${formatDate(f.respondedAt)}. ` : ""}It is not counted as
              funding. The Project Manager will record a corrected entry for you to confirm.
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
                  Check the amount and date against your own bank record. It is not counted as
                  funding until you confirm it.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setStage("confirming")}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve (Confirm)
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setStage("disputing")}
                    className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-60"
                  >
                    Reject (Dispute)
                  </button>
                </div>
              </>
            )}

            {stage === "confirming" && (
              <>
                <p className="mt-1 text-xs text-amber-900">
                  Approve &amp; confirm {formatNPR(f.amount)}? After approval, this entry is locked
                  and counted as funding.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onConfirm(proofFile)}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
                  >
                    {pending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    {pending ? "Approving..." : "Yes, approve"}
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setStage("idle")}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                  >
                    Back
                  </button>
                </div>
              </>
            )}

            {stage === "disputing" && (
              <>
                <label className="mt-2 block">
                  <span className="text-xs font-semibold text-amber-900">
                    Reason for rejection / dispute (required)
                  </span>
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
                    disabled={pending || comment.trim() === ""}
                    onClick={() => onDispute(comment.trim(), proofFile)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {pending ? "Rejecting..." : "Confirm rejection"}
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setStage("idle")}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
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

export default function DonorConfirmationsClient({
  initialFunding,
  today,
  donorName,
  organizationName,
}: {
  initialFunding: DonorFunding[];
  today: string;
  donorName?: string;
  organizationName?: string;
}) {
  const router = useRouter();
  const statusFilterId = useId();
  const projectFilterId = useId();

  const [funding, setFunding] = useState<DonorFunding[]>(initialFunding);
  const [statusFilter, setStatusFilter] = useState<"All" | DonorFundingStatus>("All");
  const [projectFilter, setProjectFilter] = useState("All");
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [isPending, startTransition] = useTransition();

  const pending = funding.filter((f) => f.status === "Pending");
  const confirmed = funding.filter((f) => f.status === "Confirmed");
  const disputed = funding.filter((f) => f.status === "Disputed");

  const rows = useMemo(
    () =>
      funding
        .filter(
          (f) =>
            (statusFilter === "All" || f.status === statusFilter) &&
            (projectFilter === "All" || f.projectId === projectFilter)
        )
        .sort(compareFunding),
    [funding, statusFilter, projectFilter]
  );

  const projectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of funding) {
      if (!map.has(f.projectId)) map.set(f.projectId, f.projectName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [funding]);

  const viewing = funding.find((f) => f.id === viewingId) ?? null;
  const isDefaultFilters = statusFilter === "All" && projectFilter === "All";

  function handleConfirm(id: string, proofFile?: File | null) {
    if (isPending) return;
    setActionError("");
    startTransition(async () => {
      let res;
      if (proofFile) {
        const fd = new FormData();
        fd.append("id", id);
        fd.append("proofFile", proofFile);
        res = await confirmFunding(fd);
      } else {
        res = await confirmFunding(id);
      }
      if (!res.ok) {
        setActionError(res.error);
        const refreshed = await getMyFundings().catch(() => null);
        if (refreshed) setFunding(refreshed);
        return;
      }
      setFunding(res.data);
      router.refresh();
    });
  }

  function handleDispute(id: string, comment: string, proofFile?: File | null) {
    if (isPending) return;
    setActionError("");
    startTransition(async () => {
      let res;
      if (proofFile) {
        const fd = new FormData();
        fd.append("id", id);
        fd.append("comment", comment);
        fd.append("proofFile", proofFile);
        res = await disputeFunding(fd);
      } else {
        res = await disputeFunding(id, comment);
      }
      if (!res.ok) {
        setActionError(res.error);
        const refreshed = await getMyFundings().catch(() => null);
        if (refreshed) setFunding(refreshed);
        return;
      }
      setFunding(res.data);
      router.refresh();
    });
  }

  function handleAttachProof(id: string, proofFile: File) {
    if (isPending) return;
    setActionError("");
    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", id);
      fd.append("proofFile", proofFile);
      const res = await attachDonorFundingProof(fd);
      if (!res.ok) {
        setActionError(res.error);
        return;
      }
      setFunding(res.data);
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader
        title="Funding Confirmations"
        subtitle="Check the funding the Project Manager recorded for you, then confirm it or dispute it. You cannot create or edit funding."
        userName={donorName}
        organizationName={organizationName}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Waiting for My Confirmation"
            value={pending.length}
            note={pending.length > 0 ? formatNPR(sumAmount(pending)) : "Nothing is waiting"}
            icon={<Clock className="h-5 w-5" />}
            tone="amber"
            highlight={pending.length > 0}
          />
          <StatCard
            label="Confirmed"
            value={confirmed.length}
            note={`${formatNPR(sumAmount(confirmed))} counted as funding`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Disputed"
            value={disputed.length}
            note={
              disputed.length > 0
                ? `${formatNPR(sumAmount(disputed))} waiting for correction`
                : "None"
            }
            icon={<AlertCircle className="h-5 w-5" />}
            tone="rose"
            danger={disputed.length > 0}
          />
          <StatCard
            label="Total Recorded"
            value={funding.length}
            note={`${formatNPR(sumAmount(funding))} recorded for you`}
            icon={<ListChecks className="h-5 w-5" />}
            tone="slate"
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <label htmlFor={statusFilterId} className="text-xs font-semibold text-slate-500">
              Status:
            </label>
            <select
              id={statusFilterId}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "All" | DonorFundingStatus)}
              className={selectCls}
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Waiting for my confirmation</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Disputed">Disputed</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor={projectFilterId} className="text-xs font-semibold text-slate-500">
              Project:
            </label>
            <select
              id={projectFilterId}
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className={`${selectCls} max-w-[240px] truncate`}
            >
              <option value="All">All Projects</option>
              {projectOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {!isDefaultFilters && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("All");
                setProjectFilter("All");
              }}
              className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-6 py-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Funding Entries ({rows.length})
              </h2>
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
                  <th className="px-6 py-3.5">Project &amp; Tranche</th>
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
                        {isDefaultFilters
                          ? "No funding entries yet"
                          : "No funding entries found"}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {isDefaultFilters
                          ? "New entries from the Project Manager will appear here."
                          : "Try changing the filters."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  rows.map((f) => {
                    const st = statusStyles[f.status];
                    const waiting = Math.max(daysBetween(f.date, today), 0);
                    return (
                      <tr key={f.id} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4 text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(f.date)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-900">{f.projectName}</span>
                            <span className="text-[11px] text-slate-500">
                              <span className="font-mono font-semibold text-blue-600">{f.code}</span> ·{" "}
                              {f.label} ·{" "}
                              {f.reference && f.reference !== f.code
                                ? f.reference
                                : f.paymentMethod}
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
                            <span className="truncate">
                              {f.proof ? f.proof.name : "No proof"}
                            </span>
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
                            >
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
                            onClick={() => {
                              setActionError("");
                              setViewingId(f.id);
                            }}
                            aria-label={`${f.status === "Pending" ? "Review" : "View"} ${f.label} of ${f.projectName}`}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                              f.status === "Pending"
                                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "border-slate-200 text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {f.status === "Pending" ? "Review / Decide" : "Details"}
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
          You can only confirm or dispute funding here. You cannot create or edit it. A confirmed
          entry is locked. If you dispute an entry, it is not counted as funding until the Project
          Manager records a corrected entry and you confirm that one.
        </p>
      </main>

      {viewing && (
        <ReviewModal
          key={viewing.id}
          funding={viewing}
          today={today}
          pending={isPending}
          actionError={actionError}
          onClose={() => setViewingId(null)}
          onConfirm={(proofFile) => handleConfirm(viewing.id, proofFile)}
          onDispute={(comment, proofFile) => handleDispute(viewing.id, comment, proofFile)}
          onAttachProof={(proofFile) => handleAttachProof(viewing.id, proofFile)}
        />
      )}
    </>
  );
}
