"use client";

import { useId, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  History,
  Paperclip,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Undo2,
  Upload,
  Wallet,
  X,
} from "lucide-react";

type ExpenseStatus = "Pending" | "Approved" | "Rejected" | "Withdrawn";
type LinkKind = "activity" | "shared";

type ActivityRef = { code: string; name: string };

type ProjectInfo = {
  id: string;
  name: string;
  confirmedFunding: number; // NPR, confirmed by funders
  startDate: string; // ISO date
  endDate: string; // ISO date
  activities: ActivityRef[];
};

type ExpenseLink =
  | { kind: "activity"; code: string; name: string }
  | { kind: "shared"; category: string };

type HistoryItem = { date: string; text: string };

type Expense = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  link: ExpenseLink;
  category: string;
  amount: number; // NPR. A reversal entry has a negative amount.
  payee: string;
  invoiceRef: string;
  billFile: string;
  recordedBy: string; // the Finance Officer
  claimedBy?: string; // field staff who made the claim
  date: string; // ISO date of the expense
  status: ExpenseStatus;
  reviewedBy?: string;
  reviewedOn?: string;
  rejectionReason?: string;
  notes?: string;
  resubmittedFrom?: string; // code of the rejected expense this one replaces
  resubmittedAs?: string; // code of the new expense that replaced this rejected one
  reversalOf?: string; // code of the approved expense this entry cancels
  history: HistoryItem[];
};

type SeedExpense = Omit<Expense, "history">;

type FormState = {
  projectId: string;
  linkKind: LinkKind;
  activityCode: string;
  sharedCategory: string;
  category: string;
  title: string;
  payee: string;
  invoiceRef: string;
  amount: string;
  date: string;
  claimedBy: string;
  notes: string;
  ackDuplicate: boolean;
};

type FormErrors = Partial<Record<keyof FormState | "billFile", string>>;

type FormMode =
  | { kind: "new" }
  | { kind: "edit"; expense: Expense }
  | { kind: "fix"; expense: Expense };

// ---------------------------------------------------------------
// Settings and sample data. Real values will come from the database later.
// ---------------------------------------------------------------
const CURRENT_USER = "Anita Basnet"; // the logged-in Finance Officer
const PAGE_SIZE = 10;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

const categories = [
  "Equipment & Hardware",
  "Training & Workshops",
  "Community Supplies",
  "Field Travel & Logistics",
  "Salaries & Admin",
  "Other",
];

const sharedCategories = [
  "Office rent",
  "Staff salaries",
  "Internet and electricity",
  "General vehicle and fuel",
];

const staffList = [
  "Ramesh Thapa",
  "Dr. Bishal Adhikari",
  "Dipendra Shahi",
  "Sunita Chaudhary",
  "Pooja Gurung",
];

const reversalPresets = [
  "The amount was entered wrongly.",
  "The expense was recorded under the wrong project or activity.",
  "The bill was cancelled or refunded by the vendor.",
  "The same expense was recorded twice.",
];

const projects: ProjectInfo[] = [
  {
    id: "p1",
    name: "Rural Student Digital Literacy",
    confirmedFunding: 1000000,
    startDate: "2026-01-15",
    endDate: "2026-12-15",
    activities: [
      { code: "ACT-01", name: "School Lab Computer Hardware Setup" },
      { code: "ACT-02", name: "Trainer Training for Rural School Teachers" },
    ],
  },
  {
    id: "p2",
    name: "Women Health Camp",
    confirmedFunding: 500000,
    startDate: "2026-02-01",
    endDate: "2026-11-30",
    activities: [
      { code: "ACT-03", name: "Maternal Health Screening Camp - Stage 1" },
      { code: "ACT-04", name: "Medical Supplies Distribution & Logistics" },
    ],
  },
  {
    id: "p3",
    name: "Youth Skills Training",
    confirmedFunding: 400000,
    startDate: "2026-04-01",
    endDate: "2027-03-31",
    activities: [{ code: "ACT-07", name: "Welding Skills Batch 1" }],
  },
  {
    id: "p4",
    name: "Karnali Safe Drinking Water Initiative",
    confirmedFunding: 1500000,
    startDate: "2025-06-01",
    endDate: "2026-05-31",
    activities: [
      { code: "ACT-05", name: "Pipeline Installation" },
      { code: "ACT-06", name: "Water Quality Testing & Community Handover" },
    ],
  },
  {
    id: "p5",
    name: "Climate Resilient Agroforestry",
    confirmedFunding: 1000000,
    startDate: "2026-03-01",
    endDate: "2027-02-28",
    activities: [{ code: "ACT-08", name: "Seedling Nursery Setup" }],
  },
];

const seedExpenses: SeedExpense[] = [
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
    link: { kind: "activity", code: "ACT-03", name: "Maternal Health Screening Camp - Stage 1" },
    category: "Community Supplies",
    amount: 185000,
    payee: "Pokhara Pharma Distributors",
    invoiceRef: "PHARM-99120",
    billFile: "PHARM-99120.pdf",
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
    recordedBy: "Anita Basnet",
    claimedBy: "Pooja Gurung",
    date: "2026-03-28",
    status: "Rejected",
    reviewedBy: "Sita Sharma",
    reviewedOn: "2026-03-30",
    rejectionReason: "Amount is above the approved plan or quotation.",
  },
  {
    id: "e108",
    code: "EXP-108",
    title: "Fuel for Field Vehicle, Women Health Camp",
    projectId: "p2",
    link: { kind: "activity", code: "ACT-04", name: "Medical Supplies Distribution & Logistics" },
    category: "Field Travel & Logistics",
    amount: 12500,
    payee: "Pokhara Fuel Station",
    invoiceRef: "PFS-2204",
    billFile: "PFS-2204.jpg",
    recordedBy: "Anita Basnet",
    claimedBy: "Pooja Gurung",
    date: "2026-03-25",
    status: "Rejected",
    reviewedBy: "Sita Sharma",
    reviewedOn: "2026-03-29",
    rejectionReason: "Bill or receipt is missing, unclear or does not match the amount.",
  },
];

