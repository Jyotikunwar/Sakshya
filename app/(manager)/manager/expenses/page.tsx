"use client";

import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Download,
  Eye,
  Files,
  FileText,
  Info,
  Layers,
  Paperclip,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  getExpensePageData,
  allocateProjectBudget,
  adjustProjectBudget,
  allocateActivityBudget,
  adjustActivityBudget,
  approveExpense,
  rejectExpense,
} from "@/app/actions/manager/expenses";
import type {
  ActivityBudgetInfo,
  ExpenseStatus,
  ProjectInfo,
  ExpenseLink,
  Expense,
} from "@/app/actions/manager/expenses";
import type { FundingOverview } from "@/lib/budget-metrics";

const PAGE_SIZE = 10;

const rejectionPresets = [
  "Bill or receipt is missing, unclear or does not match the amount.",
  "Amount is above the approved plan or quotation.",
  "This cost does not belong to the selected activity.",
  "Possible duplicate of another expense.",
];

const statusStyle: Record<ExpenseStatus, string> = {
  Pending: "border-amber-200/80 bg-amber-50 text-amber-700",
  Approved: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  Rejected: "border-rose-200/80 bg-rose-50 text-rose-700",
};

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
const npr = (n: number) =>
  `${n < 0 ? "-" : ""}NPR ${Math.abs(n).toLocaleString("en-IN")}`;
const pct1 = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const linkText = (l: ExpenseLink) =>
  l.kind === "activity" ? `${l.code} · ${l.name}` : `Shared: ${l.category}`;

const isPdf = (url: string | null, file: string) =>
  /\.pdf($|\?)/i.test(url ?? "") || file.toLowerCase().endsWith(".pdf");

function periodNote(p: ProjectInfo, date: string): string | null {
  if (!date) return null;
  if (date < p.startDate) {
    return `Dated before project start (${fmtDate(p.startDate)}).`;
  }
  if (date > p.endDate) {
    return `Dated after project end (${fmtDate(p.endDate)}).`;
  }
  return null;
}

