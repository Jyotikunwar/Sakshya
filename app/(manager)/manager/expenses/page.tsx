"use client";

import Link from "next/link";
import { useId, useState } from "react";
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
  ExternalLink,
  Eye,
  FileCheck2,
  Files,
  FileText,
  Info,
  Paperclip,
  Receipt,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";

type ExpenseStatus = "Pending" | "Approved" | "Rejected";

type ProjectInfo = {
  id: string;
  name: string;
  budget: number; // planned budget, NPR
  confirmedFunding: number; // NPR, confirmed by funders
  startDate: string; // ISO date
  endDate: string; // ISO date
};

type ExpenseLink =
  | { kind: "activity"; code: string; name: string }
  | { kind: "shared"; category: string };

type Expense = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  link: ExpenseLink;
  category: string;
  amount: number; // NPR
  payee: string;
  invoiceRef: string;
  billFile: string;
  billUrl?: string;
  recordedBy: string; // the Finance Officer who entered it
  claimedBy?: string; // field staff who made the claim, if any
  date: string; // ISO date of the expense
  status: ExpenseStatus;
  reviewedBy?: string;
  reviewedOn?: string;
  rejectionReason?: string;
  notes?: string;
};

// ---------------------------------------------------------------
// Settings and sample data
// ---------------------------------------------------------------
const CURRENT_USER = "Sita Sharma"; // the logged-in Project Manager
const PAGE_SIZE = 10;

const categories = [
  "Equipment & Hardware",
  "Training & Workshops",
  "Community Supplies",
  "Field Travel & Logistics",
  "Salaries & Admin",
  "Other",
];

const rejectionPresets = [
  "Bill or receipt is missing, unclear or does not match the amount.",
  "Amount is above the approved plan or quotation.",
  "This cost does not belong to the selected activity.",
  "Possible duplicate of another expense.",
];

const projects: ProjectInfo[] = [
  { id: "p1", name: "Rural Student Digital Literacy", budget: 1000000, confirmedFunding: 1000000, startDate: "2026-01-15", endDate: "2026-12-15" },
  { id: "p2", name: "Women Health Camp", budget: 600000, confirmedFunding: 500000, startDate: "2026-02-01", endDate: "2026-11-30" },
  { id: "p3", name: "Youth Skills Training", budget: 800000, confirmedFunding: 400000, startDate: "2026-04-01", endDate: "2027-03-31" },
  { id: "p4", name: "Karnali Safe Drinking Water Initiative", budget: 1500000, confirmedFunding: 1500000, startDate: "2025-06-01", endDate: "2026-05-31" },
  { id: "p5", name: "Climate Resilient Agroforestry", budget: 1200000, confirmedFunding: 1000000, startDate: "2026-03-01", endDate: "2027-02-28" },
];

