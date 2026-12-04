"use client";

import { useId, useState } from "react";
import {
  LayoutGrid,
  List,
  Check,
  X,
  FileText,
  AlertCircle,
  FileCheck,
  Phone,
  Mail,
  Calendar,
  MapPin,
  User,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Send,
  ShieldAlert,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";

export type OrgType = "NGO" | "INGO";

export type AttachedDoc = {
  id: string;
  name: string;
  category: string;
  size: string;
};

export type PendingOrg = {
  id: string;
  name: string;
  type: OrgType;
  reg: string;
  province: string;
  district: string;
  address: string;
  email: string;
  date: string; // ISO date string or formatted date
  timestamp: number; // for chronological sorting
  contactPerson: string;
  contactRole: string;
  phone: string;
  documents: AttachedDoc[];
};

export type DecisionRecord = {
  id: string;
  name: string;
  reg: string;
  type: OrgType;
  email: string;
  decision: "Approved" | "Rejected";
  reason?: string;
  allowReapply?: boolean;
  decidedAt: string;
};

const initialRequests: PendingOrg[] = [
  {
    id: "r1",
    name: "Health for All Nepal",
    type: "NGO",
    reg: "NGO-1024",
    province: "Bagmati",
    district: "Kathmandu",
    address: "Baluwatar, Ward 4, Kathmandu",
    email: "info@healthforall.org.np",
    date: "18 Nov 2026",
    timestamp: 1763424000000,
    contactPerson: "Dr. Rajesh Sharma",
    contactRole: "Executive Director",
    phone: "+977 1-4432190",
    documents: [
      { id: "d1", name: "Registration_Certificate.pdf", category: "DAO Registration", size: "1.8 MB" },
      { id: "d2", name: "PAN_Certificate.pdf", category: "Tax Exemption / PAN", size: "840 KB" },
      { id: "d3", name: "NGO_Constitution_Bylaws.pdf", category: "Statute / MOA", size: "3.2 MB" },
      { id: "d4", name: "SWC_Affiliation_Letter.pdf", category: "SWC Compliance", size: "1.1 MB" },
    ],
  },
  {
    id: "r2",
    name: "Education Nepal",
    type: "NGO",
    reg: "NGO-1031",
    province: "Madhesh",
    district: "Dhanusha",
    address: "Station Road, Janakpurdham",
    email: "hello@educationnepal.org",
    date: "17 Nov 2026",
    timestamp: 1763337600000,
    contactPerson: "Sunita Yadav",
    contactRole: "Program Director",
    phone: "+977 41-520114",
    documents: [
      { id: "d5", name: "DAO_Janakpur_Reg.pdf", category: "DAO Registration", size: "1.4 MB" },
      { id: "d6", name: "PAN_Card_Copy.pdf", category: "Tax Exemption / PAN", size: "920 KB" },
      { id: "d7", name: "Executive_Board_Minute.pdf", category: "Board Decision", size: "2.1 MB" },
    ],
  },
  {
    id: "r3",
    name: "ActionAid Partnership Nepal",
    type: "INGO",
    reg: "INGO-0442",
    province: "Bagmati",
    district: "Lalitpur",
    address: "Pulchowk, Lalitpur",
    email: "nepal.contact@actionaid.org",
    date: "16 Nov 2026",
    timestamp: 1763251200000,
    contactPerson: "Bikash Gurung",
    contactRole: "Country Representative",
    phone: "+977 1-5542011",
    documents: [
      { id: "d8", name: "SWC_General_Agreement.pdf", category: "SWC GA Agreement", size: "4.5 MB" },
      { id: "d9", name: "Project_Agreement_Approval.pdf", category: "Project Agreement", size: "2.8 MB" },
      { id: "d10", name: "Country_Office_Registration.pdf", category: "INGO Registry", size: "1.6 MB" },
    ],
  },
  {
    id: "r4",
    name: "Women Rise Foundation",
    type: "NGO",
    reg: "NGO-1042",
    province: "Koshi",
    district: "Morang",
    address: "Main Road, Biratnagar-3",
    email: "contact@womenrise.org.np",
    date: "15 Nov 2026",
    timestamp: 1763164800000,
    contactPerson: "Pratima Rai",
    contactRole: "President",
    phone: "+977 21-523490",
    documents: [
      { id: "d11", name: "Registration_Morang_DAO.pdf", category: "DAO Registration", size: "1.7 MB" },
      { id: "d12", name: "Tax_PAN_Document.pdf", category: "Tax Exemption / PAN", size: "780 KB" },
      { id: "d13", name: "Audit_Report_2082.pdf", category: "Financial Audit", size: "3.4 MB" },
    ],
  },
  {
    id: "r5",
    name: "WaterAid Himalayan Alliance",
    type: "INGO",
    reg: "INGO-0518",
    province: "Gandaki",
    district: "Kaski",
    address: "Lakeside-6, Pokhara",
    email: "team@wateraidhimalaya.org",
    date: "14 Nov 2026",
    timestamp: 1763078400000,
    contactPerson: "Kishor Thapa",
    contactRole: "Regional Lead",
    phone: "+977 61-460112",
    documents: [
      { id: "d14", name: "SWC_Agreement_Certified.pdf", category: "SWC GA Agreement", size: "5.1 MB" },
      { id: "d15", name: "Nepal_Bilateral_Accreditation.pdf", category: "INGO Registry", size: "2.3 MB" },
    ],
  },
  {
    id: "r6",
    name: "Karnali Care Community",
    type: "NGO",
    reg: "NGO-1051",
    province: "Karnali",
    district: "Jumla",
    address: "Khalanga Bazar, Chandannath",
    email: "karnalicare@gmail.com",
    date: "13 Nov 2026",
    timestamp: 1762992000000,
    contactPerson: "Dipendra Shahi",
    contactRole: "General Secretary",
    phone: "+977 87-520098",
    documents: [
      { id: "d16", name: "DAO_Jumla_Registration.pdf", category: "DAO Registration", size: "1.2 MB" },
      { id: "d17", name: "PAN_Registration.pdf", category: "Tax Exemption / PAN", size: "650 KB" },
    ],
  },
];

const provincesList = [
  "All",
  "Bagmati",
  "Gandaki",
  "Koshi",
  "Lumbini",
  "Madhesh",
  "Karnali",
  "Sudurpashchim",
];

const rejectionPresets = [
  "Registration document is illegible, incomplete or expired.",
  "Social Welfare Council (SWC) affiliation letter is missing or unverified.",
  "PAN card details do not match the registered entity name.",
  "Entity is already registered under another active account.",
];

export default function PendingRequestsPage() {
  const provinceFilterId = useId();
  const typeFilterId = useId();
  const sortFilterId = useId();

  const [requests, setRequests] = useState<PendingOrg[]>(initialRequests);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProvince, setSelectedProvince] = useState("All");
  const [selectedType, setSelectedType] = useState<"All" | OrgType>("All");
  const [sortBy, setSortBy] = useState<"newest" | "oldest">("newest");

  // Modals & Interactive States
  const [detailModalOrg, setDetailModalOrg] = useState<PendingOrg | null>(null);
  const [approveModalOrg, setApproveModalOrg] = useState<PendingOrg | null>(null);
  const [sendApprovalEmail, setSendApprovalEmail] = useState(true);

  const [rejectModalOrg, setRejectModalOrg] = useState<PendingOrg | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [allowReapply, setAllowReapply] = useState(true);
  const [rejectionError, setRejectionError] = useState("");

  // Notification Banner / Feedback Toast
  const [feedbackToast, setFeedbackToast] = useState<{
    type: "success" | "reject";
    title: string;
    message: string;
    email: string;
  } | null>(null);

  // Filter & sort logic
  const q = searchQuery.trim().toLowerCase();
  const filteredRequests = requests
    .filter((r) => {
      const matchesSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.reg.toLowerCase().includes(q) ||
        r.province.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q) ||
        r.contactPerson.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q);

      const matchesProvince =
        selectedProvince === "All" || r.province === selectedProvince;

      const matchesType =
        selectedType === "All" || r.type === selectedType;

      return matchesSearch && matchesProvince && matchesType;
    })
    .sort((a, b) => {
      if (sortBy === "newest") return b.timestamp - a.timestamp;
      return a.timestamp - b.timestamp;
    });

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedProvince !== "All" ||
    selectedType !== "All" ||
    sortBy !== "newest";

  function clearAllFilters() {
    setSearchQuery("");
    setSelectedProvince("All");
    setSelectedType("All");
    setSortBy("newest");
  }

  // Action: Open Approve Modal
  function handleInitiateApprove(org: PendingOrg) {
    setDetailModalOrg(null);
    setApproveModalOrg(org);
    setSendApprovalEmail(true);
  }

  // Action: Confirm Approve
  function handleConfirmApprove() {
    if (!approveModalOrg) return;
    const org = approveModalOrg;

    setRequests((prev) => prev.filter((r) => r.id !== org.id));
    setDecisions((prev) => [
      {
        id: `d-${Date.now()}`,
        name: org.name,
        reg: org.reg,
        type: org.type,
        email: org.email,
        decision: "Approved",
        decidedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
      ...prev,
    ]);

    setFeedbackToast({
      type: "success",
      title: `${org.name} Approved!`,
      message: "Organization marked as Approved. Project Manager access created.",
      email: sendApprovalEmail ? org.email : "Email notification bypassed",
    });

    setApproveModalOrg(null);
  }

  // Action: Open Reject Modal
  function handleInitiateReject(org: PendingOrg) {
    setDetailModalOrg(null);
    setRejectModalOrg(org);
    setRejectionReason("");
    setRejectionError("");
    setAllowReapply(true);
  }

  // Action: Confirm Reject
  function handleConfirmReject() {
    if (!rejectModalOrg) return;
    const trimmedReason = rejectionReason.trim();

    if (!trimmedReason) {
      setRejectionError("Rejection reason is mandatory. Please provide a clear explanation.");
      return;
    }

    const org = rejectModalOrg;
    setRequests((prev) => prev.filter((r) => r.id !== org.id));
    setDecisions((prev) => [
      {
        id: `d-${Date.now()}`,
        name: org.name,
        reg: org.reg,
        type: org.type,
        email: org.email,
        decision: "Rejected",
        reason: trimmedReason,
        allowReapply,
        decidedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
      ...prev,
    ]);

    setFeedbackToast({
      type: "reject",
      title: `${org.name} Registration Rejected`,
      message: allowReapply
        ? "Rejection notice sent with correction instructions. Entity may resubmit."
        : "Application permanently rejected. Re-application with this registration is blocked.",
      email: org.email,
    });

    setRejectModalOrg(null);
  }

  return (
    <>
      <AdminTopBar
        title="Pending Requests"
        subtitle={`${requests.length} organization(s) waiting for verification`}
        showSearch={true}
        searchPlaceholder="Quick search organization, registration or contact..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Notification Toast when an action takes place */}
        {feedbackToast && (
          <div
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-sm transition-all duration-200 animate-in fade-in slide-in-from-top-2 ${
              feedbackToast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  feedbackToast.type === "success"
                    ? "bg-emerald-600 text-white"
                    : "bg-rose-600 text-white"
                }`}
              >
                {feedbackToast.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
              </span>
              <div>
                <h4 className="text-sm font-bold">{feedbackToast.title}</h4>
                <p className="text-xs mt-0.5 opacity-90">{feedbackToast.message}</p>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium opacity-80">
                  <Send className="h-3 w-3" />
                  Official notification dispatched to: <span className="font-semibold underline">{feedbackToast.email}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackToast(null)}
              className="rounded-lg p-1 hover:bg-black/5 cursor-pointer"
              aria-label="Dismiss toast"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Header Controls: Filters & View Switcher */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Title & Count */}
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  Registration Requests
                </h2>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 border border-amber-200/70">
                  {requests.length} Pending
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Review DAO registration, SWC compliance documents, and approve platform access.
              </p>
            </div>

            {/* View Switcher: Grid View vs List View */}
            <div className="flex items-center gap-3 shrink-0 self-start lg:self-center">
              <div className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100/80 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                  aria-label="Grid View"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Grid View
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === "list"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                  aria-label="List View"
                >
                  <List className="h-3.5 w-3.5" />
                  List View
                </button>
              </div>
            </div>
          </div>

          {/* Filter Bar: Province, Type, Sort By */}
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
            {/* 1. Province Filter */}
            <div className="flex items-center gap-1.5">
              <label htmlFor={provinceFilterId} className="text-xs font-medium text-slate-500">Province:</label>
              <select
                id={provinceFilterId}
                value={selectedProvince}
                onChange={(e) => setSelectedProvince(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white cursor-pointer"
              >
                {provincesList.map((p) => (
                  <option key={p} value={p}>
                    {p === "All" ? "All Provinces" : p}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Organization Type Filter (NGO / INGO) */}
            <div className="flex items-center gap-1.5">
              <label htmlFor={typeFilterId} className="text-xs font-medium text-slate-500">Type:</label>
              <select
                id={typeFilterId}
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as "All" | OrgType)}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white cursor-pointer"
              >
                <option value="All">All Types (NGO / INGO)</option>
                <option value="NGO">NGO Only</option>
                <option value="INGO">INGO Only</option>
              </select>
            </div>

            {/* 3. Sort Order (Applied Date) */}
            <div className="flex items-center gap-1.5">
              <label htmlFor={sortFilterId} className="text-xs font-medium text-slate-500">Sort Date:</label>
              <select
                id={sortFilterId}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "newest" | "oldest")}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>

            {/* Results count & Clear filters button */}
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-slate-500">
                Showing <strong className="text-slate-900">{filteredRequests.length}</strong> of {requests.length}
              </span>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Requests Content: Responsive Grid or Structured List */}
        {filteredRequests.length === 0 ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-3">
              <AlertCircle className="h-6 w-6" />
            </div>
            <p className="text-base font-bold text-slate-900">
              {hasActiveFilters ? "No matching pending requests" : "All caught up!"}
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {hasActiveFilters
                ? "No organizations match your current search and filter settings. Try adjusting or resetting them."
                : "There are currently no organization registrations waiting for approval."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear Filters
              </button>
            )}
          </section>
        ) : viewMode === "grid" ? (
          /* ============================================================
             1. RESPONSIVE GRID VIEW (1 col Mobile, 2 col Tablet, 3 col Desktop)
             No horizontal overflow
             ============================================================ */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 w-full min-w-0">
            {filteredRequests.map((r) => (
              <section
                key={r.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md hover:border-slate-300 min-w-0"
              >
                <div>
                  {/* Card Header: Organization Name, Applied Date & Status */}
                  <div className="flex items-start justify-between gap-2.5 mb-1">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-slate-900 text-sm font-bold text-white shadow-xs">
                        {r.name.charAt(0)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-slate-900 text-sm truncate leading-snug" title={r.name}>
                          {r.name}
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          Applied on {r.date}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-700 uppercase tracking-wide">
                      Pending
                    </span>
                  </div>

                  {/* Clean Spec Layout as requested by User */}
                  <div className="mt-3.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs space-y-2.5">
                    {/* Row 1: Registration No & Organization Type */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold tracking-wider">Registration No.</span>
                        <span className="font-semibold text-slate-900 text-xs">{r.reg}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold tracking-wider">Organization Type</span>
                        <span
                          className={`inline-block font-bold text-[11px] px-2 py-0.5 rounded-md border mt-0.5 ${
                            r.type === "INGO"
                              ? "bg-purple-50 text-purple-700 border-purple-200"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          }`}
                        >
                          {r.type}
                        </span>
                      </div>
                    </div>

                    {/* Row 2: Province */}
                    <div className="pt-2 border-t border-slate-200/50">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold tracking-wider">Province</span>
                      <span className="font-semibold text-slate-800 text-xs flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3 text-slate-400" />
                        {r.province} Province ({r.district})
                      </span>
                    </div>

                    {/* Row 3: Contact Person */}
                    <div className="pt-2 border-t border-slate-200/50">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold tracking-wider">Contact Person</span>
                      <span className="font-semibold text-slate-800 text-xs flex items-center gap-1 mt-0.5">
                        <User className="h-3 w-3 text-slate-400" />
                        {r.contactPerson} {r.contactRole ? `(${r.contactRole})` : ""}
                      </span>
                    </div>

                    {/* Row 4: Contact Email */}
                    <div className="pt-2 border-t border-slate-200/50">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold tracking-wider">Contact Email</span>
                      <span className="font-medium text-slate-800 text-xs truncate block mt-0.5" title={r.email}>
                        {r.email}
                      </span>
                    </div>
                  </div>

                  {/* View Details / Registration Documents trigger */}
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => setDetailModalOrg(r)}
                      className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Details & Documents ({r.documents.length})
                    </button>
                  </div>
                </div>

                {/* Card Actions Footer: Approve & Reject */}
                <div className="mt-4 flex gap-2.5 border-t border-slate-100 pt-3.5">
                  <button
                    type="button"
                    onClick={() => handleInitiateApprove(r)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>

                  <button
                    type="button"
                    onClick={() => handleInitiateReject(r)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </section>
            ))}
          </div>
        ) : (
          /* ============================================================
             2. STRUCTURED LIST / TABLE VIEW
             ============================================================ */
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-6 pr-4">Organization</th>
                    <th className="py-3.5 pr-4">Type</th>
                    <th className="py-3.5 pr-4">Reg No.</th>
                    <th className="py-3.5 pr-4">Province</th>
                    <th className="py-3.5 pr-4">Contact Person</th>
                    <th className="py-3.5 pr-4">Applied</th>
                    <th className="py-3.5 pr-4">Documents</th>
                    <th className="py-3.5 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.map((r) => (
                    <tr key={r.id} className="transition-colors hover:bg-slate-50/60">
                      {/* Organization Name + Email */}
                      <td className="py-3.5 pl-6 pr-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-slate-900 text-xs font-bold text-white shadow-xs">
                            {r.name.charAt(0)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 text-sm">{r.name}</p>
                            <p className="text-xs text-slate-400">{r.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Type Badge */}
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-block font-bold text-[10px] px-2 py-0.5 rounded-md border ${
                            r.type === "INGO"
                              ? "bg-purple-50 text-purple-700 border-purple-200"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          }`}
                        >
                          {r.type}
                        </span>
                      </td>

                      {/* Reg No. */}
                      <td className="py-3.5 pr-4 font-semibold text-slate-800 text-xs sm:text-sm">
                        {r.reg}
                      </td>

                      {/* Province */}
                      <td className="py-3.5 pr-4 text-xs sm:text-sm text-slate-700">
                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700 font-medium">
                          {r.province}
                        </span>
                      </td>

                      {/* Representative / Contact */}
                      <td className="py-3.5 pr-4 text-xs text-slate-700">
                        <p className="font-semibold text-slate-900">{r.contactPerson}</p>
                        <p className="text-[11px] text-slate-400">{r.phone}</p>
                      </td>

                      {/* Applied Date */}
                      <td className="py-3.5 pr-4 text-xs text-slate-500 whitespace-nowrap">
                        {r.date}
                      </td>

                      {/* View Details / Docs */}
                      <td className="py-3.5 pr-4">
                        <button
                          type="button"
                          onClick={() => setDetailModalOrg(r)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          View Details
                        </button>
                      </td>

                      {/* Actions: Approve & Reject */}
                      <td className="py-3.5 pr-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleInitiateApprove(r)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleInitiateReject(r)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Decisions History Log in this session */}
        {decisions.length > 0 && (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Decided in this Session ({decisions.length})
                </h3>
                <p className="text-xs text-slate-400">
                  Audit trail of approvals and rejections processed during this administrative session.
                </p>
              </div>
            </div>

            <ul className="flex flex-col divide-y divide-slate-100 text-xs sm:text-sm">
              {decisions.map((d) => (
                <li key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{d.name}</span>
                      <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        {d.reg} ({d.type})
                      </span>
                    </div>
                    {d.reason && (
                      <p className="text-xs text-rose-600 mt-0.5">
                        <strong className="font-semibold text-slate-700">Reason:</strong> {d.reason}
                      </p>
                    )}
                    {d.decision === "Rejected" && (
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Policy: {d.allowReapply ? "Correction & resubmission permitted" : "Permanently closed"}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[11px] text-slate-400">{d.decidedAt}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                        d.decision === "Approved"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                          : "bg-rose-50 text-rose-700 border-rose-200/70"
                      }`}
                    >
                      {d.decision}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ============================================================
            MODAL 1: VIEW DETAILS & FULL REGISTRATION INFORMATION MODAL
            ============================================================ */}
        {detailModalOrg && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="w-full max-w-2xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 my-8">
              {/* Header */}
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-slate-900 text-lg font-bold text-white shadow-xs">
                    {detailModalOrg.name.charAt(0)}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base sm:text-lg font-bold text-slate-900">{detailModalOrg.name}</h3>
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                        Pending Verification
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Applied on {detailModalOrg.date} · Registration No: {detailModalOrg.reg}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailModalOrg(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Body */}
              <div className="mt-5 space-y-5 max-h-[65vh] overflow-y-auto pr-1">
                {/* 1. Entity Information */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    1. Organization Overview
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Entity Type</span>
                      <span className="font-bold text-slate-900">{detailModalOrg.type}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Registration No.</span>
                      <span className="font-bold text-slate-900">{detailModalOrg.reg}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Province</span>
                      <span className="font-bold text-slate-900">{detailModalOrg.province}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">District</span>
                      <span className="font-medium text-slate-900">{detailModalOrg.district}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Registered Office</span>
                      <span className="font-medium text-slate-900">{detailModalOrg.address}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Contact Person Information */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    2. Primary Representative & Contact
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      <User className="h-4 w-4 text-slate-400" />
                      <div>
                        <span className="text-slate-400 text-[10px] block font-semibold uppercase">Authorized Person</span>
                        <span className="font-bold text-slate-900 text-xs">
                          {detailModalOrg.contactPerson} ({detailModalOrg.contactRole})
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Mail className="h-4 w-4 text-slate-400" />
                      <div className="truncate">
                        <span className="text-slate-400 text-[10px] block font-semibold uppercase">Official Email</span>
                        <span className="font-semibold text-slate-900 text-xs truncate block">{detailModalOrg.email}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 text-slate-400" />
                      <div>
                        <span className="text-slate-400 text-[10px] block font-semibold uppercase">Phone Number</span>
                        <span className="font-medium text-slate-900 text-xs">{detailModalOrg.phone}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Attached Documents */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    3. Uploaded Registration Documents ({detailModalOrg.documents.length})
                  </h4>
                  <div className="space-y-2">
                    {detailModalOrg.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-3 flex items-center justify-between transition hover:border-slate-300"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                            <FileCheck className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">{doc.name}</p>
                            <p className="text-[11px] text-slate-400">{doc.category} · {doc.size}</p>
                          </div>
                        </div>

                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200/60">
                          Verified Format
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setDetailModalOrg(null)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Close
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleInitiateReject(detailModalOrg)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject Application
                  </button>

                  <button
                    type="button"
                    onClick={() => handleInitiateApprove(detailModalOrg)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve Application
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            MODAL 2: CONFIRM APPROVAL MODAL
            ============================================================ */}
        {approveModalOrg && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-lg rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Approve Organization Registration</h3>
                    <p className="text-xs text-slate-500">Please re-confirm details before granting access</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setApproveModalOrg(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3.5">
                {/* Summary Card */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold uppercase text-[10px]">Organization</span>
                    <span className="font-bold text-slate-900 text-sm">{approveModalOrg.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold uppercase text-[10px]">Type & Reg No</span>
                    <span className="font-semibold text-slate-800">{approveModalOrg.type} · {approveModalOrg.reg}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold uppercase text-[10px]">Province</span>
                    <span className="font-medium text-slate-800">{approveModalOrg.province}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold uppercase text-[10px]">Contact Person</span>
                    <span className="font-semibold text-slate-800">{approveModalOrg.contactPerson}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/50">
                    <span className="text-slate-400 font-semibold uppercase text-[10px]">Primary Email</span>
                    <span className="font-bold text-blue-600">{approveModalOrg.email}</span>
                  </div>
                </div>

                {/* Account Provisioning Notice */}
                <div className="rounded-xl bg-blue-50/70 border border-blue-200/60 p-3 text-xs text-blue-900 space-y-1">
                  <p className="font-bold">What happens next?</p>
                  <ul className="list-disc list-inside text-[11px] text-blue-800 space-y-0.5">
                    <li>Status will immediately change to <strong>Approved</strong>.</li>
                    <li>A Project Manager portal account will be activated for {approveModalOrg.name}.</li>
                    <li>Entity will become visible in the platform Organizations registry.</li>
                  </ul>
                </div>

                {/* Email dispatch option */}
                <label className="flex items-start gap-2.5 pt-1 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sendApprovalEmail}
                    onChange={(e) => setSendApprovalEmail(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <span>
                    Send official onboarding approval email & login credentials to{" "}
                    <strong>{approveModalOrg.email}</strong>.
                  </span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setApproveModalOrg(null)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmApprove}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Confirm & Approve
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            MODAL 3: REJECT CONFIRMATION & MANDATORY REASON MODAL
            ============================================================ */}
        {rejectModalOrg && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-lg rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                    <ShieldAlert className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Reject Organization Application</h3>
                    <p className="text-xs text-slate-500">Provide mandatory explanation for {rejectModalOrg.name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRejectModalOrg(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                {/* Organization Brief */}
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs border border-slate-100">
                  <div>
                    <p className="font-bold text-slate-900">{rejectModalOrg.name}</p>
                    <p className="text-[11px] text-slate-400">Reg: {rejectModalOrg.reg} · {rejectModalOrg.province}</p>
                  </div>
                  <span className="text-[11px] text-slate-600 font-medium">
                    {rejectModalOrg.email}
                  </span>
                </div>

                {/* Mandatory Rejection Reason Textarea */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-800">
                      Rejection Reason <span className="text-rose-600 font-bold">*</span>
                    </label>
                    <span className="text-[11px] text-slate-400">Mandatory</span>
                  </div>

                  {/* Preset quick buttons */}
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {rejectionPresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setRejectionReason(preset);
                          setRejectionError("");
                        }}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition text-left cursor-pointer"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={3}
                    value={rejectionReason}
                    onChange={(e) => {
                      setRejectionReason(e.target.value);
                      if (e.target.value.trim()) setRejectionError("");
                    }}
                    placeholder="Describe specific discrepancies, missing certificates, or compliance issues..."
                    className={`w-full rounded-xl border p-3 text-xs text-slate-800 placeholder-slate-400 outline-none transition focus:bg-white focus:ring-2 ${
                      rejectionError
                        ? "border-rose-400 bg-rose-50/30 focus:ring-rose-100"
                        : "border-slate-300 bg-slate-50/50 focus:border-rose-600 focus:ring-rose-100"
                    }`}
                  />
                  {rejectionError && (
                    <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {rejectionError}
                    </p>
                  )}
                </div>

                {/* Re-application Policy Toggle */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5">
                  <label className="flex items-start gap-2.5 font-semibold text-slate-900 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allowReapply}
                      onChange={(e) => setAllowReapply(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                    />
                    <span>Allow organization to correct documents & re-apply</span>
                  </label>
                  <p className="text-[11px] text-slate-500 pl-6 leading-relaxed">
                    {allowReapply
                      ? "The organization will be notified with instructions to revise their registration documents and submit again for verification."
                      : "The application will be permanently marked as rejected and closed. Re-application with this registration number will be prohibited."}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setRejectModalOrg(null)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReject}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700 transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}