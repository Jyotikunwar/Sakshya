"use client";

import { useId, useState } from "react";
import {
  Receipt,
  Coins,
  TrendingDown,
  AlertCircle,
  Plus,
  Search,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  Calendar,
  Check,
  FolderKanban,
  FileText,
  DollarSign,
  Tag,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

export type ExpenseStatus = "Approved" | "Pending" | "Rejected";

export type ExpenseCategory =
  | "Equipment & Hardware"
  | "Field Travel & Logistics"
  | "Training & Workshops"
  | "Community Supplies"
  | "Administrative & Office";

export type Expense = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  projectCode: string;
  category: ExpenseCategory;
  amount: number;
  submittedBy: string;
  submittedRole: string;
  date: string;
  invoiceRef: string;
  status: ExpenseStatus;
  notes: string;
  rejectionReason?: string;
  receiptFileName?: string;
};

const initialExpenses: Expense[] = [
  {
    id: "exp-1",
    code: "EXP-101",
    title: "12x Refurbished Desktop PCs & Network Switch",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    category: "Equipment & Hardware",
    amount: 320000,
    submittedBy: "Sita Sharma",
    submittedRole: "Project Lead",
    date: "12 Jan 2026",
    invoiceRef: "INV-2026-8841",
    status: "Approved",
    notes: "Procured from certified vendor in Kathmandu with 1-year warranty and on-site setup guarantee.",
    receiptFileName: "Invoice_Hardware_Kathmandu_PC.pdf",
  },
  {
    id: "exp-2",
    code: "EXP-102",
    title: "Trainer Daily Allowance & Lodging in Nuwakot",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    category: "Training & Workshops",
    amount: 65000,
    submittedBy: "Ramesh Thapa",
    submittedRole: "Lead Educator",
    date: "18 Feb 2026",
    invoiceRef: "INV-TRN-041",
    status: "Approved",
    notes: "Per diem and hotel bills for 3 trainers conducting 4-day intensive teacher workshop.",
    receiptFileName: "Nuwakot_Trainer_Allowance_Summary.pdf",
  },
  {
    id: "exp-3",
    code: "EXP-103",
    title: "Iron Supplements & Nutritional Food Packs",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    category: "Community Supplies",
    amount: 185000,
    submittedBy: "Dr. Bishal Adhikari",
    submittedRole: "Health Officer",
    date: "04 Mar 2026",
    invoiceRef: "PHARM-99120",
    status: "Pending",
    notes: "Urgent replenishment for stage 2 maternal health checkup camp in Pokhara rural wards.",
    receiptFileName: "Nepal_Pharma_Bill_NutritionalPacks.pdf",
  },
  {
    id: "exp-4",
    code: "EXP-104",
    title: "4WD Vehicle Rental for Remote Ward Transport",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    category: "Field Travel & Logistics",
    amount: 45000,
    submittedBy: "Pooja Gurung",
    submittedRole: "Logistics Coordinator",
    date: "22 Mar 2026",
    invoiceRef: "V-RENT-771",
    status: "Pending",
    notes: "5 days off-road jeep hire for transporting medical staff and cold-storage kits.",
    receiptFileName: "Pokhara_Jeep_Rental_Receipt.pdf",
  },
  {
    id: "exp-5",
    code: "EXP-105",
    title: "HDPE Pipe Coils & Stainless Taps - 24 Units",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    category: "Equipment & Hardware",
    amount: 410000,
    submittedBy: "Dipendra Shahi",
    submittedRole: "Regional Engineer",
    date: "10 Feb 2026",
    invoiceRef: "SURK-PIPE-330",
    status: "Approved",
    notes: "Supplied and transported from Surkhet depot directly to Jumla project site.",
    receiptFileName: "Surkhet_Depot_Pipes_Receipt.pdf",
  },
  {
    id: "exp-6",
    code: "EXP-106",
    title: "Airfare for External Consultant",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    category: "Field Travel & Logistics",
    amount: 28000,
    submittedBy: "Sunita Chaudhary",
    submittedRole: "Agronomist",
    date: "02 Apr 2026",
    invoiceRef: "AIR-NEP-902",
    status: "Rejected",
    notes: "Direct booking without prior procurement committee approval.",
    rejectionReason: "Exceeded travel budget threshold without prior formal requisition sign-off.",
    receiptFileName: "BuddhaAir_Ticket_Receipt.pdf",
  },
];