// Build the first history lines from the sample data.
function withHistory(e: SeedExpense): Expense {
  const history: HistoryItem[] = [{ date: e.date, text: `Recorded by ${e.recordedBy}` }];
  if (e.reviewedBy && e.reviewedOn) {
    history.push({
      date: e.reviewedOn,
      text: `${e.status === "Rejected" ? "Rejected" : "Approved"} by ${e.reviewedBy}`,
    });
  }
  return { ...e, history };
}

const emptyForm: FormState = {
  projectId: "",
  linkKind: "activity",
  activityCode: "",
  sharedCategory: "",
  category: "",
  title: "",
  payee: "",
  invoiceRef: "",
  amount: "",
  date: "",
  claimedBy: "",
  notes: "",
  ackDuplicate: false,
};

const statusStyle: Record<ExpenseStatus, string> = {
  Pending: "border-amber-200/80 bg-amber-50 text-amber-700",
  Approved: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  Rejected: "border-rose-200/80 bg-rose-50 text-rose-700",
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-500",
};

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
// NPR in lakh/crore format, for example NPR 3,20,000
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;
const pct1 = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const todayIso = () => new Date().toISOString().slice(0, 10);

// Dates are stored as ISO and shown in AD for now. Bikram Sambat (BS)
// display will be added together with a date conversion library.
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
  if (date < p.startDate) return `Dated before the project start (${fmtDate(p.startDate)}).`;
  if (date > p.endDate) return `Dated after the project end (${fmtDate(p.endDate)}).`;
  return null;
}

function toForm(e: Expense): FormState {
  return {
    projectId: e.projectId,
    linkKind: e.link.kind,
    activityCode: e.link.kind === "activity" ? e.link.code : "",
    sharedCategory: e.link.kind === "shared" ? e.link.category : "",
    category: e.category,
    title: e.title,
    payee: e.payee,
    invoiceRef: e.invoiceRef,
    amount: String(e.amount),
    date: e.date,
    claimedBy: e.claimedBy ?? "",
    notes: e.notes ?? "",
    ackDuplicate: false,
  };
}

// ---------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------
function StatusPill({ status }: { status: ExpenseStatus }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusStyle[status]}`}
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
  tint,
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
  tint?: "amber" | "rose";
}) {
  const border =
    tint === "rose"
      ? "border-rose-300 bg-rose-50/60"
      : tint === "amber"
      ? "border-amber-300 bg-amber-50/60"
      : "border-slate-200/80 bg-white";
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-2xl border p-5 shadow-xs transition hover:shadow-md ${border}`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="mt-1 truncate text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        <p className="mt-0.5 text-xs text-slate-500">{note}</p>
      </div>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        {icon}
      </span>
    </div>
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

