"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import StatCard from "@/components/StatCard";
import FinanceTopBar from "@/components/Finance/FinanceTopBar";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import { npr } from "@/lib/format";
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Maximize2,
  Paperclip,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
  Undo2,
  Upload,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import {
  getFinanceExpensesData,
  createFinanceExpense,
  updateFinanceExpense,
  withdrawFinanceExpense,
  requestExpenseCorrection,
  markReimbursementPaid,
} from "@/app/actions/finance/expenses";
import type {
  FinanceExpense,
  FinanceExpenseLink,
  FinanceExpenseStatus,
  FinanceLinkKind,
  FinanceProjectOption,
} from "@/app/actions/finance/expenses";

type PaymentType = "direct" | "reimbursement";

type FormState = {
  projectId: string;
  linkKind: FinanceLinkKind;
  activityId: string;
  sharedCategory: string;
  category: string;
  title: string;
  description: string;
  payee: string;
  invoiceRef: string;
  amount: string;
  date: string;
  paymentType: PaymentType;
  claimedById: string;
  notes: string;
  ackDuplicate: boolean;
};

type FormErrors = Partial<Record<keyof FormState | "billFile" | "submit", string>>;

type BillPreviewData = {
  title: string;
  subtitle: string;
  url: string;
  fileName: string;
  isPdf: boolean;
};

type FormMode =
  | { kind: "new" }
  | { kind: "edit"; expense: FinanceExpense }
  | { kind: "fix"; expense: FinanceExpense };

const PAGE_SIZE = 10;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];
const ALLOWED_FILE_EXTENSIONS = ["pdf", "jpg", "jpeg", "png", "webp"];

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

const reversalPresets = [
  "The amount was entered wrongly.",
  "The expense was recorded under the wrong project or activity.",
  "The bill was cancelled or refunded by the vendor.",
  "The same expense was recorded twice.",
];

const emptyForm: FormState = {
  projectId: "",
  linkKind: "activity",
  activityId: "",
  sharedCategory: "",
  category: "",
  title: "",
  description: "",
  payee: "",
  invoiceRef: "",
  amount: "",
  date: "",
  paymentType: "direct",
  claimedById: "",
  notes: "",
  ackDuplicate: false,
};

const statusStyle: Record<FinanceExpenseStatus, string> = {
  Pending: "border-amber-200/80 bg-amber-50 text-amber-700",
  Approved: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  Rejected: "border-rose-200/80 bg-rose-50 text-rose-700",
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-500",
};

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
const pct1 = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const todayIso = () => new Date().toISOString().slice(0, 10);

const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const linkText = (l: FinanceExpenseLink) =>
  l.kind === "activity" ? `${l.code} · ${l.name}` : `Shared: ${l.category}`;

const isPdf = (url: string | null, file: string) =>
  /\.pdf($|\?)/i.test(url ?? "") || file.toLowerCase().endsWith(".pdf");