const statusStyles: Record<ExpenseStatus, { badge: string; dot: string }> = {
  Approved: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
  },
  Pending: {
    badge: "bg-amber-50 text-amber-700 border-amber-200/60",
    dot: "bg-amber-500",
  },
  Rejected: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/60",
    dot: "bg-rose-500",
  },
};

const npr = (val: number) => `NPR ${val.toLocaleString("en-IN")}`;

export default function ExpensesPage() {
  const statusFilterId = useId();
  const categoryFilterId = useId();
  const projectFilterId = useId();

  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"All" | ExpenseStatus>("All");
  const [selectedCategory, setSelectedCategory] = useState<"All" | ExpenseCategory>("All");
  const [selectedProject, setSelectedProject] = useState("All");

  // Modals
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<Expense | null>(null);
  const [rejectingExpense, setRejectingExpense] = useState<Expense | null>(null);
  const [rejectionInput, setRejectionInput] = useState("");

  // Form State: Submit Expense
  const [newTitle, setNewTitle] = useState("");
  const [newProject, setNewProject] = useState("Rural Student Digital Literacy");
  const [newCategory, setNewCategory] = useState<ExpenseCategory>("Equipment & Hardware");
  const [newAmount, setNewAmount] = useState<number>(25000);
  const [newStaff, setNewStaff] = useState("Sita Sharma");
  const [newInvoiceRef, setNewInvoiceRef] = useState("INV-2026-");
  const [newNotes, setNewNotes] = useState("");
  const [newReceiptFileName, setNewReceiptFileName] = useState("");

  // Total allocated organization project budget pool
  const totalBudgetPool = 5200000;

  // Derived metrics
  const totalApprovedExpenses = expenses
    .filter((e) => e.status === "Approved")
    .reduce((acc, curr) => acc + curr.amount, 0);

  const pendingExpenses = expenses.filter((e) => e.status === "Pending");
  const pendingAmount = pendingExpenses.reduce((acc, curr) => acc + curr.amount, 0);
  const remainingBudget = totalBudgetPool - totalApprovedExpenses;

  // Filter options
  const projectList = Array.from(new Set(expenses.map((e) => e.projectName)));
  const categoryList: ExpenseCategory[] = [
    "Equipment & Hardware",
    "Field Travel & Logistics",
    "Training & Workshops",
    "Community Supplies",
    "Administrative & Office",
  ];

  // Filtered List
  const filteredExpenses = expenses.filter((exp) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      exp.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exp.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exp.invoiceRef.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exp.submittedBy.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exp.projectName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = selectedStatus === "All" || exp.status === selectedStatus;
    const matchesCategory = selectedCategory === "All" || exp.category === selectedCategory;
    const matchesProject = selectedProject === "All" || exp.projectName === selectedProject;

    return matchesSearch && matchesStatus && matchesCategory && matchesProject;
  });

  // Handle Submit New Expense
  function handleSubmitExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || newAmount <= 0) return;

    const newCode = `EXP-10${expenses.length + 1}`;
    const newEntry: Expense = {
      id: `exp-${Date.now()}`,
      code: newCode,
      title: newTitle.trim(),
      projectName: newProject,
      projectCode: "PRJ-001",
      category: newCategory,
      amount: Number(newAmount),
      submittedBy: newStaff.trim() || "Sita Sharma",
      submittedRole: "Project Manager",
      date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      invoiceRef: newInvoiceRef.trim() || `INV-${Date.now().toString().slice(-4)}`,
      status: "Pending",
      notes: newNotes.trim() || "Reimbursement submitted for field project expense.",
      receiptFileName: newReceiptFileName.trim() || "Scanned_Voucher_Bill.pdf",
    };

    setExpenses([newEntry, ...expenses]);
    setIsSubmitModalOpen(false);
    setNewTitle("");
    setNewAmount(25000);
    setNewNotes("");
    setNewReceiptFileName("");
  }

  // Handle Approve
  function handleApprove(expenseId: string) {
    setExpenses((prev) =>
      prev.map((e) => (e.id === expenseId ? { ...e, status: "Approved" } : e))
    );
  }

  // Open Reject Modal
  function handleOpenReject(exp: Expense) {
    setRejectingExpense(exp);
    setRejectionInput("");
  }

  // Confirm Reject
  function handleConfirmReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectingExpense) return;

    setExpenses((prev) =>
      prev.map((exp) =>
        exp.id === rejectingExpense.id
          ? {
              ...exp,
              status: "Rejected",
              rejectionReason: rejectionInput.trim() || "Rejected by Project Manager during audit review.",
            }
          : exp
      )
    );

    setRejectingExpense(null);
  }

  return (
    <>
      <ManagerTopBar
        title="Project Expenses & Disbursements"
        subtitle="Track invoices, project expenditures, field reimbursements, and budget utilization"
        searchPlaceholder="Search by expense code, bill ref, payee, project..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Allocated Budget */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Allocated Budget</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{npr(totalBudgetPool)}</span>
              <span className="text-xs text-slate-400">Total grant approvals</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Coins className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Total Spent (Approved) */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Approved Expenses</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{npr(totalApprovedExpenses)}</span>
              <span className="text-xs text-emerald-600 font-medium">
                {((totalApprovedExpenses / totalBudgetPool) * 100).toFixed(1)}% utilized
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Remaining Budget */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Remaining Budget</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{npr(remainingBudget)}</span>
              <span className="text-xs text-blue-600 font-medium">Available for allocation</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <TrendingDown className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Pending Expenses */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Pending Claims</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{pendingExpenses.length} ({npr(pendingAmount)})</span>
              <span className="text-xs text-amber-600 font-medium">Awaiting PM verification</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <AlertCircle className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search expense, bill, payee..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* Status Dropdown */}
            <div className="flex items-center gap-2">
              <label htmlFor={statusFilterId} className="text-xs font-semibold text-slate-500">
                Status:
              </label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as "All" | ExpenseStatus)}
                aria-label="Filter expenses by status"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            {/* Category Dropdown */}
            <div className="flex items-center gap-2">
              <label htmlFor={categoryFilterId} className="text-xs font-semibold text-slate-500">
                Category:
              </label>
              <select
                id={categoryFilterId}
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as "All" | ExpenseCategory)}
                aria-label="Filter expenses by category"
                className="max-w-[180px] truncate rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Categories</option>
                {categoryList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Project Dropdown */}
            <div className="flex items-center gap-2">
              <label htmlFor={projectFilterId} className="text-xs font-semibold text-slate-500">
                Project:
              </label>
              <select
                id={projectFilterId}
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                aria-label="Filter expenses by project"
                className="max-w-[180px] truncate rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Projects</option>
                {projectList.map((proj) => (
                  <option key={proj} value={proj}>
                    {proj}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset Filters */}
            {(searchQuery || selectedStatus !== "All" || selectedCategory !== "All" || selectedProject !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("All");
                  setSelectedCategory("All");
                  setSelectedProject("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          {/* Record Expense Button */}
          <button
            type="button"
            onClick={() => setIsSubmitModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Record New Expense
          </button>
        </div>

        {/* Expenses Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Expense Invoices & Field Claims ({filteredExpenses.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredExpenses.length} of {expenses.length} records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Expense ID & Title</th>
                  <th className="px-6 py-3.5">Project</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Amount (NPR)</th>
                  <th className="px-6 py-3.5">Submitted By</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <Receipt className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No expense records found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search keywords.</p>
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((exp) => {
                    const st = statusStyles[exp.status];
                    return (
                      <tr key={exp.id} className="hover:bg-slate-50/60 transition group">
                        {/* ID & Title */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-blue-600">{exp.code}</span>
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                              {exp.title}
                            </span>
                            <span className="text-xs text-slate-400 mt-0.5">Ref: {exp.invoiceRef}</span>
                          </div>
                        </td>

                        {/* Project */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                            <FolderKanban className="h-3.5 w-3.5 text-slate-400" />
                            {exp.projectName}
                          </span>
                        </td>

                        {/* Category */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            <Tag className="h-3 w-3 text-slate-400" />
                            {exp.category}
                          </span>
                        </td>

                        {/* Amount */}
                        <td className="px-6 py-4">
                          <span className="font-bold text-slate-900 text-sm">{npr(exp.amount)}</span>
                        </td>

                        {/* Submitted By */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col text-xs">
                            <span className="font-semibold text-slate-800">{exp.submittedBy}</span>
                            <span className="text-slate-400 flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {exp.date}
                            </span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {exp.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* View Receipt */}
                            <button
                              type="button"
                              onClick={() => setViewingReceipt(exp)}
                              title="View Invoice & Receipt"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition cursor-pointer"
                            >
                              <Eye className="h-4 w-4" />
                            </button>

                            {/* Approve if Pending */}
                            {exp.status === "Pending" && (
                              <button
                                type="button"
                                onClick={() => handleApprove(exp.id)}
                                title="Approve Expense"
                                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 transition cursor-pointer"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            )}

                            {/* Reject if Pending */}
                            {exp.status === "Pending" && (
                              <button
                                type="button"
                                onClick={() => handleOpenReject(exp)}
                                title="Reject Expense"
                                className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                              >
                                <XCircle className="h-4 w-4" />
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
        </div>
      </main>

      {/* MODAL 1: Record New Expense */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Plus className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Record New Project Expense</h3>
                  <p className="text-xs text-slate-500">Log billable disbursement, purchase, or travel voucher</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitExpense} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Expense Description / Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Printing 500 copies of Teacher Training Module"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Project
                  </label>
                  <select
                    value={newProject}
                    onChange={(e) => setNewProject(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {projectList.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Expense Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ExpenseCategory)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {categoryList.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Amount (NPR) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newAmount}
                    onChange={(e) => setNewAmount(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Invoice / Receipt Ref No.
                  </label>
                  <input
                    type="text"
                    value={newInvoiceRef}
                    onChange={(e) => setNewInvoiceRef(e.target.value)}
                    placeholder="e.g. INV-2026-901"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Submitted By Staff
                  </label>
                  <input
                    type="text"
                    value={newStaff}
                    onChange={(e) => setNewStaff(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Attach Scanned Bill / Voucher
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Voucher_Bill_Receipt.pdf"
                    value={newReceiptFileName}
                    onChange={(e) => setNewReceiptFileName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Purpose / Notes
                </label>
                <textarea
                  rows={3}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Provide context regarding procurement method, payee details, or event date..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Submit Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: View Receipt & Audit Modal */}
      {viewingReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <span className="text-xs font-bold text-blue-600">{viewingReceipt.code}</span>
                <h3 className="text-base font-bold text-slate-900">Expense Voucher & Audit Review</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingReceipt(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4 text-sm">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Expense Title</span>
                <p className="text-base font-bold text-slate-900 mt-1">{viewingReceipt.title}</p>
                <div className="mt-3 flex items-center justify-between border-t border-slate-200/80 pt-2">
                  <span className="text-xs text-slate-500">Total Claim:</span>
                  <span className="text-lg font-extrabold text-blue-600">{npr(viewingReceipt.amount)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Project</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{viewingReceipt.projectName}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Category</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{viewingReceipt.category}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Submitted By</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{viewingReceipt.submittedBy} ({viewingReceipt.submittedRole})</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Date & Ref</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{viewingReceipt.date} · {viewingReceipt.invoiceRef}</p>
                </div>
              </div>

              {viewingReceipt.notes && (
                <div className="rounded-xl border border-slate-100 bg-white p-3 text-xs">
                  <span className="font-semibold text-slate-700">Audit Notes:</span>
                  <p className="text-slate-600 mt-1">{viewingReceipt.notes}</p>
                </div>
              )}

              {viewingReceipt.rejectionReason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs text-rose-800">
                  <span className="font-bold flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                    Rejection Reason:
                  </span>
                  <p className="mt-1">{viewingReceipt.rejectionReason}</p>
                </div>
              )}

              {/* Scanned bill preview banner */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-blue-600" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      {viewingReceipt.receiptFileName || "Verified_Tax_Invoice.pdf"}
                    </p>
                    <p className="text-[11px] text-slate-400">Scanned VAT/PAN Bill · 1.8 MB</p>
                  </div>
                </div>
                <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 border border-slate-200 shadow-2xs">
                  View PDF
                </span>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={() => setViewingReceipt(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Rejection Reason Modal */}
      {rejectingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Reject Expense Claim</h3>
                <p className="text-xs text-slate-500">{rejectingExpense.code} · {npr(rejectingExpense.amount)}</p>
              </div>
              <button
                type="button"
                onClick={() => setRejectingExpense(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Specify Rejection Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectionInput}
                  onChange={(e) => setRejectionInput(e.target.value)}
                  placeholder="e.g. Missing valid PAN invoice or unapproved mileage rate..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setRejectingExpense(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700 cursor-pointer"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
