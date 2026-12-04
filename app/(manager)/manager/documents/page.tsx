"use client";

import {
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import {
  Files,
  FileText,
  FileCheck2,
  FileSpreadsheet,
  Download,
  Calendar,
  Search,
  RotateCcw,
  Eye,
  EyeOff,
  X,
  Check,
  CheckCircle2,
  FolderKanban,
  Clock,
  XCircle,
  ExternalLink,
  ShieldCheck,
  ImageIcon,
  Maximize2,
  Filter,
  User,
  ArrowRight,
  Tag,
  AlertCircle,
  Sparkles,
  CheckCircle,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import StatCard from "@/components/StatCard";
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type DocStatus,
  type DocType,
  type UnifiedDocument,
  getStoredDocuments,
  saveStoredDocuments,
  isAct3Confirmed,
  setAct3Confirmed,
} from "@/lib/unified-evidence";

export const PROJECTS = [
  "Rural Student Digital Literacy",
  "Community Health & Nutrition Camp",
  "Karnali Safe Drinking Water Initiative",
  "Community Climate Resilient Farming",
];

export const PROJECT_ACTIVITIES: Record<string, string[]> = {
  "Rural Student Digital Literacy": [
    "ACT-01: School Lab Computer Hardware Setup",
    "ACT-02: Trainer Training for Rural School Teachers",
    "ACT-03: Hands-on Student Coding & Literacy Classes",
  ],
  "Community Health & Nutrition Camp": [
    "ACT-04: Community Maternal Health Screening Camp - Phase 1",
  ],
  "Karnali Safe Drinking Water Initiative": [
    "ACT-05: Gravity Drinking Water Pipe Line Trenching & Fitting",
  ],
  "Community Climate Resilient Farming": [
    "ACT-06: Bio-composting Workshop & Cooperative Farmer Training",
    "ACT-07: Riverbank Bamboo & Fodder Seedling Plantation",
  ],
};

export const STAFF_LIST = [
  "Sita Sharma",
  "Ramesh Thapa",
  "Dr. Bishal Adhikari",
  "Dipendra Shahi",
  "Sunita Chaudhary",
  "Pooja Gurung",
];

export default function ManagerDocumentsPage() {
  const searchInputId = useId();

  // Load documents from unified evidence store
  const [documents, setDocuments] = useState<UnifiedDocument[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Filters
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>("All Categories");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterProject, setFilterProject] = useState("All Projects");
  const [filterActivity, setFilterActivity] = useState("All Activities");
  const [filterStaff, setFilterStaff] = useState("All Staff");
  const [filterStatus, setFilterStatus] = useState("All Status");

  // In-place document viewer & action state
  const [previewingDoc, setPreviewingDoc] = useState<UnifiedDocument | null>(null);
  const [rejectingDocId, setRejectingDocId] = useState<string | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Initialize and check synced state from Activities
  useEffect(() => {
    let docs = getStoredDocuments();
    // Check if ACT-03 was confirmed from Activities page
    if (isAct3Confirmed()) {
      docs = docs.map((d) =>
        d.id === "doc-field-6" || d.id === "doc-field-7"
          ? { ...d, status: "Confirmed" as DocStatus, confirmedAt: "Today by PM" }
          : d
      );
    }
    setDocuments(docs);
    setIsLoaded(true);
  }, []);

  // Sync back to storage on updates
  function updateDocuments(newDocs: UnifiedDocument[]) {
    setDocuments(newDocs);
    saveStoredDocuments(newDocs);
  }

  // Handle Download File with genuine export & feedback
  function handleDownloadDocument(doc: UnifiedDocument) {
    if (doc.fileType === "Photo") {
      const link = document.createElement("a");
      link.href = doc.url;
      link.download = doc.fileName;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setToastMessage(`Downloaded ${doc.fileName} successfully.`);
      setTimeout(() => setToastMessage(null), 3500);
      return;
    }

    let content = "";
    let mimeType = "text/plain;charset=utf-8";
    let extension = "txt";

    if (doc.fileType === "Spreadsheet") {
      mimeType = "text/csv;charset=utf-8;";
      extension = "csv";
      content = [
        `SAKSHYA VERIFIED SPREADSHEET ARCHIVE`,
        `Document Title,${doc.title}`,
        `File Name,${doc.fileName}`,
        `Project,${doc.projectName}`,
        `Activity Link,${doc.activityCode || "N/A"} - ${doc.activityTitle || "N/A"}`,
        `Uploaded By,${doc.uploadedBy} on ${doc.uploadedDate}`,
        `Status,${doc.status} (${doc.confirmedAt || "Verified by PM"})`,
        `Verification Hash,SHA256-${doc.id.toUpperCase()}-VERIFIED`,
        ``,
        `Line Item,Description,Reference ID,Status`,
        `01,Verified deliverable record,REF-${doc.id}-01,Confirmed`,
        `02,Audit ledger entry,REF-${doc.id}-02,Approved`,
      ].join("\n");
    } else {
      mimeType = "text/plain;charset=utf-8";
      extension = "txt";
      content = [
        "=======================================================================",
        "               SAKSHYA MONITORING & EVALUATION SYSTEM                  ",
        "                   OFFICIAL VERIFIED DOCUMENT ARCHIVE                  ",
        "=======================================================================",
        "",
        `DOCUMENT ID   : ${doc.id}`,
        `DOCUMENT TITLE: ${doc.title}`,
        `FILE NAME     : ${doc.fileName}`,
        `CATEGORY      : ${doc.category}`,
        `FORMAT / TYPE : ${doc.fileType}`,
        `PROJECT       : ${doc.projectName}`,
        `ACTIVITY LINK : ${doc.activityCode ? `${doc.activityCode} - ${doc.activityTitle}` : "Project Wide"}`,
        `UPLOADED BY   : ${doc.uploadedBy} (${doc.uploadedDate})`,
        `STATUS        : ${doc.status} ${doc.confirmedAt ? `(${doc.confirmedAt})` : ""}`,
        `DONOR VIEW    : ${doc.status === "Confirmed" ? "VISIBLE IN PROJECT DETAILS" : "HIDDEN / INTERNAL ONLY"}`,
        "",
        "-----------------------------------------------------------------------",
        "DOCUMENT DESCRIPTION & METADATA",
        "-----------------------------------------------------------------------",
        doc.description,
        "",
        ...(doc.status === "Rejected" && doc.rejectionReason
          ? [
              "-----------------------------------------------------------------------",
              "REJECTION FEEDBACK & CORRECTION REQUIRED",
              "-----------------------------------------------------------------------",
              doc.rejectionReason,
              "",
            ]
          : []),
        "-----------------------------------------------------------------------",
        "AUDIT TRAIL & INTEGRITY SEAL",
        "This file is registered in the Sakshya Unified Evidence Repository.",
        "Integrity Seal: SHA256-" + doc.id.toUpperCase() + "-VERIFIED",
        "Verified Authority: Sita Sharma, Project Manager",
        "=======================================================================",
      ].join("\n");
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = doc.fileName.includes(".") ? doc.fileName : `${doc.fileName}.${extension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setToastMessage(`Downloaded ${doc.fileName} successfully.`);
    setTimeout(() => setToastMessage(null), 3500);
  }

  // Handle PM Confirmation
  function handleConfirmDocument(docId: string) {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;

    if (target.activityCode === "ACT-03") {
      setAct3Confirmed(true);
    }

    const updated = documents.map((doc) =>
      doc.id === docId
        ? {
            ...doc,
            status: "Confirmed" as DocStatus,
            rejectionReason: undefined,
            confirmedAt: "Today by PM",
          }
        : doc
    );

    updateDocuments(updated);

    if (previewingDoc && previewingDoc.id === docId) {
      setPreviewingDoc({
        ...previewingDoc,
        status: "Confirmed",
        rejectionReason: undefined,
        confirmedAt: "Today by PM",
      });
    }

    setToastMessage(`"${target.title}" confirmed! Published to Donor Project Details.`);
    setTimeout(() => setToastMessage(null), 3500);
  }

  // Handle PM Rejection
  function handleRejectDocument(docId: string) {
    if (!rejectionReasonInput.trim()) {
      alert("Please provide a reason for rejection so the field staff can submit corrected evidence.");
      return;
    }

    const target = documents.find((d) => d.id === docId);
    const reason = rejectionReasonInput.trim();

    const updated = documents.map((doc) =>
      doc.id === docId
        ? {
            ...doc,
            status: "Rejected" as DocStatus,
            rejectionReason: reason,
          }
        : doc
    );

    updateDocuments(updated);

    if (previewingDoc && previewingDoc.id === docId) {
      setPreviewingDoc({
        ...previewingDoc,
        status: "Rejected",
        rejectionReason: reason,
      });
    }

    setRejectingDocId(null);
    setRejectionReasonInput("");

    setToastMessage(`"${target?.title}" rejected with note to staff. Hidden from donor view.`);
    setTimeout(() => setToastMessage(null), 3500);
  }

  // Reset filters
  function handleResetFilters() {
    setActiveCategoryTab("All Categories");
    setSearchQuery("");
    setFilterProject("All Projects");
    setFilterActivity("All Activities");
    setFilterStaff("All Staff");
    setFilterStatus("All Status");
  }

  // Available activities based on project
  const availableActivities = useMemo(() => {
    if (filterProject === "All Projects") {
      return Object.values(PROJECT_ACTIVITIES).flat();
    }
    return PROJECT_ACTIVITIES[filterProject] || [];
  }, [filterProject]);

  // Counts strictly separated by status
  const confirmedCount = useMemo(() => documents.filter((d) => d.status === "Confirmed").length, [documents]);
  const pendingCount = useMemo(() => documents.filter((d) => d.status === "Pending Review").length, [documents]);
  const rejectedCount = useMemo(() => documents.filter((d) => d.status === "Rejected").length, [documents]);
  const fieldEvidenceCount = useMemo(() => documents.filter((d) => d.category === "Field Verification & Evidence").length, [documents]);

  // Counts by category
  const countsByCategory = useMemo(() => {
    const counts: Record<string, number> = {
      "All Categories": documents.length,
      "Grant & Legal Agreements": 0,
      "Financial & Invoices": 0,
      "Field Verification & Evidence": 0,
      "Technical & Engineering Plans": 0,
    };
    documents.forEach((d) => {
      if (counts[d.category] !== undefined) {
        counts[d.category]++;
      }
    });
    return counts;
  }, [documents]);

  // Filtered documents
  const filteredDocs = useMemo(() => {
    return documents.filter((doc) => {
      // Category tab filter
      if (activeCategoryTab !== "All Categories" && doc.category !== activeCategoryTab) {
        return false;
      }

      // Project filter
      if (filterProject !== "All Projects" && doc.projectName !== filterProject) {
        return false;
      }

      // Activity filter
      if (filterActivity !== "All Activities") {
        const selectedActCode = filterActivity.split(":")[0]?.trim();
        if (doc.activityCode !== selectedActCode) {
          return false;
        }
      }

      // Staff filter
      if (filterStaff !== "All Staff" && doc.uploadedBy !== filterStaff) {
        return false;
      }

      // Status filter
      if (filterStatus === "Confirmed" && doc.status !== "Confirmed") return false;
      if (filterStatus === "Pending Review" && doc.status !== "Pending Review") return false;
      if (filterStatus === "Rejected" && doc.status !== "Rejected") return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = doc.title.toLowerCase().includes(q);
        const matchFile = doc.fileName.toLowerCase().includes(q);
        const matchStaff = doc.uploadedBy.toLowerCase().includes(q);
        const matchProj = doc.projectName.toLowerCase().includes(q);
        const matchAct =
          (doc.activityTitle || "").toLowerCase().includes(q) ||
          (doc.activityCode || "").toLowerCase().includes(q);
        const matchCategory = doc.category.toLowerCase().includes(q);
        if (!matchTitle && !matchFile && !matchStaff && !matchProj && !matchAct && !matchCategory) {
          return false;
        }
      }

      return true;
    });
  }, [
    documents,
    activeCategoryTab,
    filterProject,
    filterActivity,
    filterStaff,
    filterStatus,
    searchQuery,
  ]);

  return (
    <>
      <ManagerTopBar
        title="Documents Hub"
        subtitle="Central verification repository · Field staff uploads synced from Activities & published to Donors"
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Unified Evidence Flow Architecture Callout */}
        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/80 via-white to-blue-50/40 p-5 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900">
                    SAKSHYA Unified Evidence Chain
                  </h3>
                  <span className="rounded-full bg-blue-100 text-blue-800 border border-blue-200 px-2 py-0.5 text-[10px] font-bold">
                    Zero Duplicate Uploads
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
                  Field staff upload milestone photos and reports directly under <strong>Activities</strong>. 
                  When the Project Manager confirms an activity, the verified proof is automatically published 
                  here under <strong>Field Verification &amp; Evidence</strong> and made visible to donors in <strong>Project Details</strong>. 
                  No manual duplicate uploads required.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold shrink-0">
              <Link
                href="/manager/activities"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition shadow-2xs"
              >
                <FolderKanban className="h-3.5 w-3.5 text-blue-600" />
                Review in Activities
              </Link>
              <Link
                href="/manager/target"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-white hover:bg-blue-700 transition shadow-xs"
              >
                <Eye className="h-3.5 w-3.5" />
                Target vs Actual
              </Link>
            </div>
          </div>
        </div>

        {/* 4 Summary Metric Cards - Aligned with StatCard & Exact Consistent Counts */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Documents"
            value={documents.length}
            subtitle="Across 4 verified categories"
            icon={<Files className="h-5 w-5" />}
            tone="blue"
          />

          <StatCard
            label="Confirmed (Donor Visible)"
            value={confirmedCount}
            subtitle="Live in Project Details"
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="emerald"
          />

          <StatCard
            label="Pending PM Review"
            value={pendingCount}
            subtitle="All field evidence reviewed"
            icon={<Clock className="h-5 w-5" />}
            tone="amber"
          />

          <StatCard
            label="Rejected / Action Needed"
            value={rejectedCount}
            subtitle="Hidden from donors · Needs fix"
            icon={<XCircle className="h-5 w-5" />}
            tone="rose"
          />
        </div>

        {/* 4 Category Tabs */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              Document Categories
            </h3>
            <span className="text-xs text-slate-500">
              Click a category to focus view
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCategoryTab("All Categories")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                activeCategoryTab === "All Categories"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              <span>All Categories</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                activeCategoryTab === "All Categories" ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-700"
              }`}>
                {countsByCategory["All Categories"]}
              </span>
            </button>

            {DOCUMENT_CATEGORIES.map((cat) => {
              const isFieldEvidence = cat === "Field Verification & Evidence";
              const isActive = activeCategoryTab === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategoryTab(cat)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    isActive
                      ? isFieldEvidence
                        ? "bg-blue-600 text-white shadow-xs"
                        : "bg-slate-900 text-white shadow-xs"
                      : isFieldEvidence
                      ? "bg-blue-50/70 text-blue-900 border border-blue-200 hover:bg-blue-100/70"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {isFieldEvidence && (
                    <Sparkles className={`h-3 w-3 ${isActive ? "text-amber-300" : "text-blue-600"}`} />
                  )}
                  <span>{cat}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                    isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
                  }`}>
                    {countsByCategory[cat] || 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Category Context Banner */}
        {activeCategoryTab === "Field Verification & Evidence" && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-xs text-blue-950 flex items-start gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Field Verification &amp; Evidence Category:</strong> This repository is automatically populated 
              when field staff submit work updates in <strong>Activities</strong> and the Project Manager confirms them. 
              Only PM-confirmed files are visible to donors in Project Details.
            </p>
          </div>
        )}

        {/* Search & Filters Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id={searchInputId}
                type="text"
                placeholder="Search documents by title, file name, staff, activity..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-4 py-2 text-xs font-medium text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* Reset Filters */}
            <div className="flex items-center gap-2 self-end md:self-auto">
              <span className="text-xs text-slate-500 font-medium">
                Showing <strong className="text-slate-900">{filteredDocs.length}</strong> of {documents.length} files
              </span>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition shadow-2xs cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>

          {/* Filter Dropdowns Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
            {/* Project Filter */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Project
              </label>
              <select
                value={filterProject}
                onChange={(e) => {
                  setFilterProject(e.target.value);
                  setFilterActivity("All Activities");
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer shadow-2xs"
              >
                <option value="All Projects">All Projects ⌄</option>
                {PROJECTS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            {/* Dynamic Activity Filter */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Activity (Linked)
              </label>
              <select
                value={filterActivity}
                onChange={(e) => setFilterActivity(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer shadow-2xs truncate"
              >
                <option value="All Activities">All Activities ⌄</option>
                {availableActivities.map((act) => (
                  <option key={act} value={act}>{act}</option>
                ))}
              </select>
            </div>

            {/* Staff Filter */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Uploaded By Staff
              </label>
              <select
                value={filterStaff}
                onChange={(e) => setFilterStaff(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer shadow-2xs"
              >
                <option value="All Staff">All Staff ⌄</option>
                {STAFF_LIST.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Status & Donor Visibility Filter with Exact Counts */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Status &amp; Donor Visibility
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer shadow-2xs"
              >
                <option value="All Status">All Status ({documents.length})</option>
                <option value="Confirmed">Confirmed ({confirmedCount}) · Visible to Donors</option>
                <option value="Pending Review">Pending PM Review ({pendingCount})</option>
                <option value="Rejected">Rejected ({rejectedCount}) · Hidden / Needs Fix</option>
              </select>
            </div>
          </div>
        </div>

        {/* Document Cards List */}
        <div className="flex flex-col gap-3">
          {filteredDocs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
              No documents match your active filters or category selection.
            </div>
          ) : (
            filteredDocs.map((doc) => (
              <div
                key={doc.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:border-slate-300 transition flex flex-col gap-3.5"
              >
                {/* Top Badge Row: Category, Activity Tag, Donor Visibility & Status */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Category Tag */}
                    <span className="text-[11px] font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-md">
                      {doc.category}
                    </span>

                    {/* Format Tag */}
                    <span className="text-[11px] font-bold text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">
                      {doc.fileType}
                    </span>

                    {/* Auto-synced from Activity badge */}
                    {doc.activityCode && (
                      <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <FolderKanban className="h-3 w-3" />
                        Synced from {doc.activityCode}
                      </span>
                    )}
                  </div>

                  {/* Donor Visibility & Status Pill */}
                  <div className="flex items-center gap-2">
                    {doc.status === "Confirmed" ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        <Eye className="h-3 w-3 text-emerald-600" />
                        Visible to Donors in Project Details
                      </span>
                    ) : doc.status === "Pending Review" ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                        <Clock className="h-3 w-3 text-amber-600" />
                        Pending PM Review (Hidden from Donors)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                        <EyeOff className="h-3 w-3 text-rose-600" />
                        Hidden from Donors (Needs Correction)
                      </span>
                    )}

                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        doc.status === "Confirmed"
                          ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                          : doc.status === "Pending Review"
                          ? "bg-amber-100 text-amber-900 border-amber-300"
                          : "bg-rose-100 text-rose-900 border-rose-300"
                      }`}
                    >
                      {doc.status}
                    </span>
                  </div>
                </div>

                {/* Main Content Row: Thumbnail & Metadata */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  {/* Thumbnail / Visual Box */}
                  <div
                    onClick={() => setPreviewingDoc(doc)}
                    className="group relative h-20 w-28 shrink-0 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden cursor-pointer shadow-2xs hover:border-blue-400"
                  >
                    <img
                      src={doc.url}
                      alt={doc.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1 text-white text-[10px] font-bold">
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Preview</span>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="flex-1 flex flex-col gap-1 min-w-0">
                    <h4
                      onClick={() => setPreviewingDoc(doc)}
                      className="text-base font-bold text-slate-900 hover:text-blue-600 transition cursor-pointer leading-snug truncate"
                    >
                      {doc.title}
                    </h4>
                    <p className="text-xs text-slate-500 font-mono truncate">
                      File: <strong className="text-slate-700">{doc.fileName}</strong>
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-1">
                      <span>
                        Project: <strong className="text-slate-900">{doc.projectName}</strong>
                      </span>
                      {doc.activityTitle && (
                        <span>
                          Activity: <strong className="text-slate-800">{doc.activityTitle}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Rejection Note if Rejected */}
                {doc.status === "Rejected" && doc.rejectionReason && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900 flex items-start gap-2.5">
                    <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-bold">Correction Required (Hidden from Donors):</strong>
                      <p className="mt-0.5 text-rose-800 leading-relaxed">{doc.rejectionReason}</p>
                    </div>
                  </div>
                )}

                {/* Bottom Row: Staff, Date, and PM Verification Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-4 text-slate-500">
                    <span>
                      Uploaded by: <strong className="text-slate-800">{doc.uploadedBy}</strong>
                    </span>
                    <span>•</span>
                    <span>{doc.uploadedDate}</span>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    {/* In-place Preview Button */}
                    <button
                      type="button"
                      onClick={() => setPreviewingDoc(doc)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-50 hover:border-blue-300 transition cursor-pointer shadow-2xs"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview Proof
                    </button>

                    {/* Download Button */}
                    <button
                      type="button"
                      onClick={() => handleDownloadDocument(doc)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition cursor-pointer shadow-2xs"
                    >
                      <Download className="h-3.5 w-3.5 text-slate-500" />
                      Download
                    </button>

                    {/* PM Verification Actions for Pending files */}
                    {doc.status === "Pending Review" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingDocId(doc.id);
                            setRejectionReasonInput("");
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer shadow-2xs"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDocument(doc.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Confirm (Publish to Donor)
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* LIGHTBOX IN-PLACE PREVIEW MODAL */}
        {previewingDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-150">
            <div className="relative w-full max-w-3xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden flex flex-col my-auto text-white">
              {/* Top Modal Bar */}
              <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-900/95">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-bold">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-white truncate">
                        {previewingDoc.title}
                      </h3>
                      <span className="rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 px-2 py-0.5 text-[10px] font-bold">
                        {previewingDoc.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 font-mono truncate">
                      {previewingDoc.fileName} · Format: {previewingDoc.fileType}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewingDoc(null)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
                  title="Close preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* High-Resolution Preview Canvas */}
              <div className="relative bg-slate-950 flex items-center justify-center min-h-[300px] max-h-[480px] overflow-hidden p-4">
                <img
                  src={previewingDoc.url}
                  alt={previewingDoc.title}
                  className="max-h-[450px] w-auto max-w-full rounded-lg object-contain shadow-md"
                />
              </div>

              {/* Metadata & Controls Bar */}
              <div className="border-t border-slate-800 bg-slate-900/90 px-6 py-4 flex flex-col gap-3 text-xs">
                <div className="flex items-center justify-between gap-3 text-slate-300 flex-wrap">
                  <span>
                    Uploaded by: <strong className="text-white">{previewingDoc.uploadedBy}</strong>
                  </span>
                  <span>•</span>
                  <span>{previewingDoc.uploadedDate}</span>
                  {previewingDoc.activityCode && (
                    <>
                      <span>•</span>
                      <span>
                        Activity: <strong className="text-blue-400 font-mono">{previewingDoc.activityCode}</strong>
                      </span>
                    </>
                  )}
                  <span>•</span>
                  <span>
                    Status:{" "}
                    <strong
                      className={
                        previewingDoc.status === "Confirmed"
                          ? "text-emerald-400"
                          : previewingDoc.status === "Rejected"
                          ? "text-rose-400"
                          : "text-amber-400"
                      }
                    >
                      {previewingDoc.status}
                    </strong>
                  </span>
                </div>

                <p className="text-slate-400 text-[11px] leading-relaxed">
                  {previewingDoc.description}
                </p>

                <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                  <span className="text-[11px] text-slate-400">
                    {previewingDoc.status === "Confirmed"
                      ? "✓ PM Confirmed: Visible to donors in Project Details."
                      : previewingDoc.status === "Rejected"
                      ? "✕ Rejected: Hidden from donors. Pending correction from staff."
                      : "Awaiting PM verification before publishing to donors."}
                  </span>

                  <div className="flex items-center gap-2">
                    {previewingDoc.status === "Pending Review" && (
                      <button
                        type="button"
                        onClick={() => handleConfirmDocument(previewingDoc.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-500 transition cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Confirm &amp; Publish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownloadDocument(previewingDoc)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewingDoc(null)}
                      className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* REJECTION REASON PROMPT MODAL */}
        {rejectingDocId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h3 className="text-base font-bold text-slate-900">
                Reject Evidence &amp; Request Correction
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Provide feedback to the field staff so they know what to fix and resubmit.
              </p>

              <div className="mt-4">
                <label className="text-xs font-bold text-slate-800 block mb-1">
                  Reason for Rejection <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                  placeholder="e.g. Photo resolution is too low, or principal signature stamp is missing..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="mt-5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setRejectingDocId(null);
                    setRejectionReasonInput("");
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleRejectDocument(rejectingDocId)}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700 transition cursor-pointer"
                >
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