function Modal({
  title,
  subtitle,
  icon,
  iconTone,
  onClose,
  wide = false,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconTone: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`my-8 w-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 ${
          wide ? "max-w-2xl" : "max-w-lg"
        }`}
      >
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconTone}`}>
              {icon}
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({
  label,
  required = false,
  error,
  htmlFor,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-bold text-slate-800">
        {label} {required && <span className="text-rose-600">*</span>}
      </label>
      {children}
      {error && (
        <p className="flex items-center gap-1 text-[11px] font-semibold text-rose-600">
          <AlertCircle className="h-3 w-3" />
          {error}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------
// Page
// ---------------------------------------------------------------
export default function FinanceExpensesPage() {
  const searchId = useId();
  const formId = useId();

  const [expenses, setExpenses] = useState<Expense[]>(() => seedExpenses.map(withHistory));
  const [page, setPage] = useState(1);

  // Search and filters
  const [searchQuery, setSearchQuery] = useState("");
  const [tab, setTab] = useState<"All" | ExpenseStatus>("All");
  const [projectFilter, setProjectFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");

  // Form (record, edit, fix and resubmit)
  const [formMode, setFormMode] = useState<FormMode | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [billFile, setBillFile] = useState<File | null>(null);
  const [existingBill, setExistingBill] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});

  // Other dialogs
  const [detail, setDetail] = useState<Expense | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<Expense | null>(null);
  const [reversalTarget, setReversalTarget] = useState<Expense | null>(null);
  const [reversalReason, setReversalReason] = useState("");
  const [reversalError, setReversalError] = useState("");

  const [toast, setToast] = useState<{
    type: "success" | "warn";
    title: string;
    message: string;
  } | null>(null);

  // ----- Money numbers: only approved spending and confirmed funding count -----
  const approvedFor = (projectId: string) =>
    expenses
      .filter((e) => e.projectId === projectId && e.status === "Approved")
      .reduce((sum, e) => sum + e.amount, 0);

  const pendingFor = (projectId: string, excludeId?: string) =>
    expenses
      .filter(
        (e) =>
          e.projectId === projectId &&
          e.status === "Pending" &&
          e.amount > 0 &&
          e.id !== excludeId
      )
      .reduce((sum, e) => sum + e.amount, 0);

  const confirmedTotal = projects.reduce((s, p) => s + p.confirmedFunding, 0);
  const approvedTotal = expenses
    .filter((e) => e.status === "Approved")
    .reduce((s, e) => s + e.amount, 0);
  const remaining = confirmedTotal - approvedTotal;

  const pendingList = expenses.filter((e) => e.status === "Pending");
  const pendingAmount = pendingList.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0);
  const pendingReversals = pendingList.filter((e) => e.amount < 0).length;

  const needFix = expenses.filter((e) => e.status === "Rejected" && !e.resubmittedAs);
  const needFixAmount = needFix.reduce((s, e) => s + e.amount, 0);

  const tabCounts: Record<string, number> = {
    All: expenses.length,
    Pending: expenses.filter((e) => e.status === "Pending").length,
    Approved: expenses.filter((e) => e.status === "Approved").length,
    Rejected: expenses.filter((e) => e.status === "Rejected").length,
    Withdrawn: expenses.filter((e) => e.status === "Withdrawn").length,
  };

  // The reversal that is still active for an approved expense (pending or approved)
  const activeReversal = (code: string) =>
    expenses.find(
      (e) => e.reversalOf === code && (e.status === "Pending" || e.status === "Approved")
    );

  // ----- Filter, sort, paginate -----
  const q = searchQuery.trim().toLowerCase();
  const filtered = expenses
    .filter((e) => {
      const project = getProject(e.projectId);
      return (
        (tab === "All" || e.status === tab) &&
        (projectFilter === "All" || e.projectId === projectFilter) &&
        (categoryFilter === "All" || e.category === categoryFilter) &&
        (!q ||
          e.code.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          e.payee.toLowerCase().includes(q) ||
          e.invoiceRef.toLowerCase().includes(q) ||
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
    tab !== "All" ||
    projectFilter !== "All" ||
    categoryFilter !== "All" ||
    sortBy !== "newest";

  function clearAllFilters() {
    setSearchQuery("");
    setTab("All");
    setProjectFilter("All");
    setCategoryFilter("All");
    setSortBy("newest");
    setPage(1);
  }

  function nextCode() {
    const max = Math.max(100, ...expenses.map((e) => Number(e.code.replace("EXP-", "")) || 0));
    return `EXP-${max + 1}`;
  }

  // ----- Form: open -----
  function openNew() {
    setForm(emptyForm);
    setBillFile(null);
    setExistingBill("");
    setErrors({});
    setFormMode({ kind: "new" });
  }

  function openEdit(expense: Expense) {
    setDetail(null);
    setForm(toForm(expense));
    setBillFile(null);
    setExistingBill(expense.billFile);
    setErrors({});
    setFormMode({ kind: "edit", expense });
  }

  function openFix(expense: Expense) {
    setDetail(null);
    setForm(toForm(expense));
    setBillFile(null);
    setExistingBill(expense.billFile);
    setErrors({});
    setFormMode({ kind: "fix", expense });
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function chooseProject(projectId: string) {
    setForm((prev) => ({ ...prev, projectId, activityCode: "" }));
    setErrors((prev) => ({ ...prev, projectId: undefined, activityCode: undefined }));
  }

  function chooseFile(file: File | null) {
    setBillFile(file);
    setErrors((prev) => ({ ...prev, billFile: undefined }));
  }

  // ----- Form: live checks (warnings, not errors) -----
  const editingId = formMode?.kind === "edit" ? formMode.expense.id : undefined;
  const fixCode = formMode?.kind === "fix" ? formMode.expense.code : undefined;
  const formProject = form.projectId ? getProject(form.projectId) : null;
  const formAmount = Number(form.amount);
  const formPeriodNote = formProject ? periodNote(formProject, form.date) : null;

  const duplicate =
    form.invoiceRef.trim() && form.payee.trim()
      ? expenses.find(
          (e) =>
            e.id !== editingId &&
            e.code !== fixCode &&
            e.amount > 0 &&
            e.status !== "Withdrawn" &&
            e.invoiceRef.trim().toLowerCase() === form.invoiceRef.trim().toLowerCase() &&
            e.payee.trim().toLowerCase() === form.payee.trim().toLowerCase()
        )
      : undefined;

  const projectedSpending =
    formProject && formAmount > 0
      ? approvedFor(formProject.id) + pendingFor(formProject.id, editingId) + formAmount
      : 0;
  const overFunding =
    formProject && formAmount > 0 && projectedSpending > formProject.confirmedFunding;

  function validate(): FormErrors {
    const e: FormErrors = {};
    if (!form.projectId) e.projectId = "Please choose a project.";
    if (form.linkKind === "activity" && !form.activityCode) {
      e.activityCode = "Choose the activity this expense belongs to.";
    }
    if (form.linkKind === "shared" && !form.sharedCategory) {
      e.sharedCategory = "Choose a shared cost category.";
    }
    if (!form.category) e.category = "Please choose an expense type.";
    if (!form.title.trim()) e.title = "A short title is required.";
    if (!form.payee.trim()) e.payee = "Payee or vendor is required.";
    if (!form.invoiceRef.trim()) e.invoiceRef = "Invoice or bill reference is required.";
    if (!form.amount || !Number.isFinite(formAmount) || formAmount <= 0) {
      e.amount = "Enter an amount greater than zero.";
    }
    if (!form.date) {
      e.date = "Expense date is required.";
    } else if (form.date > todayIso()) {
      e.date = "The date cannot be in the future.";
    }
    if (!billFile && !existingBill) {
      e.billFile = "A bill or receipt is required. An expense cannot be saved without one.";
    } else if (billFile && !ALLOWED_FILE_TYPES.includes(billFile.type)) {
      e.billFile = "Use a PDF, JPG or PNG file.";
    } else if (billFile && billFile.size > MAX_FILE_BYTES) {
      e.billFile = "The file is larger than 5 MB.";
    }
    if (duplicate && !form.ackDuplicate) {
      e.ackDuplicate = "Please confirm this is not a duplicate, or change the invoice reference.";
    }
    return e;
  }

  // ----- Form: submit -----
  function submitForm() {
    if (!formMode) return;
    const found = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    const project = getProject(form.projectId);
    const activity = project.activities.find((a) => a.code === form.activityCode);
    const link: ExpenseLink =
      form.linkKind === "activity" && activity
        ? { kind: "activity", code: activity.code, name: activity.name }
        : { kind: "shared", category: form.sharedCategory };
    const today = todayIso();
    const billName = billFile ? billFile.name : existingBill;

    if (formMode.kind === "edit") {
      const old = formMode.expense;
      const changes: string[] = [];
      if (form.projectId !== old.projectId) changes.push("project");
      if (linkText(link) !== linkText(old.link)) changes.push("linked to");
      if (form.category !== old.category) changes.push("type");
      if (form.title.trim() !== old.title) changes.push("title");
      if (form.payee.trim() !== old.payee) changes.push("payee");
      if (form.invoiceRef.trim() !== old.invoiceRef) changes.push("invoice reference");
      if (formAmount !== old.amount) {
        changes.push(`amount (${npr(old.amount)} to ${npr(formAmount)})`);
      }
      if (form.date !== old.date) changes.push("date");
      if ((form.claimedBy || undefined) !== old.claimedBy) changes.push("claim by");
      if ((form.notes.trim() || undefined) !== old.notes) changes.push("notes");
      if (billName !== old.billFile) changes.push("bill file");

      if (changes.length === 0) {
        setToast({
          type: "warn",
          title: "No changes to save",
          message: "Nothing was edited in this expense.",
        });
        setFormMode(null);
        return;
      }

      setExpenses((prev) =>
        prev.map((e) =>
          e.id === old.id
            ? {
                ...e,
                projectId: form.projectId,
                link,
                category: form.category,
                title: form.title.trim(),
                payee: form.payee.trim(),
                invoiceRef: form.invoiceRef.trim(),
                amount: formAmount,
                date: form.date,
                claimedBy: form.claimedBy || undefined,
                notes: form.notes.trim() || undefined,
                billFile: billName,
                history: [
                  ...e.history,
                  { date: today, text: `Edited by ${CURRENT_USER}: ${changes.join(", ")}` },
                ],
              }
            : e
        )
      );
      setToast({
        type: "success",
        title: `${old.code} updated`,
        message: `Changed: ${changes.join(", ")}. The old and new values are saved in the Audit Log, and it is still waiting for the Project Manager.`,
      });
      setFormMode(null);
      return;
    }

    // New expense or a resubmission after rejection
    const code = nextCode();
    const resubmittedFrom = formMode.kind === "fix" ? formMode.expense.code : undefined;

    const created: Expense = {
      id: `e${Date.now()}`,
      code,
      title: form.title.trim(),
      projectId: form.projectId,
      link,
      category: form.category,
      amount: formAmount,
      payee: form.payee.trim(),
      invoiceRef: form.invoiceRef.trim(),
      billFile: billName,
      recordedBy: CURRENT_USER,
      claimedBy: form.claimedBy || undefined,
      date: form.date,
      status: "Pending",
      notes: form.notes.trim() || undefined,
      resubmittedFrom,
      history: [
        {
          date: today,
          text: resubmittedFrom
            ? `Resubmitted by ${CURRENT_USER} (replaces ${resubmittedFrom})`
            : `Recorded by ${CURRENT_USER}`,
        },
      ],
    };

    setExpenses((prev) => {
      const updated = resubmittedFrom
        ? prev.map((e) =>
            e.code === resubmittedFrom
              ? {
                  ...e,
                  resubmittedAs: code,
                  history: [...e.history, { date: today, text: `Resubmitted as ${code}` }],
                }
              : e
          )
        : prev;
      return [created, ...updated];
    });
    clearAllFilters();
    setFormMode(null);
    setToast({
      type: "success",
      title: resubmittedFrom ? `${code} resubmitted` : `${code} submitted for approval`,
      message: resubmittedFrom
        ? `${npr(formAmount)} replaces ${resubmittedFrom} and is Pending again. It is not counted in spending until the Project Manager approves it.`
        : `${npr(formAmount)} is Pending. It is not counted in spending until the Project Manager approves it. The entry is saved in the Audit Log.`,
    });
  }

  // ----- Withdraw a pending expense -----
  function confirmWithdraw() {
    if (!withdrawTarget) return;
    const target = withdrawTarget;
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === target.id
          ? {
              ...e,
              status: "Withdrawn",
              history: [...e.history, { date: todayIso(), text: `Withdrawn by ${CURRENT_USER}` }],
            }
          : e
      )
    );
    setDetail(null);
    setWithdrawTarget(null);
    setToast({
      type: "warn",
      title: `${target.code} withdrawn`,
      message: "It was taken back before the Project Manager reviewed it. It does not count in spending, and the withdrawal is saved in the Audit Log.",
    });
  }

  // ----- Request a correction (reversal) for an approved expense -----
  function openReversal(expense: Expense) {
    setDetail(null);
    setReversalTarget(expense);
    setReversalReason("");
    setReversalError("");
  }

  function confirmReversal() {
    if (!reversalTarget) return;
    const reason = reversalReason.trim();
    if (!reason) {
      setReversalError("A reason is required. The Project Manager needs it to approve the correction.");
      return;
    }
    const target = reversalTarget;
    const code = nextCode();
    const created: Expense = {
      ...target,
      id: `e${Date.now()}`,
      code,
      title: `Reversal of ${target.code}: ${target.title}`,
      amount: -target.amount,
      recordedBy: CURRENT_USER,
      date: todayIso(),
      status: "Pending",
      reviewedBy: undefined,
      reviewedOn: undefined,
      rejectionReason: undefined,
      resubmittedFrom: undefined,
      resubmittedAs: undefined,
      reversalOf: target.code,
      notes: `Reason for correction: ${reason}`,
      history: [
        {
          date: todayIso(),
          text: `Correction requested by ${CURRENT_USER} (reverses ${target.code})`,
        },
      ],
    };
    setExpenses((prev) => [
      created,
      ...prev.map((e) =>
        e.id === target.id
          ? {
              ...e,
              history: [
                ...e.history,
                { date: todayIso(), text: `Correction requested as ${code}` },
              ],
            }
          : e
      ),
    ]);
    clearAllFilters();
    setReversalTarget(null);
    setToast({
      type: "success",
      title: `Correction ${code} requested`,
      message: `A reversal of ${npr(target.amount)} was sent to the Project Manager. ${target.code} stays unchanged until it is approved. After that, record the corrected expense as a new entry.`,
    });
  }

  const inputClass = (hasError: boolean) =>
    `w-full rounded-xl border px-3 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none transition focus:bg-white focus:ring-2 ${
      hasError
        ? "border-rose-400 bg-rose-50/30 focus:ring-rose-100"
        : "border-slate-300 bg-slate-50/50 focus:border-blue-600 focus:ring-blue-100"
    }`;

  const ghostBtn =
    "inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50";

  // Row actions depend on the status
  function rowActions(e: Expense) {
    const reversal = e.status === "Approved" ? activeReversal(e.code) : undefined;
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={() => setDetail(e)} className={ghostBtn}>
          <Eye className="h-3 w-3" />
          {e.status === "Approved" ? "View details" : "View"}
        </button>

        {e.status === "Pending" && e.recordedBy === CURRENT_USER && (
          <>
            <button type="button" onClick={() => openEdit(e)} className={ghostBtn}>
              <Pencil className="h-3 w-3" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setWithdrawTarget(e)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
            >
              <Undo2 className="h-3 w-3" />
              Withdraw
            </button>
          </>
        )}

        {e.status === "Rejected" && !e.resubmittedAs && (
          <button
            type="button"
            onClick={() => openFix(e)}
            className="cursor-pointer rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
          >
            Fix & Resubmit
          </button>
        )}

        {e.status === "Approved" && !e.reversalOf && !reversal && (
          <button
            type="button"
            onClick={() => openReversal(e)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            Request correction
          </button>
        )}
      </div>
    );
  }

  // Small notes under the status pill
  function statusNotes(e: Expense) {
    const reversal = e.status === "Approved" ? activeReversal(e.code) : undefined;
    return (
      <div className="mt-1 flex flex-col gap-0.5">
        {e.status === "Pending" && (
          <span className="text-[10px] font-semibold text-amber-700">Awaiting PM approval</span>
        )}
        {e.resubmittedAs && (
          <span className="text-[10px] font-semibold text-slate-500">
            Resubmitted as {e.resubmittedAs}
          </span>
        )}
        {e.resubmittedFrom && (
          <span className="text-[10px] font-semibold text-slate-500">
            Resubmitted from {e.resubmittedFrom}
          </span>
        )}
        {e.reversalOf && (
          <span className="text-[10px] font-semibold text-violet-700">
            Reversal of {e.reversalOf}
          </span>
        )}
        {reversal && (
          <span className="text-[10px] font-semibold text-violet-700">
            {reversal.status === "Approved"
              ? `Reversed by ${reversal.code}`
              : `Correction ${reversal.code} pending`}
          </span>
        )}
      </div>
    );
  }

  const detailReversal = detail?.status === "Approved" ? activeReversal(detail.code) : undefined;

  return (
    <>
      {/* Top bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-6 py-4 shadow-xs sm:px-8">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Expenses</h2>
          <p className="text-xs text-slate-500">
            Record expenses, upload bills, and fix rejected entries.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <button
            type="button"
            onClick={openNew}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Record New Expense
          </button>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-slate-900 to-blue-700 text-xs font-bold text-white">
              FO
            </span>
            <div className="hidden leading-tight sm:block">
              <p className="text-xs font-bold text-slate-900">{CURRENT_USER}</p>
              <p className="text-[11px] text-slate-500">Finance Officer</p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Toast */}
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

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Waiting for approval"
            value={String(pendingList.length)}
            note={`${npr(pendingAmount)} with the Project Manager${
              pendingReversals > 0 ? ` · ${pendingReversals} correction` : ""
            }`}
            icon={<Clock className="h-5 w-5" />}
            tone="bg-amber-100 text-amber-700"
            tint={pendingList.length > 0 ? "amber" : undefined}
          />
          <SummaryCard
            label="Rejected, need your fix"
            value={String(needFix.length)}
            note={`${npr(needFixAmount)} to correct and resubmit`}
            icon={<AlertCircle className="h-5 w-5" />}
            tone="bg-rose-100 text-rose-700"
            tint={needFix.length > 0 ? "rose" : undefined}
          />
          <SummaryCard
            label="Approved expenses"
            value={npr(approvedTotal)}
            note={`${pct1(approvedTotal, confirmedTotal)}% of confirmed funding`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            label="Remaining confirmed funding"
            value={npr(remaining)}
            note={`Confirmed ${npr(confirmedTotal)} minus approved expenses`}
            icon={<Wallet className="h-5 w-5" />}
            tone={remaining < 0 ? "bg-rose-100 text-rose-700" : "bg-teal-100 text-teal-700"}
          />
        </div>

        {/* Tabs, search and filters */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Expense status">
            {(["All", "Pending", "Approved", "Rejected", "Withdrawn"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => {
                  setTab(t);
                  setPage(1);
                }}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  tab === t
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t} ({tabCounts[t]})
              </button>
            ))}
          </div>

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

        {/* Expenses table */}
        {filtered.length === 0 ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <p className="text-base font-bold text-slate-900">No matching expenses</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              No expenses match your search and filters. Try adjusting or resetting them.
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
              <table className="w-full min-w-[1180px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-6 pr-4">Expense</th>
                    <th className="py-3.5 pr-4">Project</th>
                    <th className="py-3.5 pr-4">Linked to</th>
                    <th className="py-3.5 pr-4">Category</th>
                    <th className="py-3.5 pr-4">Amount</th>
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
                        <td className="max-w-[260px] py-3.5 pl-6 pr-4">
                          <p className="text-[11px] font-bold text-slate-500">{e.code}</p>
                          <p className="text-sm font-bold leading-snug text-slate-900">{e.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Ref: {e.invoiceRef} · {e.payee} · {fmtDate(e.date)}
                          </p>
                          {e.claimedBy && (
                            <p className="text-[11px] text-slate-500">Claim by {e.claimedBy}</p>
                          )}
                          {note && (
                            <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {note}
                            </p>
                          )}
                          {e.status === "Rejected" && e.rejectionReason && (
                            <p className="mt-1.5 rounded-lg border border-rose-200 bg-rose-50 p-2 text-[11px] text-rose-900">
                              <strong>PM&apos;s reason:</strong> {e.rejectionReason}
                            </p>
                          )}
                        </td>
                        <td className="max-w-[170px] py-3.5 pr-4 text-xs font-semibold text-slate-800">
                          {project.name}
                        </td>
                        <td className="max-w-[210px] py-3.5 pr-4 text-xs text-slate-700">
                          <span
                            className={`inline-block rounded-md border px-2 py-0.5 ${
                              e.link.kind === "shared"
                                ? "border-violet-200 bg-violet-50 text-violet-700"
                                : "border-slate-200 bg-slate-50 text-slate-700"
                            }`}
                          >
                            {linkText(e.link)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-slate-700">{e.category}</td>
                        <td
                          className={`whitespace-nowrap py-3.5 pr-4 text-xs font-bold ${
                            e.amount < 0 ? "text-violet-700" : "text-slate-900"
                          }`}
                        >
                          {e.amount < 0 ? `- ${npr(-e.amount)}` : npr(e.amount)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <button
                            type="button"
                            onClick={() => setDetail(e)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                          >
                            <Paperclip className="h-3 w-3" />
                            View bill
                          </button>
                        </td>
                        <td className="py-3.5 pr-4">
                          <StatusPill status={e.status} />
                          {statusNotes(e)}
                        </td>
                        <td className="py-3.5 pr-6">{rowActions(e)}</td>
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

        <div className="flex items-start gap-2 text-xs text-slate-400">
          <Receipt className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            You record expenses but cannot approve or reject them. Pending, rejected and withdrawn expenses do not count as spending. Approved expenses cannot be edited. To fix one, request a correction, which the Project Manager must approve. Dates are shown in AD for now. Numbers here are sample data.
          </p>
        </div>

        {/* MODAL: Record, edit, or fix and resubmit */}
        {formMode && (
          <Modal
            title={
              formMode.kind === "new"
                ? "Record New Expense"
                : formMode.kind === "edit"
                ? `Edit ${formMode.expense.code}`
                : `Fix & Resubmit ${formMode.expense.code}`
            }
            subtitle={
              formMode.kind === "new"
                ? "It stays Pending until the Project Manager approves it"
                : formMode.kind === "edit"
                ? "You can edit it until the Project Manager reviews it. Changes are saved in the Audit Log."
                : "A new entry is created that replaces the rejected one"
            }
            icon={
              formMode.kind === "new" ? (
                <Plus className="h-5 w-5" />
              ) : formMode.kind === "edit" ? (
                <Pencil className="h-5 w-5" />
              ) : (
                <RotateCcw className="h-5 w-5" />
              )
            }
            iconTone={
              formMode.kind === "fix" ? "bg-rose-100 text-rose-700" : "bg-blue-100 text-blue-700"
            }
            onClose={() => setFormMode(null)}
            wide
          >
            <div className="mt-4 max-h-[62vh] space-y-4 overflow-y-auto pr-1">
              {formMode.kind === "fix" && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <p className="font-bold">
                    Reason from {formMode.expense.reviewedBy}
                    {formMode.expense.reviewedOn ? ` (${fmtDate(formMode.expense.reviewedOn)})` : ""}
                  </p>
                  <p className="mt-0.5">{formMode.expense.rejectionReason}</p>
                </div>
              )}

              <Field label="Project" required error={errors.projectId} htmlFor={`${formId}-project`}>
                <select
                  id={`${formId}-project`}
                  value={form.projectId}
                  onChange={(e) => chooseProject(e.target.value)}
                  className={`${inputClass(!!errors.projectId)} cursor-pointer`}
                >
                  <option value="">Choose a project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>

              <div>
                <p className="mb-1.5 text-xs font-bold text-slate-800">
                  Linked to <span className="text-rose-600">*</span>
                </p>
                <div className="mb-3 inline-flex rounded-xl border border-slate-200/80 bg-slate-100/80 p-1">
                  {(["activity", "shared"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setField("linkKind", k)}
                      aria-pressed={form.linkKind === k}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                        form.linkKind === k
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {k === "activity" ? "An activity" : "Shared cost"}
                    </button>
                  ))}
                </div>

                {form.linkKind === "activity" ? (
                  <Field label="Activity" error={errors.activityCode} htmlFor={`${formId}-activity`}>
                    <select
                      id={`${formId}-activity`}
                      value={form.activityCode}
                      onChange={(e) => setField("activityCode", e.target.value)}
                      disabled={!formProject}
                      className={`${inputClass(!!errors.activityCode)} cursor-pointer disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <option value="">
                        {formProject ? "Choose an activity" : "Choose a project first"}
                      </option>
                      {formProject?.activities.map((a) => (
                        <option key={a.code} value={a.code}>
                          {a.code} · {a.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                ) : (
                  <Field label="Shared cost category" error={errors.sharedCategory} htmlFor={`${formId}-shared`}>
                    <select
                      id={`${formId}-shared`}
                      value={form.sharedCategory}
                      onChange={(e) => setField("sharedCategory", e.target.value)}
                      className={`${inputClass(!!errors.sharedCategory)} cursor-pointer`}
                    >
                      <option value="">Choose a category</option>
                      {sharedCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-400">
                      Use this for costs of the whole project, such as rent or salaries.
                    </p>
                  </Field>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Expense type" required error={errors.category} htmlFor={`${formId}-category`}>
                  <select
                    id={`${formId}-category`}
                    value={form.category}
                    onChange={(e) => setField("category", e.target.value)}
                    className={`${inputClass(!!errors.category)} cursor-pointer`}
                  >
                    <option value="">Choose a type</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Title" required error={errors.title} htmlFor={`${formId}-title`}>
                  <input
                    id={`${formId}-title`}
                    value={form.title}
                    onChange={(e) => setField("title", e.target.value)}
                    placeholder="For example, Venue rent for Session 6"
                    className={inputClass(!!errors.title)}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Payee or vendor" required error={errors.payee} htmlFor={`${formId}-payee`}>
                  <input
                    id={`${formId}-payee`}
                    value={form.payee}
                    onChange={(e) => setField("payee", e.target.value)}
                    placeholder="Who was paid?"
                    className={inputClass(!!errors.payee)}
                  />
                </Field>

                <Field label="Invoice or bill reference" required error={errors.invoiceRef} htmlFor={`${formId}-ref`}>
                  <input
                    id={`${formId}-ref`}
                    value={form.invoiceRef}
                    onChange={(e) => setField("invoiceRef", e.target.value)}
                    placeholder="Number printed on the bill"
                    className={inputClass(!!errors.invoiceRef)}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Amount (NPR)" required error={errors.amount} htmlFor={`${formId}-amount`}>
                  <input
                    id={`${formId}-amount`}
                    type="number"
                    min={1}
                    value={form.amount}
                    onChange={(e) => setField("amount", e.target.value)}
                    placeholder="40000"
                    className={inputClass(!!errors.amount)}
                  />
                </Field>

                <Field label="Expense date" required error={errors.date} htmlFor={`${formId}-date`}>
                  <input
                    id={`${formId}-date`}
                    type="date"
                    value={form.date}
                    onChange={(e) => setField("date", e.target.value)}
                    className={inputClass(!!errors.date)}
                  />
                </Field>
              </div>

              {/* Live warnings */}
              {formPeriodNote && (
                <p className="flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-[11px] font-semibold text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {formPeriodNote} You can still submit, and the approver will see this note.
                </p>
              )}

              {overFunding && formProject && (
                <p className="flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] font-semibold text-rose-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Approved and pending spending for {formProject.name} would reach {npr(projectedSpending)}, above its confirmed funding of {npr(formProject.confirmedFunding)}. You can still submit, and the Project Manager will see the warning.
                </p>
              )}

              {duplicate && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="flex items-start gap-1.5 font-bold">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Possible duplicate of {duplicate.code}
                  </p>
                  <p className="mt-0.5 text-[11px]">
                    {duplicate.payee}, invoice {duplicate.invoiceRef}, {npr(duplicate.amount)} ({duplicate.status}).
                  </p>
                  <label className="mt-2 flex cursor-pointer select-none items-start gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={form.ackDuplicate}
                      onChange={(e) => setField("ackDuplicate", e.target.checked)}
                      className="mt-0.5 h-4 w-4 cursor-pointer rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                    />
                    <span>This is a different expense, not a duplicate.</span>
                  </label>
                  {errors.ackDuplicate && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                      <AlertCircle className="h-3 w-3" />
                      {errors.ackDuplicate}
                    </p>
                  )}
                </div>
              )}

              <Field label="Bill or receipt" required error={errors.billFile} htmlFor={`${formId}-bill`}>
                <div
                  className={`rounded-xl border border-dashed p-3 ${
                    errors.billFile ? "border-rose-400 bg-rose-50/30" : "border-slate-300 bg-slate-50/50"
                  }`}
                >
                  {existingBill && !billFile && (
                    <p className="mb-2 flex items-center gap-1.5 text-[11px] text-slate-600">
                      <FileText className="h-3.5 w-3.5 text-blue-600" />
                      Current bill: <strong className="text-slate-800">{existingBill}</strong>. Choose a new file only if you want to replace it.
                    </p>
                  )}
                  <input
                    id={`${formId}-bill`}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
                    className="block w-full cursor-pointer text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800"
                  />
                  <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                    <Upload className="h-3 w-3" />
                    PDF, JPG or PNG, up to 5 MB.
                    {billFile && (
                      <strong className="ml-1 text-slate-700">Selected: {billFile.name}</strong>
                    )}
                  </p>
                </div>
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Claim by (field staff, optional)" htmlFor={`${formId}-claim`}>
                  <select
                    id={`${formId}-claim`}
                    value={form.claimedBy}
                    onChange={(e) => setField("claimedBy", e.target.value)}
                    className={`${inputClass(false)} cursor-pointer`}
                  >
                    <option value="">No field claim</option>
                    {staffList.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Notes" htmlFor={`${formId}-notes`}>
                  <input
                    id={`${formId}-notes`}
                    value={form.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                    placeholder="Anything the approver should know"
                    className={inputClass(false)}
                  />
                </Field>
              </div>

              {Object.keys(errors).length > 0 && (
                <p className="flex items-center gap-1 text-xs font-semibold text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Please fix the highlighted fields.
                </p>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setFormMode(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitForm}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
              >
                <Check className="h-4 w-4" />
                {formMode.kind === "new"
                  ? "Submit for Approval"
                  : formMode.kind === "edit"
                  ? "Save Changes"
                  : "Resubmit for Approval"}
              </button>
            </div>
          </Modal>
        )}

        {/* MODAL: Expense details */}
        {detail && (
          <Modal
            title={detail.title}
            subtitle={`${detail.code} · ${getProject(detail.projectId).name}`}
            icon={<Receipt className="h-5 w-5" />}
            iconTone="bg-blue-100 text-blue-700"
            onClose={() => setDetail(null)}
            wide
          >
            <div className="mt-4 max-h-[60vh] space-y-5 overflow-y-auto pr-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={detail.status} />
                {detail.reversalOf && (
                  <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700">
                    Reversal of {detail.reversalOf}
                  </span>
                )}
                {detailReversal && (
                  <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700">
                    {detailReversal.status === "Approved"
                      ? `Reversed by ${detailReversal.code}`
                      : `Correction ${detailReversal.code} pending`}
                  </span>
                )}
              </div>

              {detail.status === "Rejected" && detail.rejectionReason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
                  <p className="font-bold">
                    Reason from {detail.reviewedBy}
                    {detail.reviewedOn ? ` (${fmtDate(detail.reviewedOn)})` : ""}
                  </p>
                  <p className="mt-0.5">{detail.rejectionReason}</p>
                </div>
              )}

              {periodNote(getProject(detail.projectId), detail.date) && (
                <p className="flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-[11px] font-semibold text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {periodNote(getProject(detail.projectId), detail.date)}
                </p>
              )}

              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">1. Expense</h4>
                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-400">Amount</dt>
                    <dd className="text-sm font-bold text-slate-900">
                      {detail.amount < 0 ? `- ${npr(-detail.amount)}` : npr(detail.amount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-400">Expense date</dt>
                    <dd className="font-semibold text-slate-900">{fmtDate(detail.date)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-400">Type</dt>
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
                  {detail.claimedBy && (
                    <div className="col-span-2 border-t border-slate-200/60 pt-2">
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Claim by</dt>
                      <dd className="font-semibold text-slate-900">{detail.claimedBy}</dd>
                    </div>
                  )}
                  {detail.notes && (
                    <div className="col-span-2 border-t border-slate-200/60 pt-2">
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Notes</dt>
                      <dd className="text-slate-700">{detail.notes}</dd>
                    </div>
                  )}
                </dl>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">2. Bill</h4>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                      <FileText className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{detail.billFile}</p>
                      <p className="text-[11px] text-slate-400">Ref: {detail.invoiceRef}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    File preview opens here once uploads are connected.
                  </span>
                </div>
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <History className="h-3.5 w-3.5" />
                  3. History
                </h4>
                <ol className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs text-slate-700">
                  {detail.history.map((h, i) => (
                    <li key={`${h.date}-${i}`} className="flex items-start justify-between gap-3">
                      <span>{h.text}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{fmtDate(h.date)}</span>
                    </li>
                  ))}
                  {detail.status === "Pending" && (
                    <li className="text-amber-700">Waiting for the Project Manager&apos;s approval.</li>
                  )}
                </ol>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Close
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {detail.status === "Pending" && detail.recordedBy === CURRENT_USER && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setWithdrawTarget(detail);
                        setDetail(null);
                      }}
                      className={ghostBtn}
                    >
                      <Undo2 className="h-3 w-3" />
                      Withdraw
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(detail)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </>
                )}
                {detail.status === "Rejected" && !detail.resubmittedAs && (
                  <button
                    type="button"
                    onClick={() => openFix(detail)}
                    className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
                  >
                    Fix & Resubmit
                  </button>
                )}
                {detail.status === "Approved" && !detail.reversalOf && !detailReversal && (
                  <button type="button" onClick={() => openReversal(detail)} className={ghostBtn}>
                    <RotateCcw className="h-3 w-3" />
                    Request correction
                  </button>
                )}
              </div>
            </div>
          </Modal>
        )}

        {/* MODAL: Withdraw confirmation */}
        {withdrawTarget && (
          <Modal
            title="Withdraw Expense"
            subtitle={`${withdrawTarget.code} · ${npr(withdrawTarget.amount)}`}
            icon={<Undo2 className="h-5 w-5" />}
            iconTone="bg-amber-100 text-amber-700"
            onClose={() => setWithdrawTarget(null)}
          >
            <div className="mt-4 space-y-3 text-xs text-slate-700">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <p className="font-bold text-slate-900">{withdrawTarget.title}</p>
                <p className="text-[11px] text-slate-400">
                  {withdrawTarget.payee} · Ref {withdrawTarget.invoiceRef}
                </p>
              </div>
              <p>
                The Project Manager will no longer see this expense. It will not count in spending. The withdrawal is saved in the Audit Log, and the record is kept, not deleted. You can record a new expense later if needed.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setWithdrawTarget(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Keep expense
              </button>
              <button
                type="button"
                onClick={confirmWithdraw}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-700"
              >
                <Undo2 className="h-4 w-4" />
                Withdraw
              </button>
            </div>
          </Modal>
        )}

        {/* MODAL: Request a correction (reversal) */}
        {reversalTarget && (
          <Modal
            title="Request Correction"
            subtitle={`Reverse ${reversalTarget.code}, ${npr(reversalTarget.amount)}`}
            icon={<RotateCcw className="h-5 w-5" />}
            iconTone="bg-violet-100 text-violet-700"
            onClose={() => setReversalTarget(null)}
          >
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                <p className="font-bold text-slate-900">{reversalTarget.title}</p>
                <p className="text-[11px] text-slate-400">
                  {getProject(reversalTarget.projectId).name} · approved by {reversalTarget.reviewedBy}
                </p>
              </div>

              <div className="rounded-xl border border-violet-200/70 bg-violet-50/70 p-3 text-[11px] text-violet-900">
                Approved expenses cannot be edited. This creates a new entry of <strong>- {npr(reversalTarget.amount)}</strong> that cancels it. The Project Manager must approve it. Until then, {reversalTarget.code} stays as it is. After approval, record the corrected expense as a new entry.
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor={`${formId}-reversal`} className="text-xs font-bold text-slate-800">
                    Reason <span className="text-rose-600">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400">Mandatory</span>
                </div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {reversalPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setReversalReason(preset);
                        setReversalError("");
                      }}
                      className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-left text-[11px] text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  id={`${formId}-reversal`}
                  rows={3}
                  value={reversalReason}
                  onChange={(e) => {
                    setReversalReason(e.target.value);
                    if (e.target.value.trim()) setReversalError("");
                  }}
                  placeholder="Why does this expense need to be reversed?"
                  className={inputClass(!!reversalError)}
                />
                {reversalError && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-rose-600">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {reversalError}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setReversalTarget(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmReversal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-violet-700"
              >
                <RotateCcw className="h-4 w-4" />
                Send for Approval
              </button>
            </div>
          </Modal>
        )}
      </main>
    </>
  );
}