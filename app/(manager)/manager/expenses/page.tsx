"use client";

import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import StatCard from "@/components/StatCard";
import { npr } from "@/lib/format";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Download,
  Eye,
  FileCheck2,
  Files,
  FileText,
  History,
  Info,
  Layers,
  Lock,
  Paperclip,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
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
  requestExpenseCorrectionNotice,
  approveSharedCost,
  rejectSharedCost,
  initiateProjectClosure,
  approveProjectClosure,
  rejectProjectClosure,
} from "@/app/actions/manager/expenses";
import type {
  ActivityBudgetInfo,
  BudgetHistoryEntry,
  CategoryReportRow,
  ClosureSettlementChoice,
  Expense,
  ExpenseLink,
  ExpenseStatus,
  MonthlyReportRow,
  ProjectClosureRecord,
  ProjectInfo,
  SharedCostItem,
} from "@/app/actions/manager/expenses";
import type { FundingOverview } from "@/lib/budget-metrics";

const PAGE_SIZE = 10;

type MainTab =
  | "overview"
  | "project-budgets"
  | "activity-budgets"
  | "expense-records"
  | "shared-costs"
  | "financial-reports"
  | "project-closure";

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
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-600",
};

const settlementLabels: Record<ClosureSettlementChoice, string> = {
  RETURN_TO_DONOR: "Return Unspent Balance to Donor",
  CARRY_FORWARD: "Carry Forward (Per Donor Agreement)",
  REALLOCATE_WITH_APPROVAL: "Reallocate with Written Donor Approval",
  NO_BALANCE: "Zero Remaining Balance",
};

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------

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
// Small UI Building Blocks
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
        className="max-w-[220px] cursor-pointer rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white"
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

  // Data from DB
  const [fundingOverview, setFundingOverview] = useState<FundingOverview | null>(null);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [activities, setActivities] = useState<ActivityBudgetInfo[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [sharedCosts, setSharedCosts] = useState<SharedCostItem[]>([]);
  const [budgetHistory, setBudgetHistory] = useState<BudgetHistoryEntry[]>([]);
  const [closures, setClosures] = useState<ProjectClosureRecord[]>([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState<CategoryReportRow[]>([]);
  const [monthlyBreakdown, setMonthlyBreakdown] = useState<MonthlyReportRow[]>([]);
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string } | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSaving, startSaving] = useTransition();

  // Active section tab
  const [activeTab, setActiveTab] = useState<MainTab>("overview");

  // Activity Budgets project filter
  const [activityProjectId, setActivityProjectId] = useState<string>("");

  // Expense Records search, sub-tab & filters
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | ExpenseStatus>("All");
  const [projectFilter, setProjectFilter] = useState("All");
  const [activityFilter, setActivityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  // Shared Costs filter
  const [sharedStatusFilter, setSharedStatusFilter] = useState<"All" | ExpenseStatus>("All");

  // Modals: Project / Activity Budget
  const [projectBudgetModal, setProjectBudgetModal] = useState<{
    mode: "allocate" | "adjust";
    project: ProjectInfo;
  } | null>(null);
  const [projectBudgetAmount, setProjectBudgetAmount] = useState("");
  const [projectBudgetNote, setProjectBudgetNote] = useState("");
  const [projectBudgetError, setProjectBudgetError] = useState("");
  const [projectDetailModal, setProjectDetailModal] = useState<ProjectInfo | null>(null);

  const [activityBudgetModal, setActivityBudgetModal] = useState<{
    mode: "allocate" | "adjust";
    activity: ActivityBudgetInfo;
  } | null>(null);
  const [activityBudgetAmount, setActivityBudgetAmount] = useState("");
  const [activityBudgetNote, setActivityBudgetNote] = useState("");
  const [activityBudgetError, setActivityBudgetError] = useState("");

  // Modals: Expense Review / Details / Bill Preview / Correction Notice
  const [detail, setDetail] = useState<Expense | null>(null);
  const [review, setReview] = useState<Expense | null>(null);
  const [reviewRejectReason, setReviewRejectReason] = useState("");
  const [reviewActionError, setReviewActionError] = useState("");
  const [overAck, setOverAck] = useState(false);
  const [previewBill, setPreviewBill] = useState<Expense | null>(null);
  const [correctionModal, setCorrectionModal] = useState<Expense | null>(null);
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionError, setCorrectionError] = useState("");

  // Modal: Shared Cost Review
  const [sharedReview, setSharedReview] = useState<SharedCostItem | null>(null);
  const [sharedRejectReason, setSharedRejectReason] = useState("");
  const [sharedOverAck, setSharedOverAck] = useState(false);
  const [sharedError, setSharedError] = useState("");

  // Modal: Project Closure Initiate & Review
  const [closureModalProject, setClosureModalProject] = useState<ProjectInfo | null>(null);
  const [closureMethod, setClosureMethod] = useState<ClosureSettlementChoice>("RETURN_TO_DONOR");
  const [closureAgreementRef, setClosureAgreementRef] = useState("");
  const [closureNotes, setClosureNotes] = useState("");
  const [closureFormError, setClosureFormError] = useState("");

  const [closureReview, setClosureReview] = useState<ProjectClosureRecord | null>(null);
  const [closureReviewNote, setClosureReviewNote] = useState("");
  const [closureReviewError, setClosureReviewError] = useState("");

  const [toast, setToast] = useState<{
    type: "success" | "warn";
    title: string;
    message: string;
  } | null>(null);

  function applyPayload(data: NonNullable<Awaited<ReturnType<typeof getExpensePageData>> & { ok: true }>["data"]) {
    setFundingOverview(data.fundingOverview);
    setProjects(data.projects);
    setActivities(data.activities);
    setExpenses(data.expenses);
    setSharedCosts(data.sharedCosts);
    setBudgetHistory(data.budgetHistory);
    setClosures(data.closures);
    setCategoryBreakdown(data.categoryBreakdown);
    setMonthlyBreakdown(data.monthlyBreakdown);
    setCurrentUser(data.currentUser);
    setActivityProjectId((prev) =>
      prev && data.projects.some((p) => p.id === prev)
        ? prev
        : data.projects[0]?.id ?? ""
    );
  }

  async function loadData() {
    const res = await getExpensePageData();
    if (!res.ok) {
      setLoadError(res.error);
      setLoading(false);
      return;
    }
    applyPayload(res.data);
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
      applyPayload(res.data);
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
    totalApprovedDirectExpenses: 0,
    totalApprovedSharedCosts: 0,
    totalPendingExpenses: 0,
    totalPendingDirectExpenses: 0,
    totalPendingSharedCosts: 0,
    remainingAllocatedBudget: 0,
    remainingConfirmedFunding: 0,
    utilizationPct: 0,
    pendingCount: 0,
    pendingSharedCount: 0,
  };

  const overrunProjects = projects.filter((p) => p.isOverrun);
  const overrunActivities = activities.filter((a) => a.isOverrun);
  const categories = Array.from(new Set(expenses.map((e) => e.category))).sort();

  const selectedActivityProject =
    projects.find((p) => p.id === activityProjectId) ?? projects[0] ?? null;

  const visibleActivitiesForTab = selectedActivityProject
    ? activities.filter((a) => a.projectId === selectedActivityProject.id)
    : activities;

  const activityOptionsForFilter =
    projectFilter === "All"
      ? activities
      : activities.filter((a) => a.projectId === projectFilter);

  // Filter, sort, paginate Expense Records
  const q = searchQuery.trim().toLowerCase();
  const filteredExpenses = expenses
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

  const totalPages = Math.max(1, Math.ceil(filteredExpenses.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredExpenses.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const firstShown = filteredExpenses.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastShown = Math.min(currentPage * PAGE_SIZE, filteredExpenses.length);

  const expenseTabCounts = {
    All: expenses.length,
    Pending: expenses.filter((e) => e.status === "Pending").length,
    Approved: expenses.filter((e) => e.status === "Approved").length,
    Rejected: expenses.filter((e) => e.status === "Rejected").length,
    Withdrawn: expenses.filter((e) => e.status === "Withdrawn").length,
  };

  const filteredSharedCosts = sharedCosts.filter(
    (sc) => sharedStatusFilter === "All" || sc.status === sharedStatusFilter
  );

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
      setProjectBudgetError("Enter a reason for editing this project budget.");
      return;
    }

    const modal = projectBudgetModal;
    startSaving(async () => {
      const res =
        modal.mode === "allocate"
          ? await allocateProjectBudget(modal.project.id, val, projectBudgetNote)
          : await adjustProjectBudget(modal.project.id, val, projectBudgetNote);
      if (!res.ok) return setProjectBudgetError(res.error);

      await loadData();
      setProjectBudgetModal(null);
      setToast({
        type: "success",
        title:
          modal.mode === "allocate"
            ? `Allocated budget to ${modal.project.code}`
            : `Updated budget for ${modal.project.code}`,
        message: `${res.data.projectName} budget is now ${npr(res.data.allocatedBudget)}.`,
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
          ? "Enter an activity budget greater than 0 NPR."
          : "Adjusted activity budget cannot be negative."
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
      if (!res.ok) return setActivityBudgetError(res.error);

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
  const reviewDuplicate = review
    ? expenses.find((e) => {
        if (e.id === review.id || e.status === "Rejected" || e.status === "Withdrawn") return false;
        const eInv = e.invoiceRef.trim().toLowerCase();
        const rInv = review.invoiceRef.trim().toLowerCase();
        const ePayee = e.payee.trim().toLowerCase();
        const rPayee = review.payee.trim().toLowerCase();
        if (!eInv || !rInv || !ePayee || !rPayee) return false;
        if (eInv === "not recorded" || ePayee === "not recorded") return false;
        return eInv === rInv && ePayee === rPayee;
      })
    : undefined;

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
        message: `${res.data.recordedBy} will see the reason and can submit a corrected voucher.`,
      });
    });
  }

  function submitCorrectionNotice(e: React.FormEvent) {
    e.preventDefault();
    if (!correctionModal) return;
    if (!correctionReason.trim()) {
      setCorrectionError("Describe why a correction / reversal entry is needed.");
      return;
    }
    const target = correctionModal;
    startSaving(async () => {
      const res = await requestExpenseCorrectionNotice(target.id, correctionReason);
      if (!res.ok) return setCorrectionError(res.error);

      await loadData();
      setCorrectionModal(null);
      setDetail(null);
      setToast({
        type: "success",
        title: `Correction requested for ${res.data.code}`,
        message: `${res.data.recipientName} has been notified to submit a reversal entry in Finance Expenses.`,
      });
    });
  }

  // Shared Cost Review
  function openSharedReview(sc: SharedCostItem) {
    setSharedReview(sc);
    setSharedRejectReason("");
    setSharedOverAck(false);
    setSharedError("");
  }

  const sharedReviewExceeds = sharedReview
    ? sharedReview.projectShares.some((share) => {
        const p = getProject(share.projectId);
        if (!p || p.allocatedBudget <= 0) return false;
        return p.approvedExpenses + share.amount > p.allocatedBudget;
      })
    : false;
  const sharedReviewIsOwn =
    !!sharedReview && sharedReview.createdById === currentUser?.id;

  function handleApproveSharedCost() {
    if (!sharedReview) return;
    if (sharedReviewIsOwn) {
      setSharedError("You submitted this shared cost yourself, so another manager must approve it.");
      return;
    }
    if (sharedReviewExceeds && !sharedOverAck) {
      setSharedError("Tick the box to acknowledge an allocated project budget overrun.");
      return;
    }
    const target = sharedReview;
    startSaving(async () => {
      const res = await approveSharedCost(target.id, sharedOverAck);
      if (!res.ok) return setSharedError(res.error);

      await loadData();
      setSharedReview(null);
      setToast({
        type: "success",
        title: `${res.data.code} approved`,
        message: `${npr(res.data.totalAmount)} added to approved project spending.`,
      });
    });
  }

  function handleRejectSharedCost() {
    if (!sharedReview) return;
    if (!sharedRejectReason.trim()) {
      setSharedError("Rejection reason is required.");
      return;
    }
    const target = sharedReview;
    startSaving(async () => {
      const res = await rejectSharedCost(target.id, sharedRejectReason);
      if (!res.ok) return setSharedError(res.error);

      await loadData();
      setSharedReview(null);
      setToast({
        type: "warn",
        title: `${res.data.code} rejected`,
        message: "Shared cost allocation rejected and excluded from spending.",
      });
    });
  }

  // Project Closure Handlers
  function openInitiateClosure(project: ProjectInfo) {
    setClosureModalProject(project);
    setClosureMethod(
      project.remainingConfirmedFunding > 0 ? "RETURN_TO_DONOR" : "NO_BALANCE"
    );
    setClosureAgreementRef("");
    setClosureNotes("");
    setClosureFormError("");
  }

  function submitInitiateClosure(e: React.FormEvent) {
    e.preventDefault();
    if (!closureModalProject) return;
    if (!closureNotes.trim()) {
      setClosureFormError("Enter donor agreement settlement details.");
      return;
    }
    const p = closureModalProject;
    startSaving(async () => {
      const res = await initiateProjectClosure({
        projectId: p.id,
        settlementMethod: closureMethod,
        agreementRef: closureAgreementRef,
        decisionNotes: closureNotes,
      });
      if (!res.ok) return setClosureFormError(res.error);

      await loadData();
      setClosureModalProject(null);
      setToast({
        type: "success",
        title: `Closure initiated for ${res.data.projectName}`,
        message: "Review and finalize closure approval once verified.",
      });
    });
  }

  function handleApproveClosure() {
    if (!closureReview) return;
    const target = closureReview;
    startSaving(async () => {
      const res = await approveProjectClosure(target.id, closureReviewNote);
      if (!res.ok) return setClosureReviewError(res.error);

      await loadData();
      setClosureReview(null);
      setToast({
        type: "success",
        title: `${res.data.projectName} closed`,
        message: "Project marked COMPLETED and closure recorded in Audit Log.",
      });
    });
  }

  function handleRejectClosure() {
    if (!closureReview) return;
    if (!closureReviewNote.trim()) {
      setClosureReviewError("Enter a reason to reject/return this closure.");
      return;
    }
    const target = closureReview;
    startSaving(async () => {
      const res = await rejectProjectClosure(target.id, closureReviewNote);
      if (!res.ok) return setClosureReviewError(res.error);

      await loadData();
      setClosureReview(null);
      setToast({
        type: "warn",
        title: `${res.data.projectName} closure returned`,
        message: "Closure marked Rejected.",
      });
    });
  }

  if (loading) {
    return <main className="flex w-full min-w-0 flex-col gap-6 p-6 sm:p-8 text-sm text-slate-500">Loading budgets and expenses…</main>;
  }
  if (loadError) {
    return <main className="flex w-full min-w-0 flex-col gap-6 p-6 sm:p-8 text-sm font-semibold text-rose-600">{loadError}</main>;
  }

  const projectBudgetParent = activityBudgetModal
    ? getProject(activityBudgetModal.activity.projectId)
    : undefined;

  const tabs: { id: MainTab; label: string; subtitle: string; badge?: number }[] = [
    { id: "overview", label: "Overview", subtitle: "Summary & workflow" },
    { id: "project-budgets", label: "Project Budgets", subtitle: "Project-wise allocation" },
    { id: "activity-budgets", label: "Activity Budgets", subtitle: "Activity-wise allocation" },
    {
      id: "expense-records",
      label: "Expense Records",
      subtitle: "Review and approval",
      badge: overview.pendingCount,
    },
    {
      id: "shared-costs",
      label: "Shared Costs",
      subtitle: "Shared expense allocation",
      badge: overview.pendingSharedCount,
    },
    { id: "financial-reports", label: "Financial Reports", subtitle: "Spending & cost analysis" },
    { id: "project-closure", label: "Project Closure", subtitle: "Remaining fund settlement" },
  ];

  return (
    <>
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-6 py-4 shadow-xs sm:px-8">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Expenses & Budget Management
          </h2>
          <p className="text-xs text-slate-500">
            Manage project budgets, activity allocations, expenses and financial performance.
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
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-sm ${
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

        {/* 4 Core KPI Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Confirmed Funding"
            value={npr(overview.totalConfirmedFunding)}
            note={`Allocated: ${npr(overview.totalAllocatedProjectBudget)} · Free: ${npr(overview.unallocatedConfirmedFunding)}`}
            icon={<Coins className="h-5 w-5" />}
            tone="emerald"
            onClick={() => setActiveTab("project-budgets")}
          />
          <StatCard
            label="Approved Expenses"
            value={npr(overview.totalApprovedExpenses)}
            note={`Direct ${npr(overview.totalApprovedDirectExpenses)} + Shared ${npr(overview.totalApprovedSharedCosts)}`}
            icon={<Receipt className="h-5 w-5" />}
            tone="blue"
            onClick={() => {
              setActiveTab("expense-records");
              setStatusFilter("Approved");
              setPage(1);
            }}
          />
          <StatCard
            label="Remaining Funding"
            value={npr(overview.remainingConfirmedFunding)}
            note={`Confirmed Funding minus Approved Spending (${overview.utilizationPct}% used)`}
            icon={<Wallet className="h-5 w-5" />}
            tone={overview.remainingConfirmedFunding < 0 ? "rose" : "teal"}
            danger={overview.remainingConfirmedFunding < 0}
            onClick={() => setActiveTab("financial-reports")}
          />
          <StatCard
            label="Pending Expenses"
            value={npr(overview.totalPendingExpenses)}
            note={`${overview.pendingCount} voucher(s) + ${overview.pendingSharedCount} shared cost(s) awaiting PM`}
            icon={<Clock className="h-5 w-5" />}
            tone="amber"
            highlight={overview.pendingCount + overview.pendingSharedCount > 0}
            onClick={() => {
              setActiveTab("expense-records");
              setStatusFilter("Pending");
              setPage(1);
            }}
          />
        </div>

        {/* Section Tabs Bar */}
        <nav
          aria-label="Expenses & Budget Management sections"
          className="flex flex-wrap gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xs"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-left transition ${
                  isActive
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? "bg-amber-400 text-slate-950"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-[10px] ${
                      isActive ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    {tab.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Budget Overrun Alert Banner (shown on Overview & Budget tabs) */}
        {(overrunProjects.length > 0 ||
          overrunActivities.length > 0 ||
          overview.unallocatedConfirmedFunding < 0) &&
          (activeTab === "overview" ||
            activeTab === "project-budgets" ||
            activeTab === "activity-budgets") && (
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

        {/* ============================================================== */}
        {/* TAB 0: OVERVIEW                                                */}
        {/* ============================================================== */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="flex items-start gap-3 rounded-2xl border border-blue-200/70 bg-blue-50/70 p-4 text-blue-900">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
              <div className="text-xs leading-relaxed">
                <p className="text-sm font-bold">SAKSHYA Financial Management Flow</p>
                <p className="mt-1 opacity-90">
                  <strong>Confirmed Funding</strong> (from the Funding module) →{" "}
                  <strong>Project Budget &amp; Activity Allocations</strong> (PM) →{" "}
                  <strong>Expense &amp; Shared Cost Submission</strong> (Finance Officer) →{" "}
                  <strong>PM Approval / Rejection</strong> →{" "}
                  <strong>Financial Reports, Cost per Result &amp; Project Closure</strong>. Only Manager-approved records affect remaining funding and Donor reports.
                </p>
              </div>
            </div>

            {/* 6 Quick Navigation Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  id: "project-budgets" as MainTab,
                  title: "Project Budgets",
                  desc: "Compare planned budget vs confirmed funding, allocate & edit project budgets, and view audit history.",
                  stat: `${projects.length} project(s) · ${npr(overview.unallocatedConfirmedFunding)} unallocated`,
                  icon: <Layers className="h-5 w-5 text-blue-600" />,
                },
                {
                  id: "activity-budgets" as MainTab,
                  title: "Activity Budgets",
                  desc: "Select a project to distribute its budget across activities, linked targets, and remaining balances.",
                  stat: `${activities.length} active activity line(s)`,
                  icon: <FileCheck2 className="h-5 w-5 text-emerald-600" />,
                },
                {
                  id: "expense-records" as MainTab,
                  title: "Expense Records",
                  desc: "Inspect bills, review Finance submissions, approve/reject with reason, or request reversal corrections.",
                  stat: `${overview.pendingCount} pending · ${expenseTabCounts.Approved} approved`,
                  icon: <Receipt className="h-5 w-5 text-amber-600" />,
                },
                {
                  id: "shared-costs" as MainTab,
                  title: "Shared Costs",
                  desc: "Review overhead splits (Equal, Proportional, Manual) across projects/activities before they enter spending.",
                  stat: `${overview.pendingSharedCount} pending shared allocation(s)`,
                  icon: <Scale className="h-5 w-5 text-violet-600" />,
                },
                {
                  id: "financial-reports" as MainTab,
                  title: "Financial Reports",
                  desc: "Project, activity, category, and monthly approved spending analysis plus verified Cost per Result.",
                  stat: `${overview.utilizationPct}% budget utilization`,
                  icon: <BarChart3 className="h-5 w-5 text-indigo-600" />,
                },
                {
                  id: "project-closure" as MainTab,
                  title: "Project Closure",
                  desc: "Settle remaining balances per donor agreement (return, carry forward, reallocate) and finalize closure.",
                  stat: `${closures.filter((c) => c.status === "Pending Approval").length} closure review(s)`,
                  icon: <Lock className="h-5 w-5 text-slate-700" />,
                },
              ].map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setActiveTab(card.id)}
                  className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-xs transition hover:border-blue-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 border border-slate-100">
                        {card.icon}
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-slate-900">{card.title}</h3>
                    <p className="mt-1 text-xs text-slate-500 leading-relaxed">{card.desc}</p>
                  </div>
                  <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-slate-700">
                    {card.stat}
                  </p>
                </button>
              ))}
            </div>

            {/* Project Snapshot Table */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Live Project Financial Health Snapshot
                  </h3>
                  <p className="text-xs text-slate-500">
                    Approved spending combines direct approved expenses and approved shared cost allocations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("project-budgets")}
                  className="cursor-pointer text-xs font-bold text-blue-600 hover:underline"
                >
                  Manage Budgets →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[840px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pl-6 pr-4">Project</th>
                      <th className="py-3 pr-4 text-right">Planned Budget</th>
                      <th className="py-3 pr-4 text-right">Confirmed Funding</th>
                      <th className="py-3 pr-4 text-right">Allocated</th>
                      <th className="py-3 pr-4 text-right">Approved Spending</th>
                      <th className="py-3 pr-6 text-right">Remaining Funding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {projects.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60">
                        <td className="py-3 pl-6 pr-4">
                          <span className="font-mono text-[10px] font-bold text-blue-600">{p.code}</span>
                          <p className="font-bold text-slate-900">{p.name}</p>
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-slate-600">{npr(p.budget)}</td>
                        <td className="py-3 pr-4 text-right font-mono font-semibold text-emerald-700">{npr(p.confirmedFunding)}</td>
                        <td className="py-3 pr-4 text-right font-mono font-semibold text-slate-900">{npr(p.allocatedBudget)}</td>
                        <td className="py-3 pr-4 text-right font-mono font-bold text-blue-700">{npr(p.approvedExpenses)}</td>
                        <td className={`py-3 pr-6 text-right font-mono font-bold ${p.remainingConfirmedFunding < 0 ? "text-rose-600" : "text-slate-900"}`}>
                          {npr(p.remainingConfirmedFunding)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB A: PROJECT BUDGETS                                         */}
        {/* ============================================================== */}
        {activeTab === "project-budgets" && (
          <div className="space-y-6">
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-amber-900">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold">Planned Budget vs Confirmed Funding</p>
                <p className="mt-0.5">
                  Even if a project&apos;s Planned Budget is higher (e.g., NPR 5L planned vs NPR 4L confirmed), spendable allocations are strictly capped by{" "}
                  <strong>Confirmed Funding</strong> ({npr(overview.totalConfirmedFunding)} organization-wide). Budgets cannot be reduced below already-approved spending or activity allocations.
                </p>
              </div>
            </div>

            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Project Budgets</h3>
                  <p className="text-xs text-slate-500">
                    Create or edit project budget allocations and inspect remaining funds.
                  </p>
                </div>
                <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
                  Unallocated Confirmed Funding: {npr(overview.unallocatedConfirmedFunding)}
                </span>
              </div>

              {projects.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No active projects found.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1040px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 pl-6 pr-4">Project</th>
                        <th className="py-3 pr-4 text-right">Planned Budget</th>
                        <th className="py-3 pr-4 text-right">Confirmed Funding</th>
                        <th className="py-3 pr-4 text-right">Allocated</th>
                        <th className="py-3 pr-4 text-right">Activity Alloc.</th>
                        <th className="py-3 pr-4 text-right">Unallocated Pool</th>
                        <th className="py-3 pr-4 text-right">Approved Spend</th>
                        <th className="py-3 pr-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {projects.map((p) => {
                        const fundingShortfall = p.budget > p.confirmedFunding;
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/60 transition">
                            <td className="py-3.5 pl-6 pr-4">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                  {p.code}
                                </span>
                                <span className="font-bold text-slate-900">{p.name}</span>
                              </div>
                              {fundingShortfall && (
                                <p className="mt-0.5 text-[10px] font-semibold text-amber-700">
                                  Confirmed funding is {npr(p.budget - p.confirmedFunding)} below planned budget
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono text-slate-700 whitespace-nowrap">
                              {npr(p.budget)}
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono font-semibold text-emerald-700 whitespace-nowrap">
                              {npr(p.confirmedFunding)}
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                              {npr(p.allocatedBudget)}
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono text-slate-700 whitespace-nowrap">
                              {npr(p.allocatedToActivities)}
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono font-semibold text-teal-700 whitespace-nowrap">
                              {npr(p.unallocatedForActivities)}
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono font-bold text-blue-700 whitespace-nowrap">
                              {npr(p.approvedExpenses)}
                            </td>
                            <td className="py-3.5 pr-6 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setProjectDetailModal(p)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  <Eye className="h-3 w-3" />
                                  Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openProjectBudgetModal(p)}
                                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                                    p.allocatedBudget === 0
                                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                      : "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                                  }`}
                                >
                                  {p.allocatedBudget === 0 ? (
                                    <>
                                      <Plus className="h-3 w-3" />
                                      Create Budget
                                    </>
                                  ) : (
                                    <>
                                      <Pencil className="h-3 w-3" />
                                      Edit Budget
                                    </>
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Budget Audit History */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
                <History className="h-4 w-4 text-slate-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Budget Change History</h3>
                  <p className="text-xs text-slate-500">
                    Immutable audit trail of project &amp; activity budget allocations and adjustments.
                  </p>
                </div>
              </div>
              {budgetHistory.filter((h) => h.module === "BUDGET" || h.module === "PROJECT").length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No budget allocation or edit logs recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {budgetHistory
                    .filter((h) => h.module === "BUDGET" || h.module === "PROJECT")
                    .slice(0, 15)
                    .map((h) => (
                      <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs">
                        <div>
                          <p className="font-bold text-slate-900">
                            {h.action} ·{" "}
                            <span className="font-mono text-blue-700">
                              {h.activityCode || h.projectCode || "BUDGET"}
                            </span>{" "}
                            {h.activityTitle || h.projectName || ""}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {typeof h.previousBudget === "number" && typeof h.newBudget === "number"
                              ? `${npr(h.previousBudget)} → ${npr(h.newBudget)}`
                              : ""}
                            {h.reason ? ` · Reason: ${h.reason}` : ""}
                          </p>
                        </div>
                        <div className="text-right text-[11px] text-slate-500">
                          <p className="font-semibold text-slate-700">{h.actorName}</p>
                          <p>{fmtDate(h.createdAt)}</p>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB B: ACTIVITY BUDGETS                                        */}
        {/* ============================================================== */}
        {activeTab === "activity-budgets" && (
          <div className="space-y-6">
            {/* Project Selector & Pool Banner */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Activity-wise Budget Allocation
                  </h3>
                  <p className="text-xs text-slate-500">
                    Select a project to distribute its budget across activities and monitor activity spending.
                  </p>
                </div>
                <FilterSelect
                  label="Select Project"
                  value={selectedActivityProject?.id ?? ""}
                  onChange={setActivityProjectId}
                  options={projects.map((p) => ({
                    value: p.id,
                    label: `${p.code} · ${p.name}`,
                  }))}
                />
              </div>

              {selectedActivityProject && (
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Project Allocated Budget</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                      {npr(selectedActivityProject.allocatedBudget)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-blue-50/60 p-3">
                    <p className="text-[10px] font-semibold uppercase text-blue-600">Activity Allocations Sum</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-blue-900">
                      {npr(selectedActivityProject.allocatedToActivities)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-teal-50/60 p-3">
                    <p className="text-[10px] font-semibold uppercase text-teal-700">Unallocated Project Budget</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-teal-900">
                      {npr(selectedActivityProject.unallocatedForActivities)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/60 p-3">
                    <p className="text-[10px] font-semibold uppercase text-emerald-700">Approved Project Spend</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-emerald-900">
                      {npr(selectedActivityProject.approvedExpenses)}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Activity Table */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              {visibleActivitiesForTab.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No activities found for this project. Create activities in the Activities module first.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 pl-6 pr-4">Activity</th>
                        <th className="py-3 pr-4">Target</th>
                        <th className="py-3 pr-4 text-right">Budget</th>
                        <th className="py-3 pr-4 text-right">Spent (Approved)</th>
                        <th className="py-3 pr-4 text-right">Remaining</th>
                        <th className="py-3 pr-4">Utilization</th>
                        <th className="py-3 pr-6 text-right">Budget Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleActivitiesForTab.map((a) => {
                        const parentProject = getProject(a.projectId);
                        const barW = Math.min(100, Math.max(0, a.utilizationPct));
                        return (
                          <tr key={a.id} className="hover:bg-slate-50/60 transition">
                            <td className="py-3.5 pl-6 pr-4">
                              <span className="font-mono text-[11px] font-bold text-blue-600">{a.code}</span>
                              <p className="font-bold text-slate-900">{a.title}</p>
                            </td>
                            <td className="py-3.5 pr-4 text-slate-700 font-medium">
                              {a.targetLabel ?? <span className="text-slate-400">No linked target</span>}
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                              {npr(a.allocatedBudget)}
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                              {npr(a.approvedExpenses)}
                              {a.approvedSharedCosts > 0 && (
                                <span className="block text-[10px] font-normal text-slate-500">
                                  incl. shared {npr(a.approvedSharedCosts)}
                                </span>
                              )}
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
                                      ? "Allocate confirmed funding to the parent project first"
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
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB C: EXPENSE RECORDS                                         */}
        {/* ============================================================== */}
        {activeTab === "expense-records" && (
          <div className="space-y-4">
            {/* Expense Status Rules */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 font-bold">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div className="text-slate-600">
                    <span className="font-bold text-slate-900">Maker-Checker Expense Control: </span>
                    Approved vouchers cannot be edited or deleted — use <strong>Request Correction</strong> for reversal entries. Rejected &amp; Withdrawn records never reduce budgets.
                  </div>
                </div>
              </div>
            </div>

            {/* Sub-tabs: All / Pending / Approved / Rejected / Withdrawn */}
            <div className="flex flex-wrap gap-2">
              {(["All", "Pending", "Approved", "Rejected", "Withdrawn"] as const).map((tabStatus) => {
                const active = statusFilter === tabStatus;
                const label = tabStatus === "All" ? "All Expenses" : tabStatus;
                return (
                  <button
                    key={tabStatus}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tabStatus);
                      setPage(1);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span>{label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {expenseTabCounts[tabStatus]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search and filters */}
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
                    { value: "SHARED", label: "Direct Project Shared" },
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
                    Showing <strong className="text-slate-900">{filteredExpenses.length}</strong> of {expenses.length}
                  </span>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Expense Records Table */}
            {filteredExpenses.length === 0 ? (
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
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1040px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 pl-6 pr-4">Expense ID &amp; Title</th>
                        <th className="py-3.5 pr-4">Project</th>
                        <th className="py-3.5 pr-4">Activity</th>
                        <th className="py-3.5 pr-4">Amount</th>
                        <th className="py-3.5 pr-4">Date &amp; Recorder</th>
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
                              <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                                {e.category} · Ref: {e.invoiceRef} · {e.payee}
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
                              <div className="inline-flex items-center gap-1.5">
                                {e.status === "Pending" ? (
                                  <button
                                    type="button"
                                    onClick={() => openReview(e)}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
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
                                    Details
                                  </button>
                                )}
                                {e.status === "Approved" && !e.reversalOfCode && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCorrectionModal(e);
                                      setCorrectionReason("");
                                      setCorrectionError("");
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                                  >
                                    Request Correction
                                  </button>
                                )}
                              </div>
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
                    <strong className="text-slate-900">{filteredExpenses.length}</strong> records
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
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB D: SHARED COSTS                                            */}
        {/* ============================================================== */}
        {activeTab === "shared-costs" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-violet-200/80 bg-violet-50/70 p-4 text-violet-950">
              <div className="flex items-start gap-3">
                <Scale className="mt-0.5 h-5 w-5 shrink-0 text-violet-600" />
                <div className="text-xs leading-relaxed">
                  <p className="text-sm font-bold">Shared Expense Allocation &amp; PM Approval</p>
                  <p className="mt-0.5 opacity-90">
                    Finance Officers submit shared overhead costs (Salary, Rent, Electricity, Internet) split via{" "}
                    <strong>Equal</strong>, <strong>Proportional</strong>, or <strong>Manual</strong> allocation where allocated sums equal the original expense.
                    Approved shares count directly in project &amp; activity spending.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                {(["All", "Pending", "Approved", "Rejected"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSharedStatusFilter(s)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 font-bold ${
                      sharedStatusFilter === s
                        ? "border-violet-700 bg-violet-700 text-white"
                        : "border-violet-200 bg-white text-violet-800 hover:bg-violet-100"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              {filteredSharedCosts.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  No shared cost allocations match this status filter. Finance Officers can submit shared costs from the Finance Shared Costs module.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[980px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 pl-6 pr-4">Shared Cost</th>
                        <th className="py-3.5 pr-4">Category &amp; Method</th>
                        <th className="py-3.5 pr-4">Allocation Breakdown</th>
                        <th className="py-3.5 pr-4 text-right">Total Amount</th>
                        <th className="py-3.5 pr-4">Submitted</th>
                        <th className="py-3.5 pr-4">Status</th>
                        <th className="py-3.5 pr-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSharedCosts.map((sc) => (
                        <tr key={sc.id} className="align-top hover:bg-slate-50/60">
                          <td className="py-3.5 pl-6 pr-4">
                            <span className="font-mono text-[11px] font-bold text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded">
                              {sc.code}
                            </span>
                            <p className="mt-1 font-bold text-slate-900">{sc.title}</p>
                            {sc.notes && (
                              <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">{sc.notes}</p>
                            )}
                          </td>
                          <td className="py-3.5 pr-4">
                            <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                              {sc.category}
                            </span>
                            <p className="mt-1 text-[11px] text-slate-500">Method: {sc.allocationMethod}</p>
                          </td>
                          <td className="py-3.5 pr-4">
                            <div className="space-y-1">
                              {sc.projectShares.map((ps) => (
                                <div key={ps.sharedCostId} className="flex items-center justify-between gap-3">
                                  <span className="font-semibold text-slate-800">
                                    {ps.projectCode} · {ps.projectName}
                                  </span>
                                  <span className="font-mono font-bold text-slate-900">{npr(ps.amount)}</span>
                                </div>
                              ))}
                              {sc.projectShares.some((p) => p.activities.length > 0) && (
                                <p className="text-[10px] text-slate-500 pt-1">
                                  Activities:{" "}
                                  {sc.projectShares
                                    .flatMap((p) => p.activities)
                                    .map((a) => `${a.activityCode} (${npr(a.amount)})`)
                                    .join(", ")}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 pr-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {npr(sc.totalAmount)}
                          </td>
                          <td className="py-3.5 pr-4 whitespace-nowrap">
                            <p className="font-semibold text-slate-900">{fmtDate(sc.costDate)}</p>
                            <p className="text-[11px] text-slate-500">{sc.createdByName}</p>
                          </td>
                          <td className="py-3.5 pr-4 whitespace-nowrap">
                            <StatusPill status={sc.status} />
                            {sc.reviewNote && (
                              <p className="mt-1 max-w-[180px] text-[10px] text-rose-700">
                                Note: {sc.reviewNote}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 pr-6 text-right whitespace-nowrap">
                            {sc.status === "Pending" ? (
                              <button
                                type="button"
                                onClick={() => openSharedReview(sc)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-700"
                              >
                                Review
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                {sc.reviewedByName ? `By ${sc.reviewedByName}` : "Reviewed"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB E: FINANCIAL REPORTS                                       */}
        {/* ============================================================== */}
        {activeTab === "financial-reports" && (
          <div className="space-y-6">
            <div className="flex items-start gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-4 text-indigo-950">
              <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div className="text-xs leading-relaxed">
                <p className="text-sm font-bold">Approved Financial Performance &amp; Cost per Result</p>
                <p className="mt-0.5 opacity-90">
                  All figures below strictly use <strong>Approved Direct Expenses + Approved Shared Cost Allocations</strong>,{" "}
                  <strong>Confirmed Funding</strong>, and <strong>Manager-Verified Actual Results</strong>.
                </p>
              </div>
            </div>

            {/* Project-wise Spending & Cost per Result */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="text-sm font-bold text-slate-900">
                  Project-wise Spending, Utilization &amp; Cost per Result
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pl-6 pr-4">Project</th>
                      <th className="py-3 pr-4 text-right">Confirmed Funding</th>
                      <th className="py-3 pr-4 text-right">Direct Approved</th>
                      <th className="py-3 pr-4 text-right">Shared Approved</th>
                      <th className="py-3 pr-4 text-right">Total Spending</th>
                      <th className="py-3 pr-4 text-right">Remaining Confirmed</th>
                      <th className="py-3 pr-4 text-right">Utilization</th>
                      <th className="py-3 pr-6 text-right">Cost per Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {projects.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 pl-6 pr-4">
                          <span className="font-mono text-[10px] font-bold text-blue-600">{p.code}</span>
                          <p className="font-bold text-slate-900">{p.name}</p>
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono text-emerald-700 font-semibold">{npr(p.confirmedFunding)}</td>
                        <td className="py-3.5 pr-4 text-right font-mono text-slate-700">{npr(p.approvedDirectExpenses)}</td>
                        <td className="py-3.5 pr-4 text-right font-mono text-violet-700">{npr(p.approvedSharedCosts)}</td>
                        <td className="py-3.5 pr-4 text-right font-mono font-bold text-slate-900">{npr(p.approvedExpenses)}</td>
                        <td className={`py-3.5 pr-4 text-right font-mono font-bold ${p.remainingConfirmedFunding < 0 ? "text-rose-600" : "text-teal-700"}`}>
                          {npr(p.remainingConfirmedFunding)}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono font-bold text-slate-800">{p.utilizationPct}%</td>
                        <td className="py-3.5 pr-6 text-right">
                          {p.costPerResult ? (
                            <div>
                              <p className="font-mono font-bold text-indigo-700">
                                {npr(p.costPerResult.amount)} / {p.costPerResult.unit}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {p.costPerResult.verifiedActual.toLocaleString("en-IN")} verified · {p.costPerResult.targetTitle}
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400">Awaiting verified results</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Activity-wise Spending */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="text-sm font-bold text-slate-900">Activity-wise Approved Spending</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pl-6 pr-4">Activity</th>
                      <th className="py-3 pr-4">Project</th>
                      <th className="py-3 pr-4 text-right">Budget</th>
                      <th className="py-3 pr-4 text-right">Direct</th>
                      <th className="py-3 pr-4 text-right">Shared</th>
                      <th className="py-3 pr-4 text-right">Total Spent</th>
                      <th className="py-3 pr-4 text-right">Unit Cost (Budg / Act)</th>
                      <th className="py-3 pr-6 text-right">Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activities.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60">
                        <td className="py-3 pl-6 pr-4">
                          <span className="font-mono text-[10px] font-bold text-blue-600">{a.code}</span>
                          <p className="font-bold text-slate-900">{a.title}</p>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">{a.projectName}</td>
                        <td className="py-3 pr-4 text-right font-mono">{npr(a.allocatedBudget)}</td>
                        <td className="py-3 pr-4 text-right font-mono">{npr(a.approvedDirectExpenses)}</td>
                        <td className="py-3 pr-4 text-right font-mono text-violet-700">{npr(a.approvedSharedCosts)}</td>
                        <td className="py-3 pr-4 text-right font-mono font-bold text-slate-900">{npr(a.approvedExpenses)}</td>
                        <td className="py-3 pr-4 text-right text-[11px] text-slate-600">
                          <div>
                            Budg: {a.budgetedCostPerUnit != null ? npr(a.budgetedCostPerUnit) : "N/A"}
                          </div>
                          <div className="font-semibold text-slate-900">
                            Act: {a.actualCostPerUnit != null ? `${npr(a.actualCostPerUnit)}${a.unitLabel ? ` / ${a.unitLabel}` : ""}` : "N/A"}
                          </div>
                        </td>
                        <td className={`py-3 pr-6 text-right font-mono font-bold ${a.remainingBudget < 0 ? "text-rose-600" : "text-emerald-700"}`}>
                          {npr(a.remainingBudget)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Category Breakdown & Monthly Trend */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="border-b border-slate-100 px-6 py-4">
                  <h3 className="text-sm font-bold text-slate-900">Category-wise Approved Expenses</h3>
                </div>
                {categoryBreakdown.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">No approved expenses recorded yet.</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {categoryBreakdown.map((c) => (
                      <div key={c.category} className="px-6 py-3 text-xs">
                        <div className="flex items-center justify-between font-bold text-slate-900">
                          <span>{c.category} ({c.count})</span>
                          <span className="font-mono">{npr(c.amount)} · {c.sharePct}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${Math.min(100, c.sharePct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="border-b border-slate-100 px-6 py-4">
                  <h3 className="text-sm font-bold text-slate-900">Monthly Approved Expenses</h3>
                </div>
                {monthlyBreakdown.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">No monthly approved spending yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase text-slate-500">
                          <th className="py-2.5 pl-6 pr-4">Month</th>
                          <th className="py-2.5 pr-4 text-right">Direct</th>
                          <th className="py-2.5 pr-4 text-right">Shared</th>
                          <th className="py-2.5 pr-6 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {monthlyBreakdown.map((m) => (
                          <tr key={m.monthKey}>
                            <td className="py-2.5 pl-6 pr-4 font-bold text-slate-900">{m.monthLabel}</td>
                            <td className="py-2.5 pr-4 text-right font-mono">{npr(m.directExpenses)}</td>
                            <td className="py-2.5 pr-4 text-right font-mono text-violet-700">{npr(m.sharedCosts)}</td>
                            <td className="py-2.5 pr-6 text-right font-mono font-bold text-slate-900">{npr(m.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB F: PROJECT CLOSURE                                         */}
        {/* ============================================================== */}
        {activeTab === "project-closure" && (
          <div className="space-y-6">
            <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-800">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-700" />
              <div className="text-xs leading-relaxed">
                <p className="text-sm font-bold">Project Closure &amp; Remaining Fund Settlement</p>
                <p className="mt-0.5 text-slate-600">
                  Projects with pending expenses or pending shared costs cannot close. Unspent confirmed funds are{" "}
                  <strong>never automatically transferred</strong> to another project — every remaining balance requires an explicit settlement decision matching the Donor Agreement.
                </p>
              </div>
            </div>

            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="text-sm font-bold text-slate-900">Project Settlement Readiness</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pl-6 pr-4">Project</th>
                      <th className="py-3 pr-4 text-right">Confirmed Funding</th>
                      <th className="py-3 pr-4 text-right">Approved Spending</th>
                      <th className="py-3 pr-4 text-right">Remaining Balance</th>
                      <th className="py-3 pr-4 text-center">Pending Items</th>
                      <th className="py-3 pr-4">Closure State</th>
                      <th className="py-3 pr-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {projects.map((p) => {
                      const pendingExpCount = expenses.filter(
                        (e) => e.projectId === p.id && e.status === "Pending"
                      ).length;
                      const pendingSharedForProj = sharedCosts.filter(
                        (sc) =>
                          sc.status === "Pending" &&
                          sc.projectShares.some((s) => s.projectId === p.id)
                      ).length;
                      const totalPending = pendingExpCount + pendingSharedForProj;
                      const activeClosure = closures.find(
                        (c) =>
                          c.projectId === p.id &&
                          (c.status === "Approved" || c.status === "Pending Approval")
                      );

                      return (
                        <tr key={p.id} className="hover:bg-slate-50/60">
                          <td className="py-3.5 pl-6 pr-4">
                            <span className="font-mono text-[10px] font-bold text-blue-600">{p.code}</span>
                            <p className="font-bold text-slate-900">{p.name}</p>
                            <p className="text-[10px] text-slate-400">Status: {p.status}</p>
                          </td>
                          <td className="py-3.5 pr-4 text-right font-mono font-semibold text-emerald-700">
                            {npr(p.confirmedFunding)}
                          </td>
                          <td className="py-3.5 pr-4 text-right font-mono font-semibold text-slate-900">
                            {npr(p.approvedExpenses)}
                          </td>
                          <td className="py-3.5 pr-4 text-right font-mono font-bold text-blue-700">
                            {npr(p.remainingConfirmedFunding)}
                          </td>
                          <td className="py-3.5 pr-4 text-center">
                            {totalPending > 0 ? (
                              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                {totalPending} pending
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                Clear (0)
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 pr-4">
                            {activeClosure ? (
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  activeClosure.status === "Approved"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                    : "border-amber-200 bg-amber-50 text-amber-700"
                                }`}
                              >
                                {activeClosure.status}
                              </span>
                            ) : (
                              <span className="text-slate-400">Open</span>
                            )}
                          </td>
                          <td className="py-3.5 pr-6 text-right">
                            {activeClosure ? (
                              activeClosure.status === "Pending Approval" ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setClosureReview(activeClosure);
                                    setClosureReviewNote("");
                                    setClosureReviewError("");
                                  }}
                                  className="cursor-pointer rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                                >
                                  Finalize Approval
                                </button>
                              ) : (
                                <span className="text-[11px] font-semibold text-emerald-700">
                                  Closed {activeClosure.closedAt ? fmtDate(activeClosure.closedAt) : ""}
                                </span>
                              )
                            ) : (
                              <button
                                type="button"
                                disabled={totalPending > 0}
                                onClick={() => openInitiateClosure(p)}
                                title={
                                  totalPending > 0
                                    ? "Clear all pending expenses and shared costs first"
                                    : "Initiate project closure"
                                }
                                className="cursor-pointer rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Initiate Closure
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Closure Approval & History */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="text-sm font-bold text-slate-900">Closure Decisions &amp; History</h3>
              </div>
              {closures.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No project closures initiated yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {closures.map((c) => (
                    <div key={c.id} className="flex flex-wrap items-start justify-between gap-4 px-6 py-4 text-xs">
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-blue-600">{c.projectCode}</span>
                          <span className="font-bold text-slate-900">{c.projectName}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              c.status === "Approved"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : c.status === "Rejected"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : "border-amber-200 bg-amber-50 text-amber-700"
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p className="font-semibold text-slate-800">
                          Settlement: {settlementLabels[c.settlementMethod]}
                          {c.agreementRef ? ` · Agreement Ref: ${c.agreementRef}` : ""}
                        </p>
                        <p className="text-slate-600">{c.decisionNotes}</p>
                        {c.reviewNote && (
                          <p className="text-[11px] font-medium text-slate-500">Review note: {c.reviewNote}</p>
                        )}
                      </div>
                      <div className="text-right space-y-0.5">
                        <p className="font-mono font-bold text-slate-900">
                          Remaining: {npr(c.remainingBalance)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Confirmed {npr(c.confirmedFunding)} · Spent {npr(c.approvedSpending)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Initiated by {c.initiatedByName} on {fmtDate(c.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        <p className="text-xs text-slate-400">
          Only Manager-approved direct expenses and approved shared costs reduce remaining funding and appear in official reports. Dates are recorded in AD.
        </p>

        {/* ============================================================== */}
        {/* MODALS                                                         */}
        {/* ============================================================== */}

        {/* MODAL: Project Budget Details & Audit History */}
        {projectDetailModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Project budget details"
              className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {projectDetailModal.code}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-900">
                    {projectDetailModal.name} — Budget Details
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setProjectDetailModal(null)}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs">
                <div>
                  <dt className="text-slate-400">Planned Budget</dt>
                  <dd className="font-mono font-bold text-slate-900">{npr(projectDetailModal.budget)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Confirmed Funding</dt>
                  <dd className="font-mono font-bold text-emerald-700">{npr(projectDetailModal.confirmedFunding)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Allocated Budget</dt>
                  <dd className="font-mono font-bold text-slate-900">{npr(projectDetailModal.allocatedBudget)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Activity Allocations Sum</dt>
                  <dd className="font-mono font-bold text-blue-700">{npr(projectDetailModal.allocatedToActivities)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Unallocated Project Budget</dt>
                  <dd className="font-mono font-bold text-teal-700">{npr(projectDetailModal.unallocatedForActivities)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Approved Spending</dt>
                  <dd className="font-mono font-bold text-slate-900">{npr(projectDetailModal.approvedExpenses)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Remaining Confirmed Funding</dt>
                  <dd className="font-mono font-bold text-emerald-700">{npr(projectDetailModal.remainingConfirmedFunding)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Pending Expenses</dt>
                  <dd className="font-mono font-bold text-amber-700">{npr(projectDetailModal.pendingExpenses)}</dd>
                </div>
              </dl>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setProjectDetailModal(null)}
                  className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: Project Budget Allocation / Edit */}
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
                      ? "Create Project Budget Allocation"
                      : "Edit Project Budget"}
                  </h3>
                  <p className="text-xs text-slate-500">{projectBudgetModal.project.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setProjectBudgetModal(null)}
                  aria-label="Close dialog"
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={submitProjectBudget} className="mt-4 space-y-4 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 space-y-1 text-slate-600">
                  <div className="flex justify-between">
                    <span>Available Unallocated Funding:</span>
                    <strong className="font-mono text-emerald-700">
                      {npr(
                        overview.unallocatedConfirmedFunding +
                          (projectBudgetModal.mode === "adjust"
                            ? projectBudgetModal.project.allocatedBudget
                            : 0)
                      )}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Planned Project Cap:</span>
                    <strong className="font-mono text-slate-900">{npr(projectBudgetModal.project.budget)}</strong>
                  </div>
                  {projectBudgetModal.mode === "adjust" && (
                    <>
                      <div className="flex justify-between">
                        <span>Minimum (Activity Allocations):</span>
                        <strong className="font-mono text-slate-900">
                          {npr(projectBudgetModal.project.allocatedToActivities)}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Minimum (Approved Spending):</span>
                        <strong className="font-mono text-slate-900">
                          {npr(projectBudgetModal.project.approvedExpenses)}
                        </strong>
                      </div>
                    </>
                  )}
                </div>

                <div>
                  <label htmlFor="proj-budget-amount" className="mb-1 block font-bold text-slate-700">
                    Allocated Budget (NPR) *
                  </label>
                  <input
                    id="proj-budget-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={projectBudgetAmount}
                    onChange={(e) => setProjectBudgetAmount(e.target.value)}
                    placeholder="e.g. 400000"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="proj-budget-note" className="mb-1 block font-bold text-slate-700">
                    {projectBudgetModal.mode === "adjust"
                      ? "Reason for Editing Budget *"
                      : "Allocation Note (optional)"}
                  </label>
                  <textarea
                    id="proj-budget-note"
                    rows={2}
                    value={projectBudgetNote}
                    onChange={(e) => setProjectBudgetNote(e.target.value)}
                    placeholder={
                      projectBudgetModal.mode === "adjust"
                        ? "Explain why this project budget is changing (saved to audit log)..."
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
                    {isSaving ? "Saving…" : projectBudgetModal.mode === "allocate" ? "Save Allocation" : "Save Budget"}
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
                  aria-label="Close dialog"
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={submitActivityBudget} className="mt-4 space-y-4 text-xs">
                {projectBudgetParent && (
                  <div className="rounded-xl bg-slate-50 p-3 space-y-1 text-slate-600">
                    <div className="flex justify-between">
                      <span>Project Budget Available for Activity:</span>
                      <strong className="font-mono text-blue-700">
                        {npr(
                          projectBudgetParent.unallocatedForActivities +
                            (activityBudgetModal.mode === "adjust"
                              ? activityBudgetModal.activity.allocatedBudget
                              : 0)
                        )}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Already Approved Spending on Activity:</span>
                      <strong className="font-mono text-slate-900">
                        {npr(activityBudgetModal.activity.approvedExpenses)}
                      </strong>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="act-budget-amount" className="mb-1 block font-bold text-slate-700">
                    Activity Budget (NPR) *
                  </label>
                  <input
                    id="act-budget-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={activityBudgetAmount}
                    onChange={(e) => setActivityBudgetAmount(e.target.value)}
                    placeholder="e.g. 200000"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="act-budget-note" className="mb-1 block font-bold text-slate-700">
                    {activityBudgetModal.mode === "adjust"
                      ? "Reason for Adjustment *"
                      : "Allocation Note (optional)"}
                  </label>
                  <textarea
                    id="act-budget-note"
                    rows={2}
                    value={activityBudgetNote}
                    onChange={(e) => setActivityBudgetNote(e.target.value)}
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

        {/* MODAL: PENDING EXPENSE REVIEW */}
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
                    <p className="text-sm font-semibold text-slate-900 mt-0.5">
                      {linkText(review.link)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Recorded By</span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{review.recordedBy}</p>
                    <span className="text-[11px] text-slate-400 font-medium">{review.recordedByRole}</span>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Vendor / Payee</span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{review.payee}</p>
                    <span className="text-[11px] text-slate-400 font-medium">
                      {review.claimedBy ? `Claim by ${review.claimedBy}` : "Direct organization cost"}
                    </span>
                  </div>
                </div>

                {/* Bill Card */}
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 font-mono truncate">{review.billFile}</p>
                      <p className="text-[11px] text-slate-500">
                        Ref: {review.invoiceRef} · Payee: {review.payee}
                      </p>
                    </div>
                    {review.billUrl && (
                      <button
                        type="button"
                        onClick={() => openBillPreview(review)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer shrink-0"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Bill
                      </button>
                    )}
                  </div>
                </div>

                {/* Rejection reason */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <label htmlFor="expense-reject-reason" className="block mb-1.5 text-xs font-bold text-slate-800">
                    Rejection reason <span className="text-slate-400 font-normal">(required if rejecting)</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {rejectionPresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setReviewRejectReason(preset);
                          setReviewActionError("");
                        }}
                        className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100"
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
                    className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-800 outline-none focus:border-blue-600"
                  />
                  {reviewActionError && (
                    <p role="alert" className="mt-1 flex items-center gap-1 text-xs font-semibold text-rose-600">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {reviewActionError}
                    </p>
                  )}
                </div>

                {/* Context & Warnings */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-[11px] text-slate-600 space-y-1">
                  <p>
                    Project <strong>{reviewProject.name}</strong> budget: <strong>{npr(reviewProject.allocatedBudget)}</strong> · Approved so far: <strong>{npr(reviewProject.approvedExpenses)}</strong> · After approval:{" "}
                    <strong className={reviewProjectExceeds ? "text-rose-700" : "text-emerald-700"}>
                      {npr(reviewProject.approvedExpenses + review.amount)}
                    </strong>.
                  </p>
                  {reviewActivity && (
                    <p>
                      Activity <strong>{reviewActivity.code}</strong> budget: <strong>{npr(reviewActivity.allocatedBudget)}</strong> · Approved so far: <strong>{npr(reviewActivity.approvedExpenses)}</strong> · After approval:{" "}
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

                {reviewDuplicate && (
                  <p className="flex items-start gap-1.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      Possible duplicate invoice: <strong>{reviewDuplicate.code}</strong> ({reviewDuplicate.status}) already uses payee{" "}
                      <strong>{reviewDuplicate.payee}</strong> and bill ref <strong>{reviewDuplicate.invoiceRef}</strong> for{" "}
                      <strong>{npr(reviewDuplicate.amount)}</strong>.
                    </span>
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
                  className="cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleReviewReject}
                    disabled={isSaving}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={handleReviewApprove}
                    disabled={isSaving || reviewIsOwn || !review.billUrl}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                  >
                    <Check className="h-4 w-4" />
                    {isSaving ? "Saving…" : "Approve Expense"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: REQUEST CORRECTION NOTICE */}
        {correctionModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Request expense correction"
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono text-xs font-bold text-amber-700">{correctionModal.code}</span>
                  <h3 className="text-base font-bold text-slate-900">Request Correction (Reversal)</h3>
                  <p className="text-xs text-slate-500">
                    Approved expenses cannot be edited or deleted. Notify {correctionModal.recordedBy} to submit a negative reversal entry.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCorrectionModal(null)}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={submitCorrectionNotice} className="mt-4 space-y-4 text-xs">
                <div>
                  <label htmlFor="corr-reason" className="mb-1 block font-bold text-slate-700">
                    Reason / Correction Needed *
                  </label>
                  <textarea
                    id="corr-reason"
                    rows={3}
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                    placeholder="e.g. Wrong activity selected or partial refund received — please create a reversal voucher."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                {correctionError && (
                  <p role="alert" className="text-xs font-semibold text-rose-600">
                    {correctionError}
                  </p>
                )}
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setCorrectionModal(null)}
                    className="cursor-pointer rounded-xl px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="cursor-pointer rounded-xl bg-amber-600 px-4 py-2 font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    {isSaving ? "Sending…" : "Send Correction Notice"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: SHARED COST REVIEW */}
        {sharedReview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Review shared cost"
              className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono text-xs font-bold text-violet-700">{sharedReview.code}</span>
                  <h3 className="text-base font-bold text-slate-900">{sharedReview.title}</h3>
                  <p className="text-xs text-slate-500">
                    {sharedReview.category} · Method: {sharedReview.allocationMethod} · Submitted by {sharedReview.createdByName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSharedReview(null)}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>Total Original Expense</span>
                    <span className="font-mono text-sm">{npr(sharedReview.totalAmount)}</span>
                  </div>
                  <div className="border-t border-slate-200 pt-2 space-y-1.5">
                    {sharedReview.projectShares.map((s) => (
                      <div key={s.sharedCostId} className="flex justify-between text-slate-700">
                        <span>{s.projectCode} · {s.projectName}</span>
                        <span className="font-mono font-bold text-slate-900">{npr(s.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="sc-reject-reason" className="mb-1 block font-bold text-slate-700">
                    Rejection Reason <span className="font-normal text-slate-400">(required if rejecting)</span>
                  </label>
                  <textarea
                    id="sc-reject-reason"
                    rows={2}
                    value={sharedRejectReason}
                    onChange={(e) => {
                      setSharedRejectReason(e.target.value);
                      setSharedError("");
                    }}
                    placeholder="Enter reason if rejecting..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {sharedReviewIsOwn && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 font-semibold text-rose-800">
                    You submitted this shared cost yourself, so another manager must review it.
                  </p>
                )}

                {sharedReviewExceeds && (
                  <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900">
                    <input
                      type="checkbox"
                      checked={sharedOverAck}
                      onChange={(e) => setSharedOverAck(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-rose-300 text-rose-600"
                    />
                    <span>
                      <strong>Exceeds an allocated project budget.</strong> Acknowledge overrun to approve.
                    </span>
                  </label>
                )}

                {sharedError && (
                  <p role="alert" className="font-semibold text-rose-600">
                    {sharedError}
                  </p>
                )}

                <div className="flex justify-between border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setSharedReview(null)}
                    className="cursor-pointer rounded-xl px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRejectSharedCost}
                      disabled={isSaving || sharedReviewIsOwn}
                      className="cursor-pointer rounded-xl border border-rose-300 px-4 py-2 font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={handleApproveSharedCost}
                      disabled={isSaving || sharedReviewIsOwn}
                      className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                    >
                      {isSaving ? "Saving…" : "Approve Shared Cost"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: INITIATE PROJECT CLOSURE */}
        {closureModalProject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Initiate project closure"
              className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono text-xs font-bold text-blue-600">{closureModalProject.code}</span>
                  <h3 className="text-base font-bold text-slate-900">
                    Initiate Closure — {closureModalProject.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setClosureModalProject(null)}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={submitInitiateClosure} className="mt-4 space-y-4 text-xs">
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3">
                  <div>
                    <p className="text-[10px] text-slate-400">Confirmed</p>
                    <p className="font-mono font-bold text-emerald-700">{npr(closureModalProject.confirmedFunding)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Approved Spent</p>
                    <p className="font-mono font-bold text-slate-900">{npr(closureModalProject.approvedExpenses)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Remaining</p>
                    <p className="font-mono font-bold text-blue-700">{npr(closureModalProject.remainingConfirmedFunding)}</p>
                  </div>
                </div>

                <div>
                  <label htmlFor="cl-method" className="mb-1 block font-bold text-slate-700">
                    Remaining Balance Settlement (Per Donor Agreement) *
                  </label>
                  <select
                    id="cl-method"
                    value={closureMethod}
                    onChange={(e) => setClosureMethod(e.target.value as ClosureSettlementChoice)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="RETURN_TO_DONOR">Return Unspent Balance to Donor</option>
                    <option value="CARRY_FORWARD">Carry Forward (Donor Agreement)</option>
                    <option value="REALLOCATE_WITH_APPROVAL">Reallocate with Written Donor Approval</option>
                    {closureModalProject.remainingConfirmedFunding <= 0 && (
                      <option value="NO_BALANCE">Zero Remaining Balance</option>
                    )}
                  </select>
                </div>

                <div>
                  <label htmlFor="cl-ref" className="mb-1 block font-bold text-slate-700">
                    Donor Agreement / Approval Reference
                  </label>
                  <input
                    id="cl-ref"
                    type="text"
                    value={closureAgreementRef}
                    onChange={(e) => setClosureAgreementRef(e.target.value)}
                    placeholder="e.g. MOU-2026-ADDENDUM-02"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="cl-notes" className="mb-1 block font-bold text-slate-700">
                    Settlement Decision Notes *
                  </label>
                  <textarea
                    id="cl-notes"
                    rows={3}
                    value={closureNotes}
                    onChange={(e) => setClosureNotes(e.target.value)}
                    placeholder="Document settlement details, bank refund reference, or donor agreement terms..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {closureFormError && (
                  <p role="alert" className="font-semibold text-rose-600">
                    {closureFormError}
                  </p>
                )}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setClosureModalProject(null)}
                    className="cursor-pointer rounded-xl px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {isSaving ? "Saving…" : "Submit Closure"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: CLOSURE FINAL APPROVAL */}
        {closureReview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Approve project closure"
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono text-xs font-bold text-blue-600">{closureReview.projectCode}</span>
                  <h3 className="text-base font-bold text-slate-900">
                    Approve Closure — {closureReview.projectName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setClosureReview(null)}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                  <p>
                    <strong>Settlement:</strong> {settlementLabels[closureReview.settlementMethod]}
                  </p>
                  <p>
                    <strong>Remaining Balance:</strong> {npr(closureReview.remainingBalance)}
                  </p>
                  <p className="text-slate-600">{closureReview.decisionNotes}</p>
                </div>
                <div>
                  <label htmlFor="cl-rev-note" className="mb-1 block font-bold text-slate-700">
                    Approval / Rejection Note
                  </label>
                  <textarea
                    id="cl-rev-note"
                    rows={2}
                    value={closureReviewNote}
                    onChange={(e) => {
                      setClosureReviewNote(e.target.value);
                      setClosureReviewError("");
                    }}
                    placeholder="Optional note on approval; required if rejecting."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800"
                  />
                </div>
                {closureReviewError && (
                  <p role="alert" className="font-semibold text-rose-600">
                    {closureReviewError}
                  </p>
                )}
                <div className="flex justify-between border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={handleRejectClosure}
                    disabled={isSaving}
                    className="cursor-pointer rounded-xl border border-rose-300 px-4 py-2 font-bold text-rose-600 hover:bg-rose-50"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={handleApproveClosure}
                    disabled={isSaving}
                    className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
                  >
                    {isSaving ? "Closing…" : "Approve & Mark Completed"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: BILL PREVIEW */}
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
                    <h3 className="text-base font-bold text-white truncate">{previewBill.title}</h3>
                    <p className="text-xs text-slate-400 font-mono mt-0.5 truncate">
                      {previewBill.code} · {previewBill.billFile} · Ref: {previewBill.invoiceRef}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewBill(null)}
                  aria-label="Close preview"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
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
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs">
                <span className="text-slate-400">
                  Amount: <strong className="text-emerald-400 font-mono text-sm">{npr(previewBill.amount)}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/manager/documents?search=${encodeURIComponent(previewBill.invoiceRef)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                  >
                    <Files className="h-3.5 w-3.5" />
                    Documents Archive
                  </Link>
                  <a
                    href={previewBill.billUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={previewBill.billFile}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: VIEW EXPENSE DETAILS */}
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
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto pr-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={detail.status} />
                  {detail.reversalOfCode && (
                    <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                      Reversal of {detail.reversalOfCode}
                    </span>
                  )}
                  {detail.resubmittedFromCode && (
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      Resubmitted from {detail.resubmittedFromCode}
                    </span>
                  )}
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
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
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 font-mono truncate">{detail.billFile}</p>
                    <p className="text-[11px] text-slate-400">Ref: {detail.invoiceRef}</p>
                  </div>
                  {detail.billUrl && (
                    <button
                      type="button"
                      onClick={() => openBillPreview(detail)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 shrink-0"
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

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                {detail.status === "Approved" && !detail.reversalOfCode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectionModal(detail);
                      setCorrectionReason("");
                      setCorrectionError("");
                    }}
                    className="cursor-pointer rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                  >
                    Request Correction
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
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