function isSupportedBillFile(file: File): boolean {
  const mime = file.type.toLowerCase().trim();
  if (mime && ALLOWED_FILE_TYPES.includes(mime)) return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ALLOWED_FILE_EXTENSIONS.includes(ext);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function periodNote(p: FinanceProjectOption | undefined, date: string): string | null {
  if (!p || !date) return null;
  if (date < p.startDate) return `Dated before the project start (${fmtDate(p.startDate)}).`;
  if (date > p.endDate) return `Dated after the project end (${fmtDate(p.endDate)}).`;
  return null;
}

function toForm(e: FinanceExpense): FormState {
  return {
    projectId: e.projectId,
    linkKind: e.link.kind,
    activityId: e.link.kind === "activity" ? e.link.id : "",
    sharedCategory: e.link.kind === "shared" ? e.link.category : "",
    category: e.category,
    title: e.title,
    description: e.description,
    payee: e.payee === "Not recorded" ? "" : e.payee,
    invoiceRef: e.invoiceRef === "Not recorded" ? "" : e.invoiceRef,
    amount: String(e.amount),
    date: e.date,
    paymentType: e.claimedById ? "reimbursement" : "direct",
    claimedById: e.claimedById ?? "",
    notes: e.notes,
    ackDuplicate: false,
  };
}

// ---------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------
function StatusPill({ status }: { status: FinanceExpenseStatus }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusStyle[status]}`}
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
          wide ? "max-w-3xl" : "max-w-lg"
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

  const [currentUser, setCurrentUser] = useState<{
    id: string;
    name: string;
    roleLabel: string;
  } | null>(null);
  const [projects, setProjects] = useState<FinanceProjectOption[]>([]);
  const [staffList, setStaffList] = useState<{ id: string; name: string }[]>([]);
  const [expenses, setExpenses] = useState<FinanceExpense[]>([]);
  const [confirmedTotal, setConfirmedTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSaving, startSaving] = useTransition();

  const [page, setPage] = useState(1);

  // Search and filters
  const [searchQuery, setSearchQuery] = useState("");
  const [tab, setTab] = useState<"All" | FinanceExpenseStatus>("All");
  const [projectFilter, setProjectFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [correctionsOnly, setCorrectionsOnly] = useState(false);

  // Form (record, edit, fix and resubmit)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [formMode, setFormMode] = useState<FormMode | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [billFile, setBillFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [isDraggingBill, setIsDraggingBill] = useState(false);
  const [existingBill, setExistingBill] = useState("");
  const [existingBillUrl, setExistingBillUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});

  // Other dialogs
  const [detail, setDetail] = useState<FinanceExpense | null>(null);
  const [previewBill, setPreviewBill] = useState<BillPreviewData | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<FinanceExpense | null>(null);
  const [reversalTarget, setReversalTarget] = useState<FinanceExpense | null>(null);
  const [reversalReason, setReversalReason] = useState("");
  const [reversalError, setReversalError] = useState("");

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const [toast, setToast] = useState<{
    type: "success" | "warn";
    title: string;
    message: string;
  } | null>(null);

  async function loadData() {
    const res = await getFinanceExpensesData();
    if (!res.ok) {
      setLoadError(res.error);
      setLoading(false);
      return;
    }
    setCurrentUser(res.data.currentUser);
    setProjects(res.data.projects);
    setStaffList(res.data.staffList);
    setExpenses(res.data.expenses);
    setConfirmedTotal(res.data.fundingOverview.totalConfirmedFunding);
    setLoadError("");
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const statusParam = params?.get("status");
    const actionParam = params?.get("action");
    const filterParam = params?.get("filter");

    getFinanceExpensesData().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setLoadError(res.error);
        setLoading(false);
        return;
      }
      setCurrentUser(res.data.currentUser);
      setProjects(res.data.projects);
      setStaffList(res.data.staffList);
      setExpenses(res.data.expenses);
      setConfirmedTotal(res.data.fundingOverview.totalConfirmedFunding);
      if (
        statusParam === "Pending" ||
        statusParam === "Approved" ||
        statusParam === "Rejected" ||
        statusParam === "Withdrawn"
      ) {
        setTab(statusParam);
      }
      if (filterParam === "corrections") {
        setCorrectionsOnly(true);
      }
      if (actionParam === "new") {
        setForm({ ...emptyForm, date: todayIso() });
        setErrors({});
        setFormMode({ kind: "new" });
      }
      setLoadError("");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const getProject = (id: string) => projects.find((p) => p.id === id);

  const approvedTotal = expenses
    .filter((e) => e.status === "Approved")
    .reduce((s, e) => s + e.amount, 0);
  const remaining = confirmedTotal - approvedTotal;

  const pendingList = expenses.filter((e) => e.status === "Pending");
  const pendingAmount = pendingList
    .filter((e) => e.amount > 0)
    .reduce((s, e) => s + e.amount, 0);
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

  const activeReversal = (code: string) =>
    expenses.find(
      (e) => e.reversalOf === code && (e.status === "Pending" || e.status === "Approved")
    );

  // Filter, sort, paginate
  const q = searchQuery.trim().toLowerCase();
  const filtered = expenses
    .filter((e) => {
      const project = getProject(e.projectId);
      const isCorrection =
        Boolean(e.reversalOf) ||
        Boolean(e.resubmittedFrom) ||
        Boolean(activeReversal(e.code));
      return (
        (tab === "All" || e.status === tab) &&
        (!correctionsOnly || isCorrection) &&
        (projectFilter === "All" || e.projectId === projectFilter) &&
        (categoryFilter === "All" || e.category === categoryFilter) &&
        (!q ||
          e.code.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.payee.toLowerCase().includes(q) ||
          e.invoiceRef.toLowerCase().includes(q) ||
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
    tab !== "All" ||
    correctionsOnly ||
    projectFilter !== "All" ||
    categoryFilter !== "All" ||
    sortBy !== "newest";

  function clearAllFilters() {
    setSearchQuery("");
    setTab("All");
    setCorrectionsOnly(false);
    setProjectFilter("All");
    setCategoryFilter("All");
    setSortBy("newest");
    setPage(1);
  }

  const activeProjects = projects.filter(
    (p) =>
      p.status === "PLANNED" ||
      p.status === "ONGOING" ||
      (formMode?.kind === "edit" && p.id === formMode.expense.projectId)
  );

  function clearBillInputs() {
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  }

  // Form openers
  function openNew() {
    setForm({ ...emptyForm, date: todayIso() });
    setBillFile(null);
    setLocalPreviewUrl(null);
    setIsDraggingBill(false);
    setExistingBill("");
    setExistingBillUrl(null);
    clearBillInputs();
    setErrors({});
    setFormMode({ kind: "new" });
  }

  function openEdit(expense: FinanceExpense) {
    setDetail(null);
    setForm(toForm(expense));
    setBillFile(null);
    setLocalPreviewUrl(null);
    setIsDraggingBill(false);
    setExistingBill(expense.billUrl ? expense.billFile : "");
    setExistingBillUrl(expense.billUrl);
    clearBillInputs();
    setErrors({});
    setFormMode({ kind: "edit", expense });
  }

  function openFix(expense: FinanceExpense) {
    setDetail(null);
    setForm(toForm(expense));
    setBillFile(null);
    setLocalPreviewUrl(null);
    setIsDraggingBill(false);
    setExistingBill(expense.billUrl ? expense.billFile : "");
    setExistingBillUrl(expense.billUrl);
    clearBillInputs();
    setErrors({});
    setFormMode({ kind: "fix", expense });
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined, submit: undefined }));
  }

  function chooseProject(projectId: string) {
    setForm((prev) => ({ ...prev, projectId, activityId: "" }));
    setErrors((prev) => ({
      ...prev,
      projectId: undefined,
      activityId: undefined,
      submit: undefined,
    }));
  }

  function chooseLinkKind(linkKind: FinanceLinkKind) {
    setForm((prev) => ({
      ...prev,
      linkKind,
      activityId: linkKind === "shared" ? "" : prev.activityId,
      sharedCategory: linkKind === "activity" ? "" : prev.sharedCategory,
    }));
    setErrors((prev) => ({
      ...prev,
      linkKind: undefined,
      activityId: undefined,
      sharedCategory: undefined,
      submit: undefined,
    }));
  }

  function choosePaymentType(paymentType: PaymentType) {
    setForm((prev) => ({
      ...prev,
      paymentType,
      claimedById: paymentType === "direct" ? "" : prev.claimedById,
    }));
    setErrors((prev) => ({
      ...prev,
      paymentType: undefined,
      claimedById: undefined,
      submit: undefined,
    }));
  }

  function chooseFile(file: File | null) {
    if (!file) return;
    if (!isSupportedBillFile(file)) {
      clearBillInputs();
      setErrors((prev) => ({
        ...prev,
        billFile: "Unsupported file format. Upload a PDF, JPG, JPEG, PNG, or WebP file.",
        submit: undefined,
      }));
      return;
    }
    if (file.size <= 0) {
      clearBillInputs();
      setErrors((prev) => ({
        ...prev,
        billFile: "The selected file is empty.",
        submit: undefined,
      }));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      clearBillInputs();
      setErrors((prev) => ({
        ...prev,
        billFile: `File is ${formatFileSize(file.size)}. Maximum allowed size is 5 MB.`,
        submit: undefined,
      }));
      return;
    }
    setBillFile(file);
    setLocalPreviewUrl(URL.createObjectURL(file));
    setErrors((prev) => ({ ...prev, billFile: undefined, submit: undefined }));
  }

  function removeBillAttachment() {
    setBillFile(null);
    setLocalPreviewUrl(null);
    setExistingBill("");
    setExistingBillUrl(null);
    clearBillInputs();
    setErrors((prev) => ({ ...prev, billFile: undefined, submit: undefined }));
  }

  const editingId = formMode?.kind === "edit" ? formMode.expense.id : undefined;
  const fixCode = formMode?.kind === "fix" ? formMode.expense.code : undefined;
  const formProject = form.projectId ? getProject(form.projectId) : undefined;
  const formActivity =
    formProject && form.linkKind === "activity" && form.activityId
      ? formProject.activities.find((a) => a.id === form.activityId)
      : undefined;
  const formAmount = Number(form.amount);
  const formPeriodNote = periodNote(formProject, form.date);

  const activeBillUrl = localPreviewUrl ?? existingBillUrl;
  const activeBillName = billFile?.name ?? existingBill;
  const activeBillSize = billFile ? formatFileSize(billFile.size) : null;
  const activeBillIsPdf = billFile
    ? billFile.type === "application/pdf" || billFile.name.toLowerCase().endsWith(".pdf")
    : isPdf(existingBillUrl, existingBill);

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

  const editingProjectPendingAdjustment =
    formMode?.kind === "edit" &&
    formMode.expense.status === "Pending" &&
    formMode.expense.projectId === formProject?.id &&
    formMode.expense.amount > 0
      ? formMode.expense.amount
      : 0;
  const projectedProjectSpending =
    formProject && formAmount > 0
      ? formProject.approvedExpenses +
        Math.max(0, formProject.pendingExpenses - editingProjectPendingAdjustment) +
        formAmount
      : 0;
  const overConfirmedFunding =
    !!formProject &&
    formAmount > 0 &&
    projectedProjectSpending > formProject.confirmedFunding;

  const editingActivityPendingAdjustment =
    formMode?.kind === "edit" &&
    formMode.expense.status === "Pending" &&
    formMode.expense.activityId === formActivity?.id &&
    formMode.expense.amount > 0
      ? formMode.expense.amount
      : 0;
  const projectedActivitySpending =
    formActivity && formAmount > 0
      ? formActivity.approvedExpenses +
        Math.max(0, formActivity.pendingExpenses - editingActivityPendingAdjustment) +
        formAmount
      : 0;
  const overActivityBudget =
    !!formActivity &&
    formAmount > 0 &&
    formActivity.allocatedBudget > 0 &&
    projectedActivitySpending > formActivity.allocatedBudget;

  function validate(): FormErrors {
    const e: FormErrors = {};
    if (!form.projectId) e.projectId = "Please choose an authorized active project.";
    if (form.linkKind === "activity" && !form.activityId) {
      e.activityId = "Choose the activity this expense belongs to.";
    }
    if (form.linkKind === "shared" && !form.sharedCategory) {
      e.sharedCategory = "Choose a shared cost category.";
    }
    if (!form.category) e.category = "Please choose an expense category.";
    if (!form.title.trim()) e.title = "Expense title is required.";
    if (!form.description.trim()) e.description = "Expense description is required.";
    if (!form.payee.trim()) e.payee = "Vendor or paid-to name is required.";
    if (!form.invoiceRef.trim()) e.invoiceRef = "Invoice or bill reference is required.";
    if (!form.amount || !Number.isFinite(formAmount) || formAmount <= 0) {
      e.amount = "Enter an amount greater than zero in NPR.";
    }
    if (!form.date) {
      e.date = "Expense date is required.";
    } else if (form.date > todayIso()) {
      e.date = "Expense date cannot be in the future.";
    }
    if (!billFile && (!existingBill || !existingBillUrl)) {
      e.billFile = "Supporting bill, receipt, or invoice file is required.";
    } else if (billFile && !isSupportedBillFile(billFile)) {
      e.billFile = "Use a PDF, JPG, JPEG, PNG, or WebP file.";
    } else if (billFile && billFile.size > MAX_FILE_BYTES) {
      e.billFile = "The bill file is larger than 5 MB.";
    }
    if (form.paymentType === "reimbursement" && !form.claimedById) {
      e.claimedById = "Select the staff member claiming reimbursement.";
    }
    if (duplicate) {
      e.invoiceRef = `Duplicate bill: "${duplicate.payee}" already has invoice "${duplicate.invoiceRef}" (${duplicate.code}).`;
    }
    return e;
  }

  function submitForm() {
    if (!formMode) return;
    const found = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    const fd = new FormData();
    fd.set("projectId", form.projectId);
    fd.set("linkKind", form.linkKind);
    if (form.linkKind === "activity") {
      fd.set("activityId", form.activityId);
    } else {
      fd.set("sharedCategory", form.sharedCategory);
    }
    fd.set("category", form.category);
    fd.set("title", form.title.trim());
    fd.set("description", form.description.trim());
    fd.set("payee", form.payee.trim());
    fd.set("invoiceRef", form.invoiceRef.trim());
    fd.set("amount", String(formAmount));
    fd.set("date", form.date);
    fd.set("paymentType", form.paymentType);
    if (form.paymentType === "reimbursement" && form.claimedById) {
      fd.set("claimedById", form.claimedById);
    }
    fd.set("notes", form.notes.trim());
    if (billFile) fd.set("billFile", billFile);
    if (existingBillUrl) fd.set("existingBillUrl", existingBillUrl);

    if (formMode.kind === "edit") {
      fd.set("expenseId", formMode.expense.id);
      startSaving(async () => {
        const res = await updateFinanceExpense(fd);
        if (!res.ok) {
          setErrors({ submit: res.error });
          return;
        }
        await loadData();
        setFormMode(null);
        setToast({
          type: "success",
          title: `${res.data.code} updated`,
          message: "Changes were saved to the database and Audit Log. Still awaiting PM approval.",
        });
      });
      return;
    }

    if (formMode.kind === "fix") {
      fd.set("resubmittedFromCode", formMode.expense.code);
    }

    const isFix = formMode.kind === "fix";
    const fromCode = formMode.kind === "fix" ? formMode.expense.code : undefined;

    startSaving(async () => {
      const res = await createFinanceExpense(fd);
      if (!res.ok) {
        setErrors({ submit: res.error });
        return;
      }
      await loadData();
      clearAllFilters();
      setFormMode(null);
      setToast({
        type: "success",
        title: isFix
          ? `${res.data.code} resubmitted`
          : `${res.data.code} submitted for approval`,
        message: isFix
          ? `${npr(formAmount)} replaces ${fromCode} and is Pending Manager review.`
          : `${npr(formAmount)} is Pending. It will count in spending only after PM approval.`,
      });
    });
  }

  function confirmWithdraw() {
    if (!withdrawTarget) return;
    const target = withdrawTarget;
    startSaving(async () => {
      const res = await withdrawFinanceExpense(target.id);
      if (!res.ok) {
        setToast({ type: "warn", title: "Could not withdraw", message: res.error });
        return;
      }
      await loadData();
      setDetail(null);
      setWithdrawTarget(null);
      setToast({
        type: "warn",
        title: `${res.data.code} withdrawn`,
        message: "Taken back before PM review. Excluded from spending and logged in Audit Log.",
      });
    });
  }

  function openReversal(expense: FinanceExpense) {
    setDetail(null);
    setReversalTarget(expense);
    setReversalReason("");
    setReversalError("");
  }

  function confirmReversal() {
    if (!reversalTarget) return;
    const reason = reversalReason.trim();
    if (!reason) {
      setReversalError("A reason is required for the Project Manager to review.");
      return;
    }
    const target = reversalTarget;
    startSaving(async () => {
      const res = await requestExpenseCorrection(target.id, reason);
      if (!res.ok) {
        setReversalError(res.error);
        return;
      }
      await loadData();
      clearAllFilters();
      setReversalTarget(null);
      setToast({
        type: "success",
        title: `Correction ${res.data.code} requested`,
        message: `Reversal of ${npr(target.amount)} for ${res.data.originalCode} was sent to the PM for approval.`,
      });
    });
  }

  function openBillPreview(e: FinanceExpense) {
    if (!e.billUrl) {
      setToast({
        type: "warn",
        title: "No bill attached",
        message: `${e.code} does not have an uploaded bill file.`,
      });
      return;
    }
    setPreviewBill({
      title: e.title,
      subtitle: `${e.code} · ${e.billFile} · Ref: ${e.invoiceRef}`,
      url: e.billUrl,
      fileName: e.billFile,
      isPdf: isPdf(e.billUrl, e.billFile),
    });
  }

  function openFormBillPreview() {
    if (!activeBillUrl || !activeBillName) return;
    setPreviewBill({
      title: form.title.trim() || activeBillName,
      subtitle: activeBillSize
        ? `${activeBillName} · ${activeBillSize}`
        : `${activeBillName} · Supporting Bill`,
      url: activeBillUrl,
      fileName: activeBillName,
      isPdf: activeBillIsPdf,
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

  function handleMarkReimbursementPaid(expense: FinanceExpense) {
    startSaving(async () => {
      const res = await markReimbursementPaid(expense.id);
      if (!res.ok) {
        setToast({
          type: "warn",
          title: "Could not mark paid",
          message: res.error,
        });
        return;
      }
      await loadData();
      setDetail((prev) =>
        prev?.id === expense.id
          ? { ...prev, isReimbursementPaid: true, reimbursementPaidAt: todayIso() }
          : prev
      );
      setToast({
        type: "success",
        title: `${res.data.code} reimbursement marked paid`,
        message: `${expense.claimedBy ?? "Staff"} reimbursement (${npr(expense.amount)}) recorded as paid.`,
      });
    });
  }

  function rowActions(e: FinanceExpense) {
    const reversal = e.status === "Approved" ? activeReversal(e.code) : undefined;
    const isMine = e.recordedById === currentUser?.id;
    const canMarkPaid =
      e.status === "Approved" && Boolean(e.claimedById) && e.amount > 0 && !e.isReimbursementPaid;
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={() => setDetail(e)} className={ghostBtn}>
          <Eye className="h-3 w-3" />
          {e.status === "Approved" ? "View details" : "View"}
        </button>

        {canMarkPaid && (
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleMarkReimbursementPaid(e)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3 w-3" />
            Mark Paid
          </button>
        )}

        {e.status === "Pending" && isMine && (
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

  function statusNotes(e: FinanceExpense) {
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

  if (loading) {
    return (
      <>
        <FinanceTopBar
          title="Expenses"
          subtitle="Record activity-wise expenses with bills, track approvals, and resubmit rejected entries."
          showSearch={false}
        />
        <PortalPageSkeleton />
      </>
    );
  }
  if (loadError) {
    return <main className="p-8 text-sm font-semibold text-rose-600">{loadError}</main>;
  }

  const detailReversal = detail?.status === "Approved" ? activeReversal(detail.code) : undefined;
  return (
    <>
      {/* Top bar */}
      <FinanceTopBar
        title="Expenses"
        subtitle="Record activity-wise expenses with bills, track approvals, and resubmit rejected entries."
        searchPlaceholder="Search expenses, projects, or pages..."
        rightAction={
          <button
            type="button"
            onClick={openNew}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Record New Expense
          </button>
        }
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Toast */}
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

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Waiting for approval"
            value={String(pendingList.length)}
            note={`${npr(pendingAmount)} with Project Manager${
              pendingReversals > 0 ? ` · ${pendingReversals} correction` : ""
            }`}
            icon={<Clock className="h-5 w-5" />}
            tone="amber"
            highlight={pendingList.length > 0}
          />
          <StatCard
            label="Rejected, need your fix"
            value={String(needFix.length)}
            note={`${npr(needFixAmount)} to correct and resubmit`}
            icon={<AlertCircle className="h-5 w-5" />}
            tone="rose"
            danger={needFix.length > 0}
          />
          <StatCard
            label="Approved expenses"
            value={npr(approvedTotal)}
            note={`${pct1(approvedTotal, confirmedTotal)}% of confirmed funding`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Remaining confirmed funding"
            value={npr(remaining)}
            note={`Confirmed ${npr(confirmedTotal)} minus approved expenses`}
            icon={<Wallet className="h-5 w-5" />}
            tone={remaining < 0 ? "rose" : "teal"}
            danger={remaining < 0}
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
              placeholder="Search by expense code, bill ref, vendor, project, activity..."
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
                ...projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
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
            <p className="text-base font-bold text-slate-900">
              {expenses.length === 0 ? "No expenses recorded yet" : "No matching expenses"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              {expenses.length === 0
                ? "Click Record New Expense above to submit an activity expense with a bill for PM review."
                : "No expenses match your search and filters. Try adjusting or resetting them."}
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
                          {e.description && (
                            <p className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">{e.description}</p>
                          )}
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Ref: {e.invoiceRef} · {e.payee} · {fmtDate(e.date)}
                          </p>
                          {e.claimedBy && (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                              <span>Claim by {e.claimedBy}</span>
                              {e.amount > 0 && e.status !== "Rejected" && e.status !== "Withdrawn" && (
                                <span
                                  className={`inline-flex items-center rounded-full border px-1.5 py-0.2 text-[10px] font-bold ${
                                    e.isReimbursementPaid
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border-amber-200 bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {e.isReimbursementPaid
                                    ? `Paid${e.reimbursementPaidAt ? ` · ${fmtDate(e.reimbursementPaidAt)}` : ""}`
                                    : "Unpaid"}
                                </span>
                              )}
                            </div>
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
                          {project?.name ?? "Unknown project"}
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
                          {e.billUrl ? (
                            <button
                              type="button"
                              onClick={() => openBillPreview(e)}
                              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                            >
                              <Paperclip className="h-3 w-3" />
                              View bill
                            </button>
                          ) : (
                            <span className="text-[11px] text-rose-600 font-semibold">Missing</span>
                          )}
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
            Only PM-approved expenses reduce allocated project and activity budgets. Pending, rejected, and withdrawn entries are excluded from spending. Dates are recorded in AD.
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
                ? "Submit an activity or project expense with its bill for PM approval"
                : formMode.kind === "edit"
                ? "Pending entries can be edited before the PM reviews them"
                : "Creates a new submission replacing the rejected voucher"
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
            <div className="mt-4 max-h-[68vh] space-y-5 overflow-y-auto pr-1">
              {formMode.kind === "fix" && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <p className="font-bold">
                    Reason from {formMode.expense.reviewedBy}
                    {formMode.expense.reviewedOn ? ` (${fmtDate(formMode.expense.reviewedOn)})` : ""}
                  </p>
                  <p className="mt-0.5">{formMode.expense.rejectionReason}</p>
                </div>
              )}

              {/* Section 1: Project & Activity */}
              <section className="space-y-3.5 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4">
                <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    1. Project &amp; Activity
                  </h4>
                  <span className="text-[11px] text-slate-400">Authorized active projects</span>
                </div>

                <Field label="Project" required error={errors.projectId} htmlFor={`${formId}-project`}>
                  <select
                    id={`${formId}-project`}
                    value={form.projectId}
                    onChange={(e) => chooseProject(e.target.value)}
                    className={`${inputClass(!!errors.projectId)} cursor-pointer bg-white`}
                  >
                    <option value="">Choose an authorized project</option>
                    {activeProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                </Field>

                {formProject && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Project Budget Status
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {formProject.code}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-[11px] sm:grid-cols-3">
                      <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                        <span className="block text-[10px] font-semibold text-slate-500">
                          Planned Budget
                        </span>
                        <span className="font-bold text-slate-900">
                          {npr(formProject.plannedBudget)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                        <span className="block text-[10px] font-semibold text-slate-500">
                          Allocated Budget
                        </span>
                        <span className="font-bold text-slate-900">
                          {npr(formProject.allocatedBudget)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                        <span className="block text-[10px] font-semibold text-slate-500">
                          Confirmed Funding
                        </span>
                        <span className="font-bold text-slate-900">
                          {npr(formProject.confirmedFunding)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                        <span className="block text-[10px] font-semibold text-slate-500">
                          Approved Spent
                        </span>
                        <span className="font-bold text-slate-900">
                          {npr(formProject.approvedExpenses)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                        <span className="block text-[10px] font-semibold text-slate-500">
                          Pending Expenses
                        </span>
                        <span className="font-bold text-amber-700">
                          {npr(formProject.pendingExpenses)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                        <span className="block text-[10px] font-semibold text-slate-500">
                          Remaining Confirmed Funding
                        </span>
                        <span
                          className={`font-bold ${
                            formProject.remainingConfirmedFunding < 0
                              ? "text-rose-600"
                              : "text-emerald-700"
                          }`}
                        >
                          {npr(formProject.remainingConfirmedFunding)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-1.5 text-xs font-bold text-slate-800">
                    Linked to <span className="text-rose-600">*</span>
                  </p>
                  <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(
                      [
                        {
                          key: "activity" as const,
                          title: "Activity Expense",
                          desc: "Charge directly to one project activity",
                        },
                        {
                          key: "shared" as const,
                          title: "Shared Project Cost",
                          desc: "Shared operational cost across the project",
                        },
                      ] as const
                    ).map((opt) => {
                      const selected = form.linkKind === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => chooseLinkKind(opt.key)}
                          aria-pressed={selected}
                          className={`cursor-pointer rounded-xl border p-2.5 text-left transition-all ${
                            selected
                              ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-600"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <span className="block text-xs font-bold text-slate-900">
                            {opt.title}
                          </span>
                          <span className="block text-[11px] text-slate-500">{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>

                  {form.linkKind === "activity" ? (
                    <div className="space-y-3">
                      <Field
                        label="Activity"
                        required
                        error={errors.activityId}
                        htmlFor={`${formId}-activity`}
                      >
                        <select
                          id={`${formId}-activity`}
                          value={form.activityId}
                          onChange={(e) => setField("activityId", e.target.value)}
                          disabled={!formProject}
                          className={`${inputClass(!!errors.activityId)} cursor-pointer bg-white disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          <option value="">
                            {formProject
                              ? formProject.activities.length > 0
                                ? "Choose an activity"
                                : "No activities created for this project yet"
                              : "Choose a project first"}
                          </option>
                          {formProject?.activities.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.code} · {a.title}
                            </option>
                          ))}
                        </select>
                      </Field>

                      {formActivity && (
                        <div className="rounded-xl border border-slate-200 bg-white p-3">
                          <span className="mb-2 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                            Activity Budget Status · {formActivity.code}
                          </span>
                          <div className="grid grid-cols-2 gap-2.5 text-[11px] sm:grid-cols-4">
                            <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                Allocated
                              </span>
                              <span className="font-bold text-slate-900">
                                {npr(formActivity.allocatedBudget)}
                              </span>
                            </div>
                            <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                Approved Spent
                              </span>
                              <span className="font-bold text-slate-900">
                                {npr(formActivity.approvedExpenses)}
                              </span>
                            </div>
                            <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                Pending
                              </span>
                              <span className="font-bold text-amber-700">
                                {npr(formActivity.pendingExpenses)}
                              </span>
                            </div>
                            <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                Remaining
                              </span>
                              <span
                                className={`font-bold ${
                                  formActivity.remainingBudget < 0
                                    ? "text-rose-600"
                                    : "text-emerald-700"
                                }`}
                              >
                                {npr(formActivity.remainingBudget)}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <Field
                      label="Shared cost category"
                      required
                      error={errors.sharedCategory}
                      htmlFor={`${formId}-shared`}
                    >
                      <select
                        id={`${formId}-shared`}
                        value={form.sharedCategory}
                        onChange={(e) => setField("sharedCategory", e.target.value)}
                        className={`${inputClass(!!errors.sharedCategory)} cursor-pointer bg-white`}
                      >
                        <option value="">Choose a shared cost category</option>
                        {sharedCategories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                </div>
              </section>

              {/* Section 2: Expense Details */}
              <section className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="border-b border-slate-100 pb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    2. Expense Details
                  </h4>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Expense category" required error={errors.category} htmlFor={`${formId}-category`}>
                    <select
                      id={`${formId}-category`}
                      value={form.category}
                      onChange={(e) => setField("category", e.target.value)}
                      className={`${inputClass(!!errors.category)} cursor-pointer`}
                    >
                      <option value="">Choose expense category</option>
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Expense title" required error={errors.title} htmlFor={`${formId}-title`}>
                    <input
                      id={`${formId}-title`}
                      value={form.title}
                      onChange={(e) => setField("title", e.target.value)}
                      placeholder="e.g. Purchase of training computers"
                      className={inputClass(!!errors.title)}
                    />
                  </Field>
                </div>

                <Field label="Description" required error={errors.description} htmlFor={`${formId}-description`}>
                  <textarea
                    id={`${formId}-description`}
                    rows={2}
                    value={form.description}
                    onChange={(e) => setField("description", e.target.value)}
                    placeholder="Explain what was purchased or what service was paid for..."
                    className={inputClass(!!errors.description)}
                  />
                </Field>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Vendor / Paid-to" required error={errors.payee} htmlFor={`${formId}-payee`}>
                    <input
                      id={`${formId}-payee`}
                      value={form.payee}
                      onChange={(e) => setField("payee", e.target.value)}
                      placeholder="Vendor or recipient name"
                      className={inputClass(!!errors.payee)}
                    />
                  </Field>

                  <Field label="Invoice or bill reference" required error={errors.invoiceRef} htmlFor={`${formId}-ref`}>
                    <input
                      id={`${formId}-ref`}
                      value={form.invoiceRef}
                      onChange={(e) => setField("invoiceRef", e.target.value)}
                      placeholder="Invoice or receipt number"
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
                      step="any"
                      value={form.amount}
                      onChange={(e) => setField("amount", e.target.value)}
                      placeholder="0.00"
                      className={inputClass(!!errors.amount)}
                    />
                  </Field>

                  <Field label="Expense date" required error={errors.date} htmlFor={`${formId}-date`}>
                    <input
                      id={`${formId}-date`}
                      type="date"
                      max={todayIso()}
                      value={form.date}
                      onChange={(e) => setField("date", e.target.value)}
                      className={inputClass(!!errors.date)}
                    />
                  </Field>
                </div>

                {formPeriodNote && (
                  <p className="flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-[11px] font-semibold text-amber-800">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {formPeriodNote} You can still submit, and the Project Manager will see this note.
                  </p>
                )}

                {(overActivityBudget || overConfirmedFunding) && formProject && (
                  <div className="space-y-1.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] font-semibold text-rose-800">
                    {overActivityBudget && formActivity && (
                      <p className="flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          Activity budget warning: Approved + pending spending on {formActivity.code} would reach{" "}
                          {npr(projectedActivitySpending)}, exceeding its allocated budget of{" "}
                          {npr(formActivity.allocatedBudget)}.
                        </span>
                      </p>
                    )}
                    {overConfirmedFunding && (
                      <p className="flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          Confirmed funding warning: Approved + pending spending on {formProject.name} would reach{" "}
                          {npr(projectedProjectSpending)}, exceeding confirmed funding of{" "}
                          {npr(formProject.confirmedFunding)}. The Project Manager must explicitly review this overrun before approving.
                        </span>
                      </p>
                    )}
                  </div>
                )}

                {duplicate && (
                  <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
                    <p className="flex items-start gap-1.5 font-bold">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Duplicate vendor &amp; bill number ({duplicate.code})
                    </p>
                    <p className="mt-0.5 text-[11px]">
                      {duplicate.payee} already has invoice {duplicate.invoiceRef} ({npr(duplicate.amount)}, {duplicate.status}). Enter a distinct bill/invoice reference to continue.
                    </p>
                  </div>
                )}
              </section>

              {/* Section 3: Supporting Documents */}
              <section className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="border-b border-slate-100 pb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    3. Supporting Documents
                  </h4>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Upload a clear photo or scanned copy of the original bill, receipt or invoice. The vendor name, date and amount must be readable.
                  </p>
                </div>

                <Field label="Supporting Bill / Receipt" required error={errors.billFile} htmlFor={`${formId}-bill`}>
                  <input
                    ref={fileInputRef}
                    id={`${formId}-bill`}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingBill(true);
                    }}
                    onDragLeave={() => setIsDraggingBill(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingBill(false);
                      const dropped = e.dataTransfer.files?.[0] ?? null;
                      chooseFile(dropped);
                    }}
                    className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
                      errors.billFile
                        ? "border-rose-400 bg-rose-50/30"
                        : isDraggingBill
                        ? "border-blue-500 bg-blue-50/50"
                        : "border-slate-300 bg-slate-50/60"
                    }`}
                  >
                    {activeBillUrl ? (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                          {activeBillIsPdf ? (
                            <button
                              type="button"
                              onClick={openFormBillPreview}
                              className="flex h-16 w-16 shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                              title="Preview PDF"
                            >
                              <FileText className="h-6 w-6" />
                              <span className="mt-0.5 text-[9px] font-extrabold">PDF</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={openFormBillPreview}
                              className="group relative h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-white"
                              title="Click to enlarge preview"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={activeBillUrl}
                                alt={activeBillName || "Bill preview"}
                                className="h-full w-full object-cover transition group-hover:scale-105"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-slate-900/0 text-white opacity-0 transition group-hover:bg-slate-900/40 group-hover:opacity-100">
                                <Maximize2 className="h-4 w-4" />
                              </span>
                            </button>
                          )}

                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">
                              {activeBillName}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {activeBillSize ? `${activeBillSize} · Ready to upload` : "Current attached bill"}
                              {" · "}
                              <span className="font-semibold text-amber-700">
                                Editable while Pending
                              </span>
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={openFormBillPreview}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100"
                              >
                                <Eye className="h-3 w-3" />
                                Preview
                              </button>
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                              >
                                <Upload className="h-3 w-3" />
                                Replace
                              </button>
                              <button
                                type="button"
                                onClick={removeBillAttachment}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50"
                              >
                                <Trash2 className="h-3 w-3" />
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-2 text-center">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-600 shadow-xs ring-1 ring-slate-200">
                          <Upload className="h-5 w-5" />
                        </span>
                        <p className="mt-2 text-xs font-bold text-slate-800">
                          Upload Bill or Receipt
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Drag &amp; drop here, take a photo, or choose a file from your device
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            Browse File
                          </button>
                          <button
                            type="button"
                            onClick={() => cameraInputRef.current?.click()}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                          >
                            <Camera className="h-3.5 w-3.5" />
                            Take Photo
                          </button>
                        </div>
                        <p className="mt-2 text-[10px] font-medium text-slate-400">
                          PDF · JPG · JPEG · PNG · WebP · Max 5 MB
                        </p>
                      </div>
                    )}
                  </div>
                </Field>
              </section>

              {/* Section 4: Payment Information */}
              <section className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="border-b border-slate-100 pb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    4. Payment Information
                  </h4>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-bold text-slate-800">
                    Payment Type <span className="text-rose-600">*</span>
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => choosePaymentType("direct")}
                      aria-pressed={form.paymentType === "direct"}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                        form.paymentType === "direct"
                          ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-600"
                          : "border-slate-200 bg-slate-50/40 hover:border-slate-300"
                      }`}
                    >
                      <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <div>
                        <span className="block text-xs font-bold text-slate-900">
                          Direct Organization Payment
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          Paid directly from organization bank or cash.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => choosePaymentType("reimbursement")}
                      aria-pressed={form.paymentType === "reimbursement"}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                        form.paymentType === "reimbursement"
                          ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-600"
                          : "border-slate-200 bg-slate-50/40 hover:border-slate-300"
                      }`}
                    >
                      <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <div>
                        <span className="block text-xs font-bold text-slate-900">
                          Staff Reimbursement
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          Staff spent personal funds and is claiming reimbursement.
                        </span>
                      </div>
                    </button>
                  </div>
                </div>

                {form.paymentType === "reimbursement" && (
                  <Field
                    label="Claim By (Staff Member)"
                    required
                    error={errors.claimedById}
                    htmlFor={`${formId}-claim`}
                  >
                    <select
                      id={`${formId}-claim`}
                      value={form.claimedById}
                      onChange={(e) => setField("claimedById", e.target.value)}
                      className={`${inputClass(!!errors.claimedById)} cursor-pointer`}
                    >
                      <option value="">Select staff member claiming reimbursement</option>
                      {staffList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}

                <Field label="Additional Notes (Optional)" error={errors.notes} htmlFor={`${formId}-notes`}>
                  <textarea
                    id={`${formId}-notes`}
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                    placeholder="Any additional information or context for the Project Manager..."
                    className={inputClass(!!errors.notes)}
                  />
                </Field>
              </section>

              {(errors.submit || Object.values(errors).some(Boolean)) && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-700"
                >
                  {errors.submit ? (
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      {errors.submit}
                    </p>
                  ) : (
                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 font-bold">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        Cannot submit yet:
                      </p>
                      <ul className="list-inside list-disc space-y-0.5 pl-1 text-[11px] font-semibold">
                        {Object.entries(errors)
                          .filter(([key, val]) => key !== "submit" && Boolean(val))
                          .map(([key, val]) => (
                            <li key={key}>{val}</li>
                          ))}
                      </ul>
                    </div>
                  )}
                </div>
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
                disabled={isSaving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                {isSaving
                  ? "Saving…"
                  : formMode.kind === "new"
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
            subtitle={`${detail.code} · ${getProject(detail.projectId)?.name ?? "Project"}`}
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
                  {detail.claimedBy && (
                    <div className="col-span-2 border-t border-slate-200/60 pt-2">
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Claim by &amp; Payment Status</dt>
                      <dd className="mt-1 flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900">
                        <span>{detail.claimedBy}</span>
                        {detail.amount > 0 && (
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                detail.isReimbursementPaid
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-amber-200 bg-amber-50 text-amber-700"
                              }`}
                            >
                              {detail.isReimbursementPaid
                                ? `Paid${detail.reimbursementPaidAt ? ` on ${fmtDate(detail.reimbursementPaidAt)}` : ""}`
                                : "Unpaid"}
                            </span>
                            {detail.status === "Approved" && !detail.isReimbursementPaid && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleMarkReimbursementPaid(detail)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Mark Paid
                              </button>
                            )}
                          </div>
                        )}
                      </dd>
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
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">2. Bill / Invoice</h4>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                      <FileText className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{detail.billFile}</p>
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
                      Preview Bill
                    </button>
                  )}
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
                {detail.status === "Pending" && detail.recordedById === currentUser?.id && (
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

        {/* MODAL: Bill Preview */}
        {previewBill && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Bill preview"
              className="relative my-6 w-full max-w-3xl rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-800 pb-4">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold">{previewBill.title}</h3>
                  <p className="truncate font-mono text-xs text-slate-400">
                    {previewBill.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewBill(null)}
                  aria-label="Close preview"
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="my-4 flex min-h-[280px] max-h-[500px] items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
                {previewBill.isPdf ? (
                  <iframe
                    src={previewBill.url}
                    title={previewBill.fileName}
                    className="h-[460px] w-full rounded-lg bg-white"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewBill.url}
                    alt={previewBill.title}
                    className="max-h-[460px] w-auto max-w-full rounded-lg object-contain"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 pt-3">
                <a
                  href={previewBill.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open in new tab
                </a>
                <a
                  href={previewBill.url}
                  download={previewBill.fileName}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewBill(null)}
                  className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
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
                The Project Manager will no longer review this expense and it will not count in spending. The withdrawal is recorded in the Audit Log.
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
                disabled={isSaving}
                onClick={confirmWithdraw}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-700 disabled:opacity-60"
              >
                <Undo2 className="h-4 w-4" />
                {isSaving ? "Withdrawing…" : "Withdraw"}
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
                  {getProject(reversalTarget.projectId)?.name ?? "Project"} · approved by {reversalTarget.reviewedBy}
                </p>
              </div>

              <div className="rounded-xl border border-violet-200/70 bg-violet-50/70 p-3 text-[11px] text-violet-900">
                Approved expenses cannot be edited. This creates a reversal entry of <strong>- {npr(reversalTarget.amount)}</strong> for PM approval.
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
                disabled={isSaving}
                onClick={confirmReversal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-violet-700 disabled:opacity-60"
              >
                <RotateCcw className="h-4 w-4" />
                {isSaving ? "Sending…" : "Send for Approval"}
              </button>
            </div>
          </Modal>
        )}
      </main>
    </>
  );
}