const initialExpenses: Expense[] = [
  {
    id: "e101",
    code: "EXP-101",
    title: "12x Refurbished Desktop PCs & Network Switch",
    projectId: "p1",
    link: { kind: "activity", code: "ACT-01", name: "School Lab Computer Hardware Setup" },
    category: "Equipment & Hardware",
    amount: 320000,
    payee: "TechNepal Suppliers Pvt. Ltd.",
    invoiceRef: "INV-2026-8841",
    billFile: "INV-2026-8841.pdf",
    billUrl: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    recordedBy: "Anita Basnet",
    date: "2026-01-20",
    status: "Approved",
    reviewedBy: "Sita Sharma",
    reviewedOn: "2026-01-22",
  },
  {
    id: "e102",
    code: "EXP-102",
    title: "Trainer Daily Allowance & Lodging in Nuwakot",
    projectId: "p1",
    link: { kind: "activity", code: "ACT-02", name: "Trainer Training for Rural School Teachers" },
    category: "Training & Workshops",
    amount: 65000,
    payee: "Nuwakot Mountain Lodge",
    invoiceRef: "INV-TRN-041",
    billFile: "INV-TRN-041.jpg",
    billUrl: "https://images.unsplash.com/photo-1554415707-9e4966ae8cf1?auto=format&fit=crop&w=900&q=80",
    recordedBy: "Anita Basnet",
    claimedBy: "Ramesh Thapa",
    date: "2026-02-18",
    status: "Approved",
    reviewedBy: "Sita Sharma",
    reviewedOn: "2026-02-20",
  },
  {
    id: "e103",
    code: "EXP-103",
    title: "Iron Supplements & Nutritional Food Packs",
    projectId: "p2",
    link: { kind: "activity", code: "ACT-03", name: "Maternal Health Screening Camp" },
    category: "Community Supplies",
    amount: 185000,
    payee: "Pokhara Pharma Distributors",
    invoiceRef: "PHARM-99120",
    billFile: "Invoice_PHARM-99120.pdf",
    billUrl: "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=900&q=80",
    recordedBy: "Anita Basnet",
    claimedBy: "Dr. Bishal Adhikari",
    date: "2026-03-04",
    status: "Pending",
  },
  {
    id: "e104",
    code: "EXP-104",
    title: "4WD Vehicle Rental for Remote Ward Transport",
    projectId: "p2",
    link: { kind: "activity", code: "ACT-04", name: "Medical Supplies Distribution & Logistics" },
    category: "Field Travel & Logistics",
    amount: 45000,
    payee: "Himal Rent-A-Car",
    invoiceRef: "V-RENT-771",
    billFile: "V-RENT-771.pdf",
    billUrl: "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=900&q=80",
    recordedBy: "Anita Basnet",
    claimedBy: "Pooja Gurung",
    date: "2026-03-22",
    status: "Pending",
  },
  {
    id: "e105",
    code: "EXP-105",
    title: "HDPE Pipe Coils & Stainless Taps - 24 Units",
    projectId: "p4",
    link: { kind: "activity", code: "ACT-06", name: "Water Quality Testing & Community Handover" },
    category: "Equipment & Hardware",
    amount: 410000,
    payee: "Surkhet Pipe & Fittings",
    invoiceRef: "SURK-PIPE-330",
    billFile: "SURK-PIPE-330.pdf",
    billUrl: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=900&q=80",
    recordedBy: "Anita Basnet",
    claimedBy: "Dipendra Shahi",
    date: "2026-02-10",
    status: "Approved",
    reviewedBy: "Sita Sharma",
    reviewedOn: "2026-02-12",
  },
  {
    id: "e106",
    code: "EXP-106",
    title: "Printing of Training Banners",
    projectId: "p1",
    link: { kind: "activity", code: "ACT-02", name: "Trainer Training for Rural School Teachers" },
    category: "Other",
    amount: 28000,
    payee: "Kathmandu Print House",
    invoiceRef: "KPH-5521",
    billFile: "KPH-5521.pdf",
    billUrl: "https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=900&q=80",
    recordedBy: "Anita Basnet",
    claimedBy: "Pooja Gurung",
    date: "2026-03-28",
    status: "Rejected",
    reviewedBy: "Sita Sharma",
    reviewedOn: "2026-03-30",
    rejectionReason: "Amount is above the approved plan or quotation.",
  },
];

const statusStyle: Record<ExpenseStatus, string> = {
  Pending: "border-amber-200/80 bg-amber-50 text-amber-700",
  Approved: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  Rejected: "border-rose-200/80 bg-rose-50 text-rose-700",
};

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;
const pct1 = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const todayIso = () => new Date().toISOString().slice(0, 10);

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const getProject = (id: string): ProjectInfo =>
  projects.find((p) => p.id === id) ?? projects[0];

const linkText = (l: ExpenseLink) =>
  l.kind === "activity" ? `${l.code} · ${l.name}` : `Shared: ${l.category}`;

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
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
  onClick?: () => void;
  active?: boolean;
  highlight?: boolean;
}) {
  const className = `flex items-start justify-between gap-3 rounded-2xl border p-5 text-left shadow-xs transition hover:shadow-md ${
    active
      ? "border-blue-400 bg-white ring-2 ring-blue-100"
      : highlight
      ? "border-amber-300 bg-amber-50/60"
      : "border-slate-200/80 bg-white"
  }`;
  const inner = (
    <>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="mt-1 truncate text-2xl font-bold tracking-tight text-slate-900 font-mono">{value}</p>
        <p className="mt-0.5 text-xs text-slate-500">{note}</p>
      </div>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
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

  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [page, setPage] = useState(1);

  // Search and filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | ExpenseStatus>("All");
  const [projectFilter, setProjectFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");

  // Modals state
  const [detail, setDetail] = useState<Expense | null>(null);
  const [review, setReview] = useState<Expense | null>(null);
  const [reviewRejectReason, setReviewRejectReason] = useState("");
  const [reviewActionError, setReviewActionError] = useState("");
  const [overAck, setOverAck] = useState(false);

  // Bill preview modal (In-place viewing directly on this page)
  const [previewBill, setPreviewBill] = useState<{
    expense: Expense;
    billUrl: string;
  } | null>(null);

  const [toast, setToast] = useState<{
    type: "success" | "warn";
    title: string;
    message: string;
  } | null>(null);

  // Financial calculations: ONLY Approved expenses count in spending & cost per result
  const approvedFor = (projectId: string) =>
    expenses
      .filter((e) => e.projectId === projectId && e.status === "Approved")
      .reduce((sum, e) => sum + e.amount, 0);

  const plannedBudget = projects.reduce((s, p) => s + p.budget, 0);
  const confirmedTotal = projects.reduce((s, p) => s + p.confirmedFunding, 0);
  const approvedTotal = expenses
    .filter((e) => e.status === "Approved")
    .reduce((s, e) => s + e.amount, 0);
  const pendingList = expenses.filter((e) => e.status === "Pending");
  const pendingAmount = pendingList.reduce((s, e) => s + e.amount, 0);
  const remainingConfirmed = confirmedTotal - approvedTotal;

  const overspentProjects = projects.filter(
    (p) => approvedFor(p.id) > p.confirmedFunding
  );

  // Filter, sort, paginate
  const q = searchQuery.trim().toLowerCase();
  const filtered = expenses
    .filter((e) => {
      const project = getProject(e.projectId);
      return (
        (statusFilter === "All" || e.status === statusFilter) &&
        (projectFilter === "All" || e.projectId === projectFilter) &&
        (categoryFilter === "All" || e.category === categoryFilter) &&
        (!q ||
          e.code.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          e.payee.toLowerCase().includes(q) ||
          e.invoiceRef.toLowerCase().includes(q) ||
          e.recordedBy.toLowerCase().includes(q) ||
          (e.claimedBy ?? "").toLowerCase().includes(q) ||
          project.name.toLowerCase().includes(q) ||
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
    categoryFilter !== "All" ||
    sortBy !== "newest";

  function clearAllFilters() {
    setSearchQuery("");
    setStatusFilter("All");
    setProjectFilter("All");
    setCategoryFilter("All");
    setSortBy("newest");
    setPage(1);
  }

  // Open in-place bill viewer directly
  function openBillPreview(e: Expense) {
    const sampleUrl =
      e.billUrl ||
      (e.billFile.endsWith(".jpg")
        ? "https://images.unsplash.com/photo-1554415707-9e4966ae8cf1?auto=format&fit=crop&w=900&q=80"
        : "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=900&q=80");
    setPreviewBill({ expense: e, billUrl: sampleUrl });
  }

  // Review Modal Handlers
  function openReview(expense: Expense) {
    setDetail(null);
    setReview(expense);
    setReviewRejectReason("");
    setReviewActionError("");
    setOverAck(false);
  }

  function handleReviewApprove() {
    if (!review) return;
    const project = getProject(review.projectId);
    const exceeds = approvedFor(project.id) + review.amount > project.confirmedFunding;

    if (review.recordedBy === CURRENT_USER) {
      setReviewActionError("You recorded this expense yourself, so another manager must approve it.");
      return;
    }
    if (exceeds && !overAck) {
      setReviewActionError("Please tick the box to acknowledge spending will exceed confirmed funding.");
      return;
    }

    const target = review;
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === target.id
          ? {
              ...e,
              status: "Approved",
              reviewedBy: CURRENT_USER,
              reviewedOn: todayIso(),
              rejectionReason: undefined,
            }
          : e
      )
    );
    setToast({
      type: "success",
      title: `${target.code} approved`,
      message: `${npr(target.amount)} added to approved spending and cost per result calculation for ${project.name}.`,
    });
    setReview(null);
  }

  function handleReviewReject() {
    if (!review) return;
    const reason = reviewRejectReason.trim();
    if (!reason) {
      setReviewActionError("Rejection reason is required before rejecting this expense.");
      return;
    }

    const target = review;
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === target.id
          ? {
              ...e,
              status: "Rejected",
              reviewedBy: CURRENT_USER,
              reviewedOn: todayIso(),
              rejectionReason: reason,
            }
          : e
      )
    );
    setToast({
      type: "warn",
      title: `${target.code} rejected`,
      message: `${target.recordedBy} will see the reason and can submit a corrected voucher. It is not counted in spending.`,
    });
    setReview(null);
  }

  const reviewProject = review ? getProject(review.projectId) : null;
  const reviewExceeds =
    review && reviewProject
      ? approvedFor(reviewProject.id) + review.amount > reviewProject.confirmedFunding
      : false;
  const reviewPeriodNote =
    review && reviewProject ? periodNote(reviewProject, review.date) : null;

  return (
    <>
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-6 py-4 shadow-xs sm:px-8">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Expenses</h2>
          <p className="text-xs text-slate-500">
            Review expenses recorded by Finance. Inspect bills, approve or reject them here.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-slate-900 to-blue-700 text-xs font-bold text-white">
            PM
          </span>
          <div className="hidden leading-tight sm:block">
            <p className="text-xs font-bold text-slate-900">{CURRENT_USER}</p>
            <p className="text-[11px] text-slate-500">Project Manager</p>
          </div>
        </div>
      </header>

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Toast Notification */}
        {toast && (
          <div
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

        {/* Governance & Flow Explanation Banner */}
        <div className="flex items-start gap-3 rounded-2xl border border-blue-200/70 bg-blue-50/70 p-4 text-blue-900">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
          <div>
            <p className="text-sm font-bold">Expenses are recorded by the Finance Officer</p>
            <p className="text-xs opacity-90 leading-relaxed mt-0.5">
              As Project Manager, you review each expense together with its attached bill before approving or rejecting it. 
              <strong> Only approved expenses count toward project spending and cost per result calculations.</strong> 
              Pending and rejected expenses do not affect project financial balances.
            </p>
          </div>
        </div>

        {/* Overspending Alert Banner */}
        {overspentProjects.length > 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-bold">Spending Exceeds Confirmed Funding</p>
              <ul className="mt-1 list-inside list-disc text-xs opacity-90">
                {overspentProjects.map((p) => (
                  <li key={p.id}>
                    {p.name}: approved spending {npr(approvedFor(p.id))}, confirmed funding {npr(p.confirmedFunding)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Confirmed Funding"
            value={npr(confirmedTotal)}
            note={`Planned budget ${npr(plannedBudget)}`}
            icon={<Coins className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            label="Approved Expenses"
            value={npr(approvedTotal)}
            note={`${pct1(approvedTotal, confirmedTotal)}% of confirmed funding`}
            icon={<Receipt className="h-5 w-5" />}
            tone="bg-indigo-100 text-indigo-700"
          />
          <SummaryCard
            label="Remaining Confirmed Funding"
            value={npr(remainingConfirmed)}
            note={`${pct1(approvedTotal, plannedBudget)}% of planned budget used (Approved Expenses only)`}
            icon={<Wallet className="h-5 w-5" />}
            tone={
              remainingConfirmed < 0
                ? "bg-rose-100 text-rose-700"
                : "bg-teal-100 text-teal-700"
            }
          />
          <SummaryCard
            label="Waiting for your approval"
            value={String(pendingList.length)}
            note={`${npr(pendingAmount)} to review`}
            icon={<Clock className="h-5 w-5" />}
            tone="bg-amber-100 text-amber-700"
            highlight={pendingList.length > 0}
            onClick={() => {
              setStatusFilter(statusFilter === "Pending" ? "All" : "Pending");
              setPage(1);
            }}
            active={statusFilter === "Pending"}
          />
        </div>

        {/* Expense Status Rules Summary */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 font-bold">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <span className="font-bold text-slate-900">Expense Status Rules: </span>
                <span className="text-slate-600">
                  <span className="font-semibold text-amber-800">Pending:</span> Waiting for PM review ·{" "}
                  <span className="font-semibold text-emerald-800">Approved:</span> Bill verified by PM; counts in project spending & cost per result ·{" "}
                  <span className="font-semibold text-rose-800">Rejected:</span> Disapproved with mandatory reason (excluded from spending).
                </span>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 self-start md:self-auto rounded-lg bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 border border-emerald-200 shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Approved Spending Only</span>
            </div>
          </div>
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
              placeholder="Search by expense code, bill ref, payee, project..."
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
                setPage(1);
              }}
              options={[
                { value: "All", label: "All Projects" },
                ...projects.map((p) => ({ value: p.id, label: p.name })),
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

        {/* Expenses Table */}
        {filtered.length === 0 ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <p className="text-base font-bold text-slate-900">
              {hasActiveFilters ? "No matching expenses" : "Nothing to review"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              {hasActiveFilters
                ? "No expenses match your search and filters. Try adjusting or resetting them."
                : "When the Finance Officer records an expense, it will appear here for your review."}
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
              <h3 className="text-sm font-bold text-slate-900">All Expenses</h3>
              <span className="rounded-full border border-blue-200/70 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                {filtered.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-6 pr-4">Expense</th>
                    <th className="py-3.5 pr-4">Project</th>
                    <th className="py-3.5 pr-4">Activity</th>
                    <th className="py-3.5 pr-4">Category</th>
                    <th className="py-3.5 pr-4">Amount</th>
                    <th className="py-3.5 pr-4">Recorded By</th>
                    <th className="py-3.5 pr-4">Bill</th>
                    <th className="py-3.5 pr-4">Status</th>
                    <th className="py-3.5 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((e) => {
                    const project = getProject(e.projectId);
                    const note = periodNote(project, e.date);
                    return (
                      <tr key={e.id} className="align-top transition-colors hover:bg-slate-50/60">
                        {/* 1. Expense: ID + expense name */}
                        <td className="max-w-[260px] py-3.5 pl-6 pr-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                              {e.code}
                            </span>
                          </div>
                          <p className="font-bold text-slate-900 text-sm leading-snug mt-1">{e.title}</p>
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

                        {/* 2. Project */}
                        <td className="max-w-[170px] py-3.5 pr-4 text-xs font-semibold text-slate-800">
                          {project.name}
                        </td>

                        {/* 3. Activity: Linked activity / Shared Cost */}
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

                        {/* 4. Category */}
                        <td className="py-3.5 pr-4 text-xs text-slate-700 whitespace-nowrap">
                          {e.category}
                        </td>

                        {/* 5. Amount */}
                        <td className="py-3.5 pr-4 text-sm font-bold text-slate-900 whitespace-nowrap font-mono">
                          {npr(e.amount)}
                        </td>

                        {/* 6. Recorded By: Finance Officer with Claim by below in small text */}
                        <td className="py-3.5 pr-4 text-xs whitespace-nowrap">
                          <p className="font-bold text-slate-900">{e.recordedBy}</p>
                          <p className="text-[11px] text-slate-400">Finance Officer</p>
                          {e.claimedBy && (
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                              Claim by <span className="text-slate-700 font-semibold">{e.claimedBy}</span>
                            </p>
                          )}
                          <p className="text-[10px] text-slate-400 mt-0.5">{fmtDate(e.date)}</p>
                        </td>

                        {/* 7. Bill: View Bill */}
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openBillPreview(e)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 hover:border-blue-300 shadow-2xs transition"
                          >
                            <Paperclip className="h-3.5 w-3.5 text-blue-500" />
                            View Bill
                          </button>
                        </td>

                        {/* 8. Status */}
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <StatusPill status={e.status} />
                        </td>

                        {/* 9. Actions: Review for Pending / View Details for Approved or Rejected */}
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

            {/* Pagination footer */}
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
          Only approved expenses count in project spending and in cost per result. Pending and rejected expenses are strictly excluded. Dates are recorded in AD.
        </p>

        {/* ------------------------------------------------------------- */}
        {/* MODAL 1: PENDING EXPENSE REVIEW (Strictly matching user spec)  */}
        {/* ------------------------------------------------------------- */}
        {review && reviewProject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="relative w-full max-w-2xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl overflow-hidden my-6">
              {/* Header */}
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
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Body */}
              <div className="mt-4 max-h-[65vh] space-y-4 overflow-y-auto pr-1 text-xs">
                {/* Key Grid Information */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Amount */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Amount</span>
                    <p className="text-xl font-bold text-slate-900 font-mono mt-0.5">{npr(review.amount)}</p>
                  </div>

                  {/* Category */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Category</span>
                    <p className="text-sm font-bold text-slate-900 mt-1">{review.category}</p>
                  </div>

                  {/* Linked Activity */}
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

                  {/* Recorded By */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Recorded By</span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{review.recordedBy}</p>
                    <span className="text-[11px] text-slate-400 font-medium">Finance Officer</span>
                  </div>

                  {/* Claim By */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Claim By</span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{review.claimedBy || "Direct Organization Cost"}</p>
                    <span className="text-[11px] text-slate-400 font-medium">Field Staff</span>
                  </div>
                </div>

                {/* Bill / Invoice Card */}
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-900">Bill / Invoice</span>
                    <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                      Mandatory Bill Attached
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 font-bold">
                        <FileText className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-900 font-mono">{review.billFile}</p>
                        <p className="text-[11px] text-slate-500">
                          {review.billFile.endsWith(".jpg") || review.billFile.endsWith(".png") ? "Attached bill · Image" : "Attached bill · PDF"} · Payee: {review.payee}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openBillPreview(review)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition cursor-pointer shadow-xs shrink-0"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Bill
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">
                    PM le bill ra expense details check garera decision linxa.
                  </p>
                </div>

                {/* Rejection reason (required if rejecting) */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-800">
                      Rejection reason <span className="text-slate-400 font-normal">(required if rejecting)</span>
                    </label>
                    <span className="text-[11px] text-slate-400">Required only for Reject</span>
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
                    <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-rose-600">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {reviewActionError}
                    </p>
                  )}
                </div>

                {/* Project Budget Context */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-[11px] text-slate-600">
                  Confirmed funding for {reviewProject.name}: <strong className="text-slate-900">{npr(reviewProject.confirmedFunding)}</strong>. Approved spending so far: <strong className="text-slate-900">{npr(approvedFor(reviewProject.id))}</strong>.
                  Upon approval, approved spending becomes <strong className={reviewExceeds ? "text-rose-700" : "text-emerald-700"}>{npr(approvedFor(reviewProject.id) + review.amount)}</strong>.
                </div>

                {reviewPeriodNote && (
                  <p className="flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-[11px] font-semibold text-amber-800">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {reviewPeriodNote}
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
                      <strong>Spending exceeds confirmed funding.</strong> I acknowledge and still authorize this approval.
                    </span>
                  </label>
                )}
              </div>

              {/* Actions Footer */}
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
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition shadow-2xs"
                  >
                    <X className="h-4 w-4" />
                    Reject
                  </button>

                  <button
                    type="button"
                    onClick={handleReviewApprove}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-xs"
                  >
                    <Check className="h-4 w-4" />
                    Approve Expense
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* MODAL 2: IN-PLACE BILL PREVIEW MODAL (No download required)   */}
        {/* ------------------------------------------------------------- */}
        {previewBill && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="relative w-full max-w-3xl rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white shadow-2xl my-6">
              <div className="flex items-start justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-bold">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-white">{previewBill.expense.title}</h3>
                      <span className="rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 px-2 py-0.5 text-[10px] font-bold font-mono">
                        {previewBill.expense.code}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      {previewBill.expense.billFile} · Ref: {previewBill.expense.invoiceRef} · Payee: {previewBill.expense.payee}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewBill(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* High-Resolution Bill Preview Canvas */}
              <div className="relative my-4 flex min-h-[300px] max-h-[500px] items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
                <img
                  src={previewBill.billUrl}
                  alt={previewBill.expense.title}
                  className="max-h-[460px] w-auto max-w-full rounded-lg object-contain shadow-md"
                />
              </div>

              {/* Metadata & Archive Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs">
                <div className="flex items-center gap-3 text-slate-400 flex-wrap">
                  <span>
                    Amount: <strong className="text-emerald-400 font-mono text-sm">{npr(previewBill.expense.amount)}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Recorded by: <strong className="text-white">{previewBill.expense.recordedBy}</strong>
                  </span>
                  {previewBill.expense.claimedBy && (
                    <>
                      <span>•</span>
                      <span>
                        Claim by: <strong className="text-slate-200">{previewBill.expense.claimedBy}</strong>
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/manager/documents?search=${encodeURIComponent(previewBill.expense.invoiceRef)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition"
                  >
                    <Files className="h-3.5 w-3.5" />
                    Documents Archive
                  </Link>
                  <button
                    type="button"
                    onClick={() => alert(`Downloading verified original invoice: ${previewBill.expense.billFile}...`)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500 transition shadow-xs cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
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

        {/* ------------------------------------------------------------- */}
        {/* MODAL 3: VIEW DETAILS MODAL (Approved and Rejected Expenses)   */}
        {/* ------------------------------------------------------------- */}
        {detail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                    <Receipt className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{detail.title}</h3>
                    <p className="text-xs text-slate-500">{detail.code} · {getProject(detail.projectId).name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetail(null)}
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
                      Counted in Spending & Cost Per Result
                    </span>
                  )}
                  {detail.status === "Rejected" && (
                    <span className="rounded-full bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 text-[10px] font-bold">
                      Excluded from Project Spending
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">1. Expense Information</h4>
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
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Payee</dt>
                      <dd className="font-semibold text-slate-900">{detail.payee}</dd>
                    </div>
                    <div className="col-span-2 border-t border-slate-200/60 pt-2">
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Linked to</dt>
                      <dd className="font-semibold text-slate-900">{linkText(detail.link)}</dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">2. Attached Bill</h4>
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                        <FileText className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-900 font-mono">{detail.billFile}</p>
                        <p className="text-[11px] text-slate-400">Ref: {detail.invoiceRef}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openBillPreview(detail)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 transition"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Bill
                    </button>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">3. Audit Trail</h4>
                  <ul className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs text-slate-700">
                    <li>
                      Recorded by <strong className="text-slate-900">{detail.recordedBy}</strong> (Finance Officer)
                    </li>
                    {detail.claimedBy && (
                      <li>
                        Claim made by <strong className="text-slate-900">{detail.claimedBy}</strong> (Field Staff)
                      </li>
                    )}
                    {detail.reviewedBy ? (
                      <li>
                        {detail.status === "Rejected" ? "Rejected" : "Approved"} by{" "}
                        <strong className="text-slate-900">{detail.reviewedBy}</strong> (Project Manager)
                        {detail.reviewedOn ? ` on ${fmtDate(detail.reviewedOn)}` : ""}
                      </li>
                    ) : (
                      <li className="text-amber-700">Waiting for Project Manager&apos;s review.</li>
                    )}
                  </ul>
                  {detail.rejectionReason && (
                    <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                      <p className="font-bold">Rejection Reason</p>
                      <p className="mt-0.5">{detail.rejectionReason}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
                >
                  Close
                </button>
                {detail.status === "Pending" && (
                  <button
                    type="button"
                    onClick={() => openReview(detail)}
                    className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                  >
                    Review
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