// ---------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------
function StatusPill({ status }: { status: ExpenseStatus }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${statusStyle[status]}`}
    >
      {status}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  note,
  icon,
  tone,
  onClick,
  active = false,
  highlight = false,
  danger = false,
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
  onClick?: () => void;
  active?: boolean;
  highlight?: boolean;
  danger?: boolean;
}) {
  const className = `flex items-start justify-between gap-3 rounded-2xl border p-5 text-left shadow-xs transition hover:shadow-md ${
    active
      ? "border-blue-400 bg-white ring-2 ring-blue-100"
      : danger
      ? "border-rose-300 bg-rose-50/60"
      : highlight
      ? "border-amber-300 bg-amber-50/60"
      : "border-slate-200/80 bg-white"
  }`;
  const inner = (
    <>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="mt-1 truncate text-xl font-bold tracking-tight text-slate-900 font-mono">{value}</p>
        <p className="mt-0.5 text-[11px] text-slate-500">{note}</p>
      </div>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        {icon}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={`${className} cursor-pointer`}>
        {inner}
      </button>
    );
  }
  return <div className={className}>{inner}</div>;
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-slate-500">
        {label}:
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-[200px] cursor-pointer rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// ---------------------------------------------------------------
// Main Page Component
// ---------------------------------------------------------------
export default function ManagerExpensesPage() {
  const searchId = useId();

  // Data from the database
  const [fundingOverview, setFundingOverview] = useState<FundingOverview | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [activities, setActivities] = useState<ActivityBudgetInfo[]>([]);
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSaving, startSaving] = useTransition();

  const [page, setPage] = useState(1);

  // Overview section filter
  const [activityOverviewProjectId, setActivityOverviewProjectId] = useState("All");

  // Search and filters for Expense Records
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | ExpenseStatus>("All");
  const [projectFilter, setProjectFilter] = useState("All");
  const [activityFilter, setActivityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  // Modals: Budget allocation/adjustment
  const [projectBudgetModal, setProjectBudgetModal] = useState<{
    mode: "allocate" | "adjust";
    project: ProjectInfo;
  } | null>(null);
  const [projectBudgetAmount, setProjectBudgetAmount] = useState("");
  const [projectBudgetNote, setProjectBudgetNote] = useState("");
  const [projectBudgetError, setProjectBudgetError] = useState("");

  const [activityBudgetModal, setActivityBudgetModal] = useState<{
    mode: "allocate" | "adjust";
    activity: ActivityBudgetInfo;
  } | null>(null);
  const [activityBudgetAmount, setActivityBudgetAmount] = useState("");
  const [activityBudgetNote, setActivityBudgetNote] = useState("");
  const [activityBudgetError, setActivityBudgetError] = useState("");

  // Modals: Expense review / details / bill preview
  const [detail, setDetail] = useState<Expense | null>(null);
  const [review, setReview] = useState<Expense | null>(null);
  const [reviewRejectReason, setReviewRejectReason] = useState("");
  const [reviewActionError, setReviewActionError] = useState("");
  const [overAck, setOverAck] = useState(false);
  const [previewBill, setPreviewBill] = useState<Expense | null>(null);

  const [toast, setToast] = useState<{
    type: "success" | "warn";
    title: string;
    message: string;
  } | null>(null);

  async function loadData() {
    const res = await getExpensePageData();
    if (!res.ok) {
      setLoadError(res.error);
      setLoading(false);
      return;
    }
    setFundingOverview(res.data.fundingOverview);
    setProjects(res.data.projects);
    setActivities(res.data.activities);
    setExpenses(res.data.expenses);
    setCurrentUser(res.data.currentUser);
    setLoadError("");
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    getExpensePageData().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setLoadError(res.error);
        setLoading(false);
        return;
      }
      setFundingOverview(res.data.fundingOverview);
      setProjects(res.data.projects);
      setActivities(res.data.activities);
      setExpenses(res.data.expenses);
      setCurrentUser(res.data.currentUser);
      setLoadError("");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const getProject = (id: string) => projects.find((p) => p.id === id);
  const getActivity = (id: string | null) =>
    id ? activities.find((a) => a.id === id) : undefined;

  const overview: FundingOverview = fundingOverview ?? {
    totalConfirmedFunding: 0,
    totalPlannedBudget: 0,
    totalAllocatedProjectBudget: 0,
    unallocatedConfirmedFunding: 0,
    totalApprovedExpenses: 0,
    totalPendingExpenses: 0,
    remainingAllocatedBudget: 0,
    remainingConfirmedFunding: 0,
    utilizationPct: 0,
    pendingCount: 0,
  };

  const overrunProjects = projects.filter((p) => p.isOverrun);
  const overrunActivities = activities.filter((a) => a.isOverrun);
  const categories = Array.from(new Set(expenses.map((e) => e.category))).sort();

  const activityOptionsForFilter =
    projectFilter === "All"
      ? activities
      : activities.filter((a) => a.projectId === projectFilter);

  const visibleActivitiesOverview =
    activityOverviewProjectId === "All"
      ? activities
      : activities.filter((a) => a.projectId === activityOverviewProjectId);

  // Filter, sort, paginate Expense Records
  const q = searchQuery.trim().toLowerCase();
  const filtered = expenses
    .filter((e) => {
      const project = getProject(e.projectId);
      const matchActivity =
        activityFilter === "All"
          ? true
          : activityFilter === "SHARED"
          ? e.activityId === null
          : e.activityId === activityFilter;
      const matchDateFrom = !dateFrom || e.date >= dateFrom;
      const matchDateTo = !dateTo || e.date <= dateTo;

      return (
        (statusFilter === "All" || e.status === statusFilter) &&
        (projectFilter === "All" || e.projectId === projectFilter) &&
        matchActivity &&
        (categoryFilter === "All" || e.category === categoryFilter) &&
        matchDateFrom &&
        matchDateTo &&
        (!q ||
          e.code.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          (e.description ?? "").toLowerCase().includes(q) ||
          e.payee.toLowerCase().includes(q) ||
          e.invoiceRef.toLowerCase().includes(q) ||
          e.recordedBy.toLowerCase().includes(q) ||
          (e.claimedBy ?? "").toLowerCase().includes(q) ||
          (project?.name ?? "").toLowerCase().includes(q) ||
          linkText(e.link).toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (sortBy === "oldest") return a.date.localeCompare(b.date);
      if (sortBy === "high") return b.amount - a.amount;
      if (sortBy === "low") return a.amount - b.amount;
      return b.date.localeCompare(a.date);
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const firstShown = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastShown = Math.min(currentPage * PAGE_SIZE, filtered.length);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "All" ||
    projectFilter !== "All" ||
    activityFilter !== "All" ||
    categoryFilter !== "All" ||
    dateFrom !== "" ||
    dateTo !== "" ||
    sortBy !== "newest";

  function clearAllFilters() {
    setSearchQuery("");
    setStatusFilter("All");
    setProjectFilter("All");
    setActivityFilter("All");
    setCategoryFilter("All");
    setDateFrom("");
    setDateTo("");
    setSortBy("newest");
    setPage(1);
  }

  // Budget Modal Handlers
  function openProjectBudgetModal(project: ProjectInfo) {
    const mode = project.allocatedBudget > 0 ? "adjust" : "allocate";
    setProjectBudgetModal({ mode, project });
    setProjectBudgetAmount(mode === "adjust" ? String(project.allocatedBudget) : "");
    setProjectBudgetNote("");
    setProjectBudgetError("");
  }

  function submitProjectBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!projectBudgetModal) return;
    const val = Number(projectBudgetAmount);
    if (!Number.isFinite(val) || (projectBudgetModal.mode === "allocate" ? val <= 0 : val < 0)) {
      setProjectBudgetError(
        projectBudgetModal.mode === "allocate"
          ? "Enter an allocation amount greater than 0 NPR."
          : "Adjusted budget cannot be negative."
      );
      return;
    }
    if (projectBudgetModal.mode === "adjust" && !projectBudgetNote.trim()) {
      setProjectBudgetError("Enter a reason for adjusting this project budget.");
      return;
    }

    const modal = projectBudgetModal;
    startSaving(async () => {
      const res =
        modal.mode === "allocate"
          ? await allocateProjectBudget(modal.project.id, val, projectBudgetNote)
          : await adjustProjectBudget(modal.project.id, val, projectBudgetNote);
      if (!res.ok) {
        setProjectBudgetError(res.error);
        return;
      }
      await loadData();
      setProjectBudgetModal(null);
      setToast({
        type: "success",
        title:
          modal.mode === "allocate"
            ? `Allocated budget to ${res.data.projectName}`
            : `Adjusted budget for ${res.data.projectName}`,
        message: `Project budget is now ${npr(res.data.allocatedBudget)}.`,
      });
    });
  }

  function openActivityBudgetModal(activity: ActivityBudgetInfo) {
    const mode = activity.allocatedBudget > 0 ? "adjust" : "allocate";
    setActivityBudgetModal({ mode, activity });
    setActivityBudgetAmount(mode === "adjust" ? String(activity.allocatedBudget) : "");
    setActivityBudgetNote("");
    setActivityBudgetError("");
  }

  function submitActivityBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!activityBudgetModal) return;
    const val = Number(activityBudgetAmount);
    if (!Number.isFinite(val) || (activityBudgetModal.mode === "allocate" ? val <= 0 : val < 0)) {
      setActivityBudgetError(
        activityBudgetModal.mode === "allocate"
          ? "Enter an activity allocation greater than 0 NPR."
          : "Adjusted budget cannot be negative."
      );
      return;
    }
    if (activityBudgetModal.mode === "adjust" && !activityBudgetNote.trim()) {
      setActivityBudgetError("Enter a reason for adjusting this activity budget.");
      return;
    }

    const modal = activityBudgetModal;
    startSaving(async () => {
      const res =
        modal.mode === "allocate"
          ? await allocateActivityBudget(modal.activity.id, val, activityBudgetNote)
          : await adjustActivityBudget(modal.activity.id, val, activityBudgetNote);
      if (!res.ok) {
        setActivityBudgetError(res.error);
        return;
      }
      await loadData();
      setActivityBudgetModal(null);
      setToast({
        type: "success",
        title:
          modal.mode === "allocate"
            ? `Allocated budget to ${modal.activity.code}`
            : `Adjusted budget for ${modal.activity.code}`,
        message: `${res.data.activityTitle} budget is now ${npr(res.data.allocatedBudget)}.`,
      });
    });
  }

  function openBillPreview(e: Expense) {
    if (!e.billUrl) {
      setToast({
        type: "warn",
        title: "No bill attached",
        message: `${e.code} has no bill file. Ask the Finance Officer to attach one.`,
      });
      return;
    }
    setPreviewBill(e);
  }

  // Review Modal Handlers
  function openReview(expense: Expense) {
    setDetail(null);
    setReview(expense);
    setReviewRejectReason("");
    setReviewActionError("");
    setOverAck(false);
  }

  const reviewProject = review ? getProject(review.projectId) ?? null : null;
  const reviewActivity = review ? getActivity(review.activityId) ?? null : null;
  const reviewProjectExceeds =
    review && reviewProject
      ? reviewProject.allocatedBudget > 0
        ? reviewProject.approvedExpenses + review.amount > reviewProject.allocatedBudget
        : reviewProject.approvedExpenses + review.amount > overview.totalConfirmedFunding
      : false;
  const reviewActivityExceeds =
    review && reviewActivity && reviewActivity.allocatedBudget > 0
      ? reviewActivity.approvedExpenses + review.amount > reviewActivity.allocatedBudget
      : false;
  const reviewExceeds = reviewProjectExceeds || reviewActivityExceeds;
  const reviewPeriodNote =
    review && reviewProject ? periodNote(reviewProject, review.date) : null;
  const reviewIsOwn = !!review && review.recordedById === currentUser?.id;

  function handleReviewApprove() {
    if (!review || !reviewProject) return;

    if (review.recordedById === currentUser?.id) {
      setReviewActionError("You recorded this expense yourself, so another manager must approve it.");
      return;
    }
    if (!review.billUrl) {
      setReviewActionError("This expense has no bill attached, so it cannot be approved.");
      return;
    }
    if (reviewExceeds && !overAck) {
      setReviewActionError("Please tick the box to acknowledge spending will exceed the allocated budget.");
      return;
    }

    const target = review;
    startSaving(async () => {
      const res = await approveExpense(target.id, overAck);
      if (!res.ok) return setReviewActionError(res.error);

      await loadData();
      setReview(null);
      setToast({
        type: "success",
        title: `${res.data.code} approved`,
        message: `${npr(res.data.amount)} added to approved spending for ${res.data.projectName}.`,
      });
    });
  }

  function handleReviewReject() {
    if (!review) return;
    const reason = reviewRejectReason.trim();
    if (!reason) {
      setReviewActionError("Rejection reason is required before rejecting this expense.");
      return;
    }

    const target = review;
    startSaving(async () => {
      const res = await rejectExpense(target.id, reason);
      if (!res.ok) return setReviewActionError(res.error);

      await loadData();
      setReview(null);
      setToast({
        type: "warn",
        title: `${res.data.code} rejected`,
        message: `${res.data.recordedBy} will see the reason and can submit a corrected voucher. Excluded from spending.`,
      });
    });
  }

  if (loading) {
    return <main className="p-8 text-sm text-slate-500">Loading budgets and expenses…</main>;
  }
  if (loadError) {
    return <main className="p-8 text-sm font-semibold text-rose-600">{loadError}</main>;
  }

  const projectBudgetParent = activityBudgetModal
    ? getProject(activityBudgetModal.activity.projectId)
    : undefined;

  return (
    <>
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-6 py-4 shadow-xs sm:px-8">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Budget Allocation & Expenses
          </h2>
          <p className="text-xs text-slate-500">
            Allocate donor-confirmed funding across projects and activities, and verify expenses submitted by Finance.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-slate-900 to-blue-700 text-xs font-bold text-white">
            PM
          </span>
          <div className="hidden leading-tight sm:block">
            <p className="text-xs font-bold text-slate-900">{currentUser?.name}</p>
            <p className="text-[11px] text-slate-500">Project Manager</p>
          </div>
        </div>
      </header>

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-sm animate-in fade-in slide-in-from-top-2 ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${
                  toast.type === "success" ? "bg-emerald-600" : "bg-amber-600"
                }`}
              >
                {toast.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
              </span>
              <div>
                <h4 className="text-sm font-bold">{toast.title}</h4>
                <p className="mt-0.5 text-xs opacity-90">{toast.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="cursor-pointer rounded-lg p-1 hover:bg-black/5"
              aria-label="Dismiss message"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Governance Banner */}
        <div className="flex items-start gap-3 rounded-2xl border border-blue-200/70 bg-blue-50/70 p-4 text-blue-900">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
          <div>
            <p className="text-sm font-bold">Confirmed Funding & Official Expense Governance</p>
            <p className="text-xs opacity-90 leading-relaxed mt-0.5">
              Only <strong>donor-confirmed funding</strong> is available for allocation (pending and disputed entries are excluded).
              After allocating budgets across projects and activities, review submitted bills here —{" "}
              <strong>only Manager-approved expenses count toward official spending and utilization.</strong>
            </p>
          </div>
        </div>

        {/* Budget Overrun Alert Banner */}
        {(overrunProjects.length > 0 || overrunActivities.length > 0 || overview.unallocatedConfirmedFunding < 0) && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-bold">Budget Overrun Warning</p>
              <ul className="mt-1 list-inside list-disc text-xs opacity-90 space-y-0.5">
                {overview.unallocatedConfirmedFunding < 0 && (
                  <li>
                    Project allocations ({npr(overview.totalAllocatedProjectBudget)}) exceed confirmed funding ({npr(overview.totalConfirmedFunding)}).
                  </li>
                )}
                {overrunProjects.map((p) => (
                  <li key={p.id}>
                    Project <strong>{p.code} · {p.name}</strong>: Approved spending {npr(p.approvedExpenses)} exceeds allocated budget {npr(p.allocatedBudget)} by {npr(p.overrunAmount)}.
                  </li>
                ))}
                {overrunActivities.map((a) => (
                  <li key={a.id}>
                    Activity <strong>{a.code} · {a.title}</strong> ({a.projectName}): Approved spending {npr(a.approvedExpenses)} exceeds allocated budget {npr(a.allocatedBudget)} by {npr(a.overrunAmount)}.
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* 6 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SummaryCard
            label="Total Confirmed Funding"
            value={npr(overview.totalConfirmedFunding)}
            note={`Approved org project cap: ${npr(overview.totalPlannedBudget)}`}
            icon={<Coins className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            label="Total Allocated Project Budget"
            value={npr(overview.totalAllocatedProjectBudget)}
            note={`${pct1(overview.totalAllocatedProjectBudget, overview.totalConfirmedFunding)}% of confirmed funding allocated`}
            icon={<Layers className="h-5 w-5" />}
            tone="bg-blue-100 text-blue-700"
          />
          <SummaryCard
            label="Unallocated Funding"
            value={npr(overview.unallocatedConfirmedFunding)}
            note="Available confirmed funding to assign"
            icon={<PiggyBank className="h-5 w-5" />}
            tone={overview.unallocatedConfirmedFunding < 0 ? "bg-rose-100 text-rose-700" : "bg-teal-100 text-teal-700"}
            danger={overview.unallocatedConfirmedFunding < 0}
          />
          <SummaryCard
            label="Total Approved Expenses"
            value={npr(overview.totalApprovedExpenses)}
            note={`${overview.utilizationPct}% of allocated budget utilized`}
            icon={<Receipt className="h-5 w-5" />}
            tone="bg-indigo-100 text-indigo-700"
          />
          <SummaryCard
            label="Total Pending Expenses"
            value={npr(overview.totalPendingExpenses)}
            note={`${overview.pendingCount} voucher(s) awaiting PM approval (click to filter)`}
            icon={<Clock className="h-5 w-5" />}
            tone="bg-amber-100 text-amber-700"
            highlight={overview.pendingCount > 0}
            onClick={() => {
              setStatusFilter(statusFilter === "Pending" ? "All" : "Pending");
              setPage(1);
            }}
            active={statusFilter === "Pending"}
          />
          <SummaryCard
            label="Remaining Budget"
            value={npr(overview.remainingAllocatedBudget)}
            note={`Allocated ${npr(overview.totalAllocatedProjectBudget)} minus approved spending`}
            icon={<Wallet className="h-5 w-5" />}
            tone={overview.remainingAllocatedBudget < 0 ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-700"}
            danger={overview.remainingAllocatedBudget < 0}
          />
        </div>

        {/* Section 1: Project-wise Budget Allocation & Expense Overview */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Project-wise Budget Allocation & Expense Overview
              </h3>
              <p className="text-xs text-slate-500">
                Allocate available confirmed funding to projects, then divide each project&apos;s budget among its activities.
              </p>
            </div>
            <span className="rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-bold text-teal-800">
              Unallocated Confirmed Funding: {npr(overview.unallocatedConfirmedFunding)}
            </span>
          </div>

          {projects.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No active projects found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pl-6 pr-4">Project</th>
                    <th className="py-3 pr-4 text-right">Allocated Budget</th>
                    <th className="py-3 pr-4 text-right">Activity Assigned</th>
                    <th className="py-3 pr-4 text-right">Approved Expenses</th>
                    <th className="py-3 pr-4 text-right">Pending Expenses</th>
                    <th className="py-3 pr-4 text-right">Remaining Budget</th>
                    <th className="py-3 pr-4">Utilization</th>
                    <th className="py-3 pr-6 text-right">Budget Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projects.map((p) => {
                    const barW = Math.min(100, Math.max(0, p.utilizationPct));
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3.5 pl-6 pr-4">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                              {p.code}
                            </span>
                            <span className="font-bold text-slate-900">{p.name}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Planned cap: {npr(p.budget)} · Direct confirmed: {npr(p.confirmedFunding)}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          {npr(p.allocatedBudget)}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono text-slate-600 whitespace-nowrap">
                          <div>{npr(p.allocatedToActivities)}</div>
                          <div className="text-[10px] text-slate-400">
                            Free: {npr(p.unallocatedForActivities)}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                          {npr(p.approvedExpenses)}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono text-amber-700 whitespace-nowrap">
                          {p.pendingExpenses > 0 ? npr(p.pendingExpenses) : "—"}
                        </td>
                        <td
                          className={`py-3.5 pr-4 text-right font-mono font-bold whitespace-nowrap ${
                            p.isOverrun ? "text-rose-600" : "text-slate-800"
                          }`}
                        >
                          {npr(p.remainingBudget)}
                          {p.isOverrun && (
                            <span className="block text-[10px] font-bold text-rose-600">
                              Overrun +{npr(p.overrunAmount)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 w-36">
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                            <span className={p.isOverrun ? "text-rose-600" : "text-slate-700"}>
                              {p.utilizationPct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${
                                p.isOverrun
                                  ? "bg-rose-500"
                                  : p.utilizationPct > 80
                                  ? "bg-amber-500"
                                  : "bg-blue-600"
                              }`}
                              style={{ width: `${barW}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 pr-6 text-right whitespace-nowrap">
                          {p.allocatedBudget === 0 ? (
                            <button
                              type="button"
                              onClick={() => openProjectBudgetModal(p)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 transition"
                            >
                              <Plus className="h-3 w-3" />
                              Allocate Budget
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openProjectBudgetModal(p)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition"
                            >
                              <Pencil className="h-3 w-3" />
                              Adjust Budget
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section 2: Activity-wise Budget Allocation & Expense Overview */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Activity-wise Budget Allocation & Expense Overview
              </h3>
              <p className="text-xs text-slate-500">
                Divide each project&apos;s allocated budget across its activities. Activity budgets cannot exceed their parent project&apos;s allocation.
              </p>
            </div>
            <FilterSelect
              label="Project"
              value={activityOverviewProjectId}
              onChange={setActivityOverviewProjectId}
              options={[
                { value: "All", label: "All Projects" },
                ...projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
              ]}
            />
          </div>

          {visibleActivitiesOverview.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No activities found for this selection. Create activities in the Activities module first.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pl-6 pr-4">Activity</th>
                    <th className="py-3 pr-4">Project</th>
                    <th className="py-3 pr-4 text-right">Allocated Budget</th>
                    <th className="py-3 pr-4 text-right">Approved Expenses</th>
                    <th className="py-3 pr-4 text-right">Pending Expenses</th>
                    <th className="py-3 pr-4 text-right">Remaining Budget</th>
                    <th className="py-3 pr-4">Utilization</th>
                    <th className="py-3 pr-6 text-right">Budget Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleActivitiesOverview.map((a) => {
                    const parentProject = getProject(a.projectId);
                    const barW = Math.min(100, Math.max(0, a.utilizationPct));
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3.5 pl-6 pr-4">
                          <span className="font-mono text-[11px] font-bold text-blue-600">{a.code}</span>
                          <p className="font-bold text-slate-900">{a.title}</p>
                        </td>
                        <td className="py-3.5 pr-4 text-slate-700">
                          <span className="font-semibold">{a.projectName}</span>
                          {parentProject && (
                            <span className="block text-[10px] text-slate-400">
                              Project pool free: {npr(parentProject.unallocatedForActivities)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          {npr(a.allocatedBudget)}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                          {npr(a.approvedExpenses)}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono text-amber-700 whitespace-nowrap">
                          {a.pendingExpenses > 0 ? npr(a.pendingExpenses) : "—"}
                        </td>
                        <td
                          className={`py-3.5 pr-4 text-right font-mono font-bold whitespace-nowrap ${
                            a.isOverrun ? "text-rose-600" : "text-slate-800"
                          }`}
                        >
                          {npr(a.remainingBudget)}
                          {a.isOverrun && (
                            <span className="block text-[10px] font-bold text-rose-600">
                              Overrun +{npr(a.overrunAmount)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 w-32">
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                            <span className={a.isOverrun ? "text-rose-600" : "text-slate-700"}>
                              {a.utilizationPct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${
                                a.isOverrun
                                  ? "bg-rose-500"
                                  : a.utilizationPct > 80
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                              }`}
                              style={{ width: `${barW}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 pr-6 text-right whitespace-nowrap">
                          {a.allocatedBudget === 0 ? (
                            <button
                              type="button"
                              onClick={() => openActivityBudgetModal(a)}
                              disabled={!parentProject || parentProject.allocatedBudget <= 0}
                              title={
                                !parentProject || parentProject.allocatedBudget <= 0
                                  ? "Allocate a budget to the parent project first"
                                  : "Allocate budget to this activity"
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 transition disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="h-3 w-3" />
                              Allocate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openActivityBudgetModal(a)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition"
                            >
                              <Pencil className="h-3 w-3" />
                              Adjust
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Expense Status Rules */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 font-bold">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <span className="font-bold text-slate-900">Expense Approval Rules: </span>
                <span className="text-slate-600">
                  <span className="font-semibold text-amber-800">Pending:</span> Waiting for PM review ·{" "}
                  <span className="font-semibold text-emerald-800">Approved:</span> Counts toward official spending & reduces remaining budget ·{" "}
                  <span className="font-semibold text-rose-800">Rejected:</span> Excluded from spending with mandatory reason.
                </span>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 self-start md:self-auto rounded-lg bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 border border-emerald-200 shrink-0">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
              <span>Official Spending Verified</span>
            </div>
          </div>
        </div>

        {/* Search and filters for Expense Records */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="relative w-full max-w-md">
            <label htmlFor={searchId} className="sr-only">
              Search expenses
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              id={searchId}
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search by expense code, title, bill ref, vendor, project, activity..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <FilterSelect
              label="Status"
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v as "All" | ExpenseStatus);
                setPage(1);
              }}
              options={[
                { value: "All", label: "All Statuses" },
                { value: "Pending", label: "Pending" },
                { value: "Approved", label: "Approved" },
                { value: "Rejected", label: "Rejected" },
              ]}
            />
            <FilterSelect
              label="Project"
              value={projectFilter}
              onChange={(v) => {
                setProjectFilter(v);
                setActivityFilter("All");
                setPage(1);
              }}
              options={[
                { value: "All", label: "All Projects" },
                ...projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
              ]}
            />
            <FilterSelect
              label="Activity"
              value={activityFilter}
              onChange={(v) => {
                setActivityFilter(v);
                setPage(1);
              }}
              options={[
                { value: "All", label: "All Activities" },
                { value: "SHARED", label: "Shared Costs Only" },
                ...activityOptionsForFilter.map((a) => ({
                  value: a.id,
                  label: `${a.code} · ${a.title}`,
                })),
              ]}
            />
            <FilterSelect
              label="Category"
              value={categoryFilter}
              onChange={(v) => {
                setCategoryFilter(v);
                setPage(1);
              }}
              options={[
                { value: "All", label: "All Categories" },
                ...categories.map((c) => ({ value: c, label: c })),
              ]}
            />
            <div className="flex items-center gap-1.5">
              <label htmlFor="exp-date-from" className="text-xs font-medium text-slate-500">
                From:
              </label>
              <input
                id="exp-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label htmlFor="exp-date-to" className="text-xs font-medium text-slate-500">
                To:
              </label>
              <input
                id="exp-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
            <FilterSelect
              label="Sort"
              value={sortBy}
              onChange={(v) => {
                setSortBy(v);
                setPage(1);
              }}
              options={[
                { value: "newest", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
                { value: "high", label: "Highest amount" },
                { value: "low", label: "Lowest amount" },
              ]}
            />

            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-slate-500">
                Showing <strong className="text-slate-900">{filtered.length}</strong> of {expenses.length} records
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Expense Records Table */}
        {filtered.length === 0 ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <p className="text-base font-bold text-slate-900">
              {hasActiveFilters ? "No matching expenses" : "No expense records yet"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              {hasActiveFilters
                ? "No expenses match your search and filters. Try adjusting or resetting them."
                : "When the Finance Officer submits an expense with a bill, it will appear here for your review."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear Filters
              </button>
            )}
          </section>
        ) : (
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Expense Records</h3>
              <span className="rounded-full border border-blue-200/70 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                {filtered.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1080px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-6 pr-4">Expense</th>
                    <th className="py-3.5 pr-4">Project</th>
                    <th className="py-3.5 pr-4">Activity</th>
                    <th className="py-3.5 pr-4">Category</th>
                    <th className="py-3.5 pr-4">Amount</th>
                    <th className="py-3.5 pr-4">Date & Recorder</th>
                    <th className="py-3.5 pr-4">Bill</th>
                    <th className="py-3.5 pr-4">Status</th>
                    <th className="py-3.5 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((e) => {
                    const project = getProject(e.projectId);
                    const note = project ? periodNote(project, e.date) : null;
                    return (
                      <tr key={e.id} className="align-top transition-colors hover:bg-slate-50/60">
                        <td className="max-w-[260px] py-3.5 pl-6 pr-4">
                          <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                            {e.code}
                          </span>
                          <p className="font-bold text-slate-900 text-sm leading-snug mt-1">{e.title}</p>
                          {e.description && (
                            <p className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">{e.description}</p>
                          )}
                          <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                            Ref: {e.invoiceRef} · {e.payee}
                          </p>
                          {note && (
                            <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {note}
                            </p>
                          )}
                        </td>

                        <td className="max-w-[170px] py-3.5 pr-4 text-xs font-semibold text-slate-800">
                          {project?.name ?? "Unknown project"}
                        </td>

                        <td className="max-w-[200px] py-3.5 pr-4 text-xs text-slate-700">
                          <span
                            className={`inline-block rounded-md border px-2 py-0.5 font-medium ${
                              e.link.kind === "shared"
                                ? "border-violet-200 bg-violet-50 text-violet-700"
                                : "border-slate-200 bg-slate-50 text-slate-700"
                            }`}
                          >
                            {linkText(e.link)}
                          </span>
                        </td>

                        <td className="py-3.5 pr-4 text-xs text-slate-700 whitespace-nowrap">{e.category}</td>

                        <td
                          className={`py-3.5 pr-4 text-sm font-bold whitespace-nowrap font-mono ${
                            e.amount < 0 ? "text-violet-700" : "text-slate-900"
                          }`}
                        >
                          {npr(e.amount)}
                        </td>

                        <td className="py-3.5 pr-4 text-xs whitespace-nowrap">
                          <p className="font-bold text-slate-900">{fmtDate(e.date)}</p>
                          <p className="text-[11px] text-slate-500">{e.recordedBy}</p>
                          {e.claimedBy && (
                            <p className="text-[10px] text-slate-400">Claim: {e.claimedBy}</p>
                          )}
                        </td>

                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          {e.billUrl ? (
                            <button
                              type="button"
                              onClick={() => openBillPreview(e)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 hover:border-blue-300 shadow-2xs transition"
                            >
                              <Paperclip className="h-3.5 w-3.5 text-blue-500" />
                              View Bill
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                              <AlertTriangle className="h-3 w-3" />
                              No bill
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <StatusPill status={e.status} />
                        </td>

                        <td className="py-3.5 pr-6 text-right whitespace-nowrap">
                          {e.status === "Pending" ? (
                            <button
                              type="button"
                              onClick={() => openReview(e)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Review
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDetail(e)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 shadow-2xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View Details
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 text-xs text-slate-600">
              <span>
                Showing <strong className="text-slate-900">{firstShown}</strong> to{" "}
                <strong className="text-slate-900">{lastShown}</strong> of{" "}
                <strong className="text-slate-900">{filtered.length}</strong> records
              </span>
              <div className="flex items-center gap-2">
                <span className="text-slate-500">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        )}

        <p className="text-xs text-slate-400">
          Only approved expenses count in project and activity spending. Pending and rejected expenses do not reduce remaining budgets. Dates are recorded in AD.
        </p>

        {/* MODAL: Project Budget Allocation / Adjustment */}
        {projectBudgetModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Manage project budget"
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {projectBudgetModal.project.code}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-900">
                    {projectBudgetModal.mode === "allocate"
                      ? "Allocate Project Budget"
                      : "Adjust Project Budget"}
                  </h3>
                  <p className="text-xs text-slate-500">{projectBudgetModal.project.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setProjectBudgetModal(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={submitProjectBudget} className="mt-4 space-y-4 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Unallocated Confirmed Funding:</span>
                    <strong className="text-teal-700">{npr(overview.unallocatedConfirmedFunding)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Project Approved Budget Cap:</span>
                    <strong className="text-slate-900">{npr(projectBudgetModal.project.budget)}</strong>
                  </div>
                  {projectBudgetModal.mode === "adjust" && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Already Assigned to Activities:</span>
                      <strong className="text-blue-700">
                        {npr(projectBudgetModal.project.allocatedToActivities)}
                      </strong>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="prj-budget-input" className="block font-bold text-slate-800 mb-1">
                    Allocated Budget (NPR) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="prj-budget-input"
                    type="number"
                    min={projectBudgetModal.mode === "allocate" ? 1 : 0}
                    step="any"
                    value={projectBudgetAmount}
                    onChange={(e) => {
                      setProjectBudgetAmount(e.target.value);
                      setProjectBudgetError("");
                    }}
                    placeholder="e.g. 500000"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="prj-budget-note" className="block font-bold text-slate-800 mb-1">
                    {projectBudgetModal.mode === "adjust" ? (
                      <>
                        Adjustment Reason <span className="text-rose-500">*</span>
                      </>
                    ) : (
                      "Allocation Note (optional)"
                    )}
                  </label>
                  <textarea
                    id="prj-budget-note"
                    rows={2}
                    value={projectBudgetNote}
                    onChange={(e) => {
                      setProjectBudgetNote(e.target.value);
                      setProjectBudgetError("");
                    }}
                    placeholder={
                      projectBudgetModal.mode === "adjust"
                        ? "Explain why this project allocation is being revised..."
                        : "Optional note for audit trail"
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {projectBudgetError && (
                  <p role="alert" className="flex items-start gap-1 font-semibold text-rose-600">
                    <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{projectBudgetError}</span>
                  </p>
                )}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setProjectBudgetModal(null)}
                    className="rounded-xl px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
                  >
                    {isSaving
                      ? "Saving…"
                      : projectBudgetModal.mode === "allocate"
                      ? "Save Allocation"
                      : "Save Adjustment"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: Activity Budget Allocation / Adjustment */}
        {activityBudgetModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Manage activity budget"
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="rounded bg-blue-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {activityBudgetModal.activity.code}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-900">
                    {activityBudgetModal.mode === "allocate"
                      ? "Allocate Activity Budget"
                      : "Adjust Activity Budget"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {activityBudgetModal.activity.title} ({activityBudgetModal.activity.projectName})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivityBudgetModal(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={submitActivityBudget} className="mt-4 space-y-4 text-xs">
                {projectBudgetParent && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Project Allocated Budget:</span>
                      <strong className="text-slate-900">{npr(projectBudgetParent.allocatedBudget)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Available for Activities:</span>
                      <strong className="text-emerald-700">
                        {npr(
                          projectBudgetParent.unallocatedForActivities +
                            activityBudgetModal.activity.allocatedBudget
                        )}
                      </strong>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="act-budget-input" className="block font-bold text-slate-800 mb-1">
                    Activity Budget (NPR) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="act-budget-input"
                    type="number"
                    min={activityBudgetModal.mode === "allocate" ? 1 : 0}
                    step="any"
                    value={activityBudgetAmount}
                    onChange={(e) => {
                      setActivityBudgetAmount(e.target.value);
                      setActivityBudgetError("");
                    }}
                    placeholder="e.g. 200000"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="act-budget-note" className="block font-bold text-slate-800 mb-1">
                    {activityBudgetModal.mode === "adjust" ? (
                      <>
                        Adjustment Reason <span className="text-rose-500">*</span>
                      </>
                    ) : (
                      "Allocation Note (optional)"
                    )}
                  </label>
                  <textarea
                    id="act-budget-note"
                    rows={2}
                    value={activityBudgetNote}
                    onChange={(e) => {
                      setActivityBudgetNote(e.target.value);
                      setActivityBudgetError("");
                    }}
                    placeholder={
                      activityBudgetModal.mode === "adjust"
                        ? "Explain why this activity budget is being updated..."
                        : "Optional note for audit trail"
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {activityBudgetError && (
                  <p role="alert" className="flex items-start gap-1 font-semibold text-rose-600">
                    <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{activityBudgetError}</span>
                  </p>
                )}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setActivityBudgetModal(null)}
                    className="rounded-xl px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-xl bg-blue-600 px-4 py-2 font-bold text-white hover:bg-blue-700 cursor-pointer disabled:opacity-60"
                  >
                    {isSaving
                      ? "Saving…"
                      : activityBudgetModal.mode === "allocate"
                      ? "Save Allocation"
                      : "Save Adjustment"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 1: PENDING EXPENSE REVIEW */}
        {review && reviewProject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Review Expense"
              className="relative w-full max-w-2xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl overflow-hidden my-6"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-lg font-bold text-slate-900">Review Expense</h3>
                    <span className="rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 px-2.5 py-0.5 text-xs font-bold flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Pending Review
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900 leading-snug">{review.title}</h4>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    <span className="font-mono font-bold text-blue-600">{review.code}</span> · {reviewProject.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReview(null)}
                  aria-label="Close dialog"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 max-h-[65vh] space-y-4 overflow-y-auto pr-1 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Amount</span>
                    <p className="text-xl font-bold text-slate-900 font-mono mt-0.5">{npr(review.amount)}</p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Category</span>
                    <p className="text-sm font-bold text-slate-900 mt-1">{review.category}</p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 sm:col-span-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Linked Activity</span>
                    <p className="text-sm font-semibold text-slate-900 mt-0.5 flex items-center gap-1.5">
                      <span className="font-mono font-bold text-blue-600">
                        {review.link.kind === "activity" ? review.link.code : "Shared Cost"}
                      </span>
                      <span>·</span>
                      <span>{review.link.kind === "activity" ? review.link.name : review.link.category}</span>
                    </p>
                  </div>

                  {review.description && (
                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 sm:col-span-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Description</span>
                      <p className="mt-0.5 text-slate-700">{review.description}</p>
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Recorded By</span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{review.recordedBy}</p>
                    <span className="text-[11px] text-slate-400 font-medium">{review.recordedByRole}</span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Vendor / Claim</span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{review.payee}</p>
                    <span className="text-[11px] text-slate-400 font-medium">
                      {review.claimedBy ? `Claim by ${review.claimedBy}` : "Direct organization cost"}
                    </span>
                  </div>
                </div>

                {review.notes && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Notes</span>
                    <p className="mt-0.5 text-slate-700">{review.notes}</p>
                  </div>
                )}

                {/* Bill / Invoice Card */}
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-900">Bill / Invoice</span>
                    {review.billUrl ? (
                      <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                        Bill Attached
                      </span>
                    ) : (
                      <span className="rounded-full bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 text-[10px] font-bold">
                        Bill Missing
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 font-bold">
                        <FileText className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 font-mono truncate">{review.billFile}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          Ref: {review.invoiceRef} · Payee: {review.payee}
                        </p>
                      </div>
                    </div>

                    {review.billUrl && (
                      <button
                        type="button"
                        onClick={() => openBillPreview(review)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition cursor-pointer shadow-xs shrink-0"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Bill
                      </button>
                    )}
                  </div>
                </div>

                {/* Rejection reason */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="expense-reject-reason" className="text-xs font-bold text-slate-800">
                      Rejection reason <span className="text-slate-400 font-normal">(required if rejecting)</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {rejectionPresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setReviewRejectReason(preset);
                          setReviewActionError("");
                        }}
                        className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-0.5 text-left text-[11px] text-slate-600 hover:bg-slate-100 transition"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>

                  <textarea
                    id="expense-reject-reason"
                    rows={2}
                    value={reviewRejectReason}
                    onChange={(e) => {
                      setReviewRejectReason(e.target.value);
                      if (e.target.value.trim()) setReviewActionError("");
                    }}
                    placeholder="Enter reason for rejection..."
                    className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-100"
                  />

                  {reviewActionError && (
                    <p role="alert" className="mt-1 flex items-center gap-1 text-xs font-semibold text-rose-600">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {reviewActionError}
                    </p>
                  )}
                </div>

                {/* Budget Context */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-[11px] text-slate-600 space-y-1">
                  <p>
                    Project <strong>{reviewProject.name}</strong> allocated budget: <strong>{npr(reviewProject.allocatedBudget)}</strong> · Approved so far: <strong>{npr(reviewProject.approvedExpenses)}</strong> · After approval:{" "}
                    <strong className={reviewProjectExceeds ? "text-rose-700" : "text-emerald-700"}>
                      {npr(reviewProject.approvedExpenses + review.amount)}
                    </strong>.
                  </p>
                  {reviewActivity && (
                    <p>
                      Activity <strong>{reviewActivity.code}</strong> allocated budget: <strong>{npr(reviewActivity.allocatedBudget)}</strong> · Approved so far: <strong>{npr(reviewActivity.approvedExpenses)}</strong> · After approval:{" "}
                      <strong className={reviewActivityExceeds ? "text-rose-700" : "text-emerald-700"}>
                        {npr(reviewActivity.approvedExpenses + review.amount)}
                      </strong>.
                    </p>
                  )}
                </div>

                {reviewPeriodNote && (
                  <p className="flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-[11px] font-semibold text-amber-800">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {reviewPeriodNote}
                  </p>
                )}

                {reviewIsOwn && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                    You recorded this expense yourself, so you cannot approve it. Ask another manager to review it.
                  </p>
                )}

                {reviewExceeds && (
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                    <input
                      type="checkbox"
                      checked={overAck}
                      onChange={(e) => {
                        setOverAck(e.target.checked);
                        setReviewActionError("");
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                    />
                    <span>
                      <strong>Spending exceeds the allocated budget.</strong> I acknowledge this overrun and authorize approval.
                    </span>
                  </label>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setReview(null)}
                  className="cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleReviewReject}
                    disabled={isSaving}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition shadow-2xs disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                    Reject
                  </button>

                  <button
                    type="button"
                    onClick={handleReviewApprove}
                    disabled={isSaving || reviewIsOwn || !review.billUrl}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-xs disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Check className="h-4 w-4" />
                    {isSaving ? "Saving…" : "Approve Expense"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 2: BILL PREVIEW */}
        {previewBill && previewBill.billUrl && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Bill preview"
              className="relative w-full max-w-3xl rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white shadow-2xl my-6"
            >
              <div className="flex items-start justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-bold">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-white truncate">{previewBill.title}</h3>
                      <span className="rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 px-2 py-0.5 text-[10px] font-bold font-mono shrink-0">
                        {previewBill.code}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 font-mono mt-0.5 truncate">
                      {previewBill.billFile} · Ref: {previewBill.invoiceRef} · Payee: {previewBill.payee}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewBill(null)}
                  aria-label="Close preview"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="relative my-4 flex min-h-[300px] max-h-[500px] items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
                {isPdf(previewBill.billUrl, previewBill.billFile) ? (
                  <iframe
                    src={previewBill.billUrl}
                    title={previewBill.billFile}
                    className="h-[460px] w-full rounded-lg bg-white"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewBill.billUrl}
                    alt={previewBill.title}
                    className="max-h-[460px] w-auto max-w-full rounded-lg object-contain shadow-md"
                  />
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs">
                <div className="flex items-center gap-3 text-slate-400 flex-wrap">
                  <span>
                    Amount: <strong className="text-emerald-400 font-mono text-sm">{npr(previewBill.amount)}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Recorded by: <strong className="text-white">{previewBill.recordedBy}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/manager/documents?search=${encodeURIComponent(previewBill.invoiceRef)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition"
                  >
                    <Files className="h-3.5 w-3.5" />
                    Documents Archive
                  </Link>
                  <a
                    href={previewBill.billUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={previewBill.billFile}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500 transition shadow-xs cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewBill(null)}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 3: VIEW DETAILS */}
        {detail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Expense details"
              className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                    <Receipt className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{detail.title}</h3>
                    <p className="text-xs text-slate-500">
                      {detail.code} · {getProject(detail.projectId)?.name ?? "Unknown project"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  aria-label="Close dialog"
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto pr-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={detail.status} />
                  {detail.status === "Approved" && (
                    <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Counted in Official Spending
                    </span>
                  )}
                  {detail.status === "Rejected" && (
                    <span className="rounded-full bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 text-[10px] font-bold">
                      Excluded from Spending
                    </span>
                  )}
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-400">Amount</dt>
                    <dd className="text-sm font-bold text-slate-900 font-mono">{npr(detail.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-400">Expense Date</dt>
                    <dd className="font-semibold text-slate-900">{fmtDate(detail.date)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-400">Category</dt>
                    <dd className="font-semibold text-slate-900">{detail.category}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-400">Vendor / Payee</dt>
                    <dd className="font-semibold text-slate-900">{detail.payee}</dd>
                  </div>
                  <div className="col-span-2 border-t border-slate-200/60 pt-2">
                    <dt className="text-[10px] font-semibold uppercase text-slate-400">Linked to</dt>
                    <dd className="font-semibold text-slate-900">{linkText(detail.link)}</dd>
                  </div>
                  {detail.description && (
                    <div className="col-span-2 border-t border-slate-200/60 pt-2">
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Description</dt>
                      <dd className="text-slate-700">{detail.description}</dd>
                    </div>
                  )}
                  {detail.notes && (
                    <div className="col-span-2 border-t border-slate-200/60 pt-2">
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Notes</dt>
                      <dd className="text-slate-700">{detail.notes}</dd>
                    </div>
                  )}
                </dl>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                      <FileText className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 font-mono truncate">{detail.billFile}</p>
                      <p className="text-[11px] text-slate-400">Ref: {detail.invoiceRef}</p>
                    </div>
                  </div>
                  {detail.billUrl && (
                    <button
                      type="button"
                      onClick={() => openBillPreview(detail)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 transition shrink-0"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Bill
                    </button>
                  )}
                </div>

                {detail.rejectionReason && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                    <p className="font-bold">Rejection Reason</p>
                    <p className="mt-0.5">{detail.rejectionReason}</p>
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center justify-end border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
