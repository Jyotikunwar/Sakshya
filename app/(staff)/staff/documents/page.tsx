"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Files,
  CheckCircle2,
  Clock,
  AlertCircle,
  Download,
  Eye,
  FileText,
  ImageIcon,
  Filter,
  X,
  RotateCcw,
  MessageSquare,
  ChevronRight,
  Info,
} from "lucide-react";
import StaffTopBar from "@/components/Staff/StaffTopBar";
import StatCard from "@/components/StatCard";
import {
  getStaffDocuments,
  type StaffDocumentItem,
} from "@/app/actions/staff/documents";

type DocumentItem = StaffDocumentItem;

export default function StaffDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [selectedType, setSelectedType] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await getStaffDocuments();
      if (cancelled) return;
      if (!result.ok) {
        setLoadError(result.error);
        setIsLoaded(true);
        return;
      }
      setDocuments(result.data.documents);
      setIsLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Documents come from the server action, newest first.
  const allDocuments: DocumentItem[] = documents;

  // Counts
  const counts = {
    total: allDocuments.length,
    confirmed: allDocuments.filter((d) => d.status === "Confirmed").length,
    pending: allDocuments.filter((d) => d.status === "Pending Review").length,
    rejected: allDocuments.filter((d) => d.status === "Rejected").length,
  };

  const filteredDocs = useMemo(() => {
    return allDocuments.filter((doc) => {
      const matchStatus =
        selectedStatus === "All" || doc.status === selectedStatus;
      const matchType = selectedType === "All" || doc.fileType === selectedType;
      const matchSearch =
        !searchQuery ||
        doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.activityCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.activityTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.caption.toLowerCase().includes(searchQuery.toLowerCase());
      return matchStatus && matchType && matchSearch;
    });
  }, [allDocuments, selectedStatus, selectedType, searchQuery]);

  function handleDownload(doc: DocumentItem) {
    const link = document.createElement("a");
    link.href = doc.url;
    link.download = doc.fileName;
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function getPmReviewNote(doc: DocumentItem) {
    if (doc.status === "Rejected") {
      return {
        text:
          doc.rejectionReason ||
          "PM requested updated verification evidence. Please re-upload from the activity.",
        isCorrection: true,
      };
    }
    if (doc.status === "Pending Review") {
      return {
        text: `Submitted and awaiting verification from ${doc.projectManager}.`,
        isCorrection: false,
      };
    }
    return {
      text: `Verified by ${doc.projectManager} and synced to Documents Hub.`,
      isCorrection: false,
    };
  }

  if (loadError) {
    return (
      <div className="flex flex-col min-h-screen bg-slate-50">
        <StaffTopBar
          title="My Uploaded Evidence & Documents"
          subtitle="Your field evidence"
        />
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-bold text-slate-900">{loadError}</p>
          </div>
        </main>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="flex flex-col min-h-screen bg-slate-50">
        <StaffTopBar
          title="My Uploaded Evidence & Documents"
          subtitle="Field photos, attendance sheets, and reports"
        />
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-4">
          <div className="h-24 w-full animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <StaffTopBar
        title="My Uploaded Evidence & Documents"
        subtitle="Track verification status, PM review notes, and download files uploaded from your activities."
        onSearch={(q) => setSearchQuery(q)}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* KPI Stat Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Uploads"
            value={counts.total}
            subtitle="Field documents & photos"
            icon={<Files className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="PM Confirmed"
            value={counts.confirmed}
            subtitle="Verified & donor-visible"
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Pending Review"
            value={counts.pending}
            subtitle="Awaiting PM sign-off"
            icon={<Clock className="h-5 w-5" />}
            tone="purple"
          />
          <StatCard
            label="Needs Correction"
            value={counts.rejected}
            subtitle={counts.rejected > 0 ? "Requires re-upload" : "Zero rejected"}
            icon={<AlertCircle className="h-5 w-5" />}
            tone={counts.rejected > 0 ? "rose" : "slate"}
          />
        </div>

        {/* Auto-sync Guidance Note */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-950">
          <div className="flex items-center gap-2.5">
            <Info className="h-4 w-4 text-emerald-600 shrink-0" />
            <p className="font-medium">
              Evidence uploaded in <strong className="font-bold">My Activities</strong> automatically syncs here — no need to upload files twice.
            </p>
          </div>
          <Link
            href="/staff/activities"
            className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-800 hover:underline shrink-0"
          >
            <span>Go to My Activities</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Filter Toolbar: Compact Segmented Control & File Type Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          {/* Compact Segmented Control (no repeated count badges) */}
          <div
            role="tablist"
            aria-label="Filter evidence by verification status"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1"
          >
            {[
              { id: "All", label: "All Evidence" },
              { id: "Confirmed", label: "Confirmed" },
              { id: "Pending Review", label: "Pending Review" },
              { id: "Rejected", label: "Needs Correction" },
            ].map((tab) => {
              const active = selectedStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedStatus(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-white text-slate-900 shadow-xs font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* File Type Filter */}
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <Filter className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="All">All File Types</option>
              <option value="Photo">Photos</option>
              <option value="Attendance Sheet">Attendance Sheets</option>
              <option value="PDF Document">PDF Documents</option>
              <option value="Voucher / Bill">Vouchers / Bills</option>
              <option value="Spreadsheet">Spreadsheets</option>
            </select>
          </div>
        </div>

        {/* Documents Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDocs.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
              <Files className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">No evidence files found.</p>
              <p className="text-xs text-slate-400 mt-1">
                Try resetting the status or file type filter.
              </p>
            </div>
          ) : (
            filteredDocs.map((doc) => {
              const isRejected = doc.status === "Rejected";
              const isConfirmed = doc.status === "Confirmed";
              const isPending = doc.status === "Pending Review";
              const pmNote = getPmReviewNote(doc);

              return (
                <article
                  key={doc.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition hover:shadow-md space-y-4 ${
                    isRejected
                      ? "border-rose-300 ring-1 ring-rose-100"
                      : isPending
                      ? "border-purple-200"
                      : isConfirmed
                      ? "border-emerald-200/80"
                      : "border-slate-200/80"
                  }`}
                >
                  <div className="space-y-3">
                    {/* Top Row: Activity ID · Project Name + Status Badge */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 min-w-0">
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                          {doc.activityCode}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="truncate font-semibold text-slate-700">
                          {doc.projectName}
                        </span>
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border shrink-0 ${
                          isConfirmed
                            ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                            : isRejected
                            ? "bg-rose-100 text-rose-800 border-rose-200"
                            : "bg-purple-100 text-purple-800 border-purple-200"
                        }`}
                      >
                        {isRejected ? "Needs Correction" : doc.status}
                      </span>
                    </div>

                    {/* Image / Document Preview Box */}
                    {doc.fileType === "Photo" ? (
                      <div
                        onClick={() => setPreviewDoc(doc)}
                        className="relative h-36 w-full overflow-hidden rounded-xl bg-slate-100 cursor-pointer group"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={doc.url}
                          alt={doc.title}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold gap-1.5">
                          <Eye className="h-4 w-4" />
                          <span>Preview Photo</span>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => setPreviewDoc(doc)}
                        className="flex h-36 w-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 text-center cursor-pointer hover:bg-slate-100 transition"
                      >
                        <FileText className="h-9 w-9 text-blue-600 mb-1.5" />
                        <span className="text-xs font-bold text-slate-800 truncate max-w-full">
                          {doc.fileName}
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          {doc.fileType} · Click to preview
                        </span>
                      </div>
                    )}

                    {/* File Title, File Name, Upload Date & Activity Title */}
                    <div className="space-y-1.5">
                      <h4 className="text-sm font-bold text-slate-900 leading-snug line-clamp-1">
                        {doc.title}
                      </h4>

                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        {doc.fileType === "Photo" ? (
                          <ImageIcon className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                        )}
                        <span className="truncate">{doc.fileName}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 font-medium">
                        <span>Uploaded {doc.uploadedAt}</span>
                        <span className="text-slate-300">·</span>
                        <span>{doc.fileType}</span>
                      </div>

                      <p className="text-[11px] text-slate-500 line-clamp-1">
                        Activity: <span className="font-semibold text-slate-700">{doc.activityTitle}</span>
                      </p>
                    </div>

                    {/* PM Review Note */}
                    <div
                      className={`rounded-xl border px-3 py-2.5 text-xs ${
                        pmNote.isCorrection
                          ? "border-rose-200 bg-rose-50/80 text-rose-900"
                          : "border-slate-200/80 bg-slate-50/80 text-slate-700"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-0.5">
                        {pmNote.isCorrection ? (
                          <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                        ) : (
                          <MessageSquare className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        )}
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wide ${
                            pmNote.isCorrection ? "text-rose-700" : "text-slate-500"
                          }`}
                        >
                          {pmNote.isCorrection ? "PM Review Note" : `PM Review (${doc.projectManager})`}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium leading-relaxed">
                        {pmNote.text}
                      </p>
                    </div>
                  </div>

                  {/* Footer: View/Download + One Clear Status-Based Action */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(doc)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>Download</span>
                      </button>
                    </div>

                    {isRejected ? (
                      <Link
                        href={`/staff/activities?code=${doc.activityCode}&submit=true`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 transition shadow-2xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Fix & Resubmit</span>
                      </Link>
                    ) : isPending ? (
                      <Link
                        href={`/staff/activities?code=${doc.activityCode}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-bold text-purple-800 hover:bg-purple-100 transition"
                      >
                        <Clock className="h-3.5 w-3.5 text-purple-600" />
                        <span>Awaiting PM</span>
                      </Link>
                    ) : (
                      <Link
                        href={`/staff/activities?code=${doc.activityCode}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        <span>
                          {doc.activityStatus === "Completed"
                            ? "View Verified Activity"
                            : "View Activity"}
                        </span>
                      </Link>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </main>

      {/* In-place Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    {previewDoc.activityCode}
                  </span>
                  <h4 className="text-base font-bold">{previewDoc.title}</h4>
                </div>
                <p className="text-xs text-slate-400 font-medium mt-0.5">
                  {previewDoc.fileName} • {previewDoc.fileType} • Uploaded {previewDoc.uploadedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-hidden rounded-xl bg-slate-950 flex items-center justify-center p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewDoc.url}
                alt={previewDoc.title}
                className="max-h-[55vh] w-auto max-w-full rounded-lg object-contain shadow-lg"
              />
            </div>

            {previewDoc.status === "Rejected" && previewDoc.rejectionReason && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
                <span className="font-bold text-rose-300">PM Review Note: </span>
                {previewDoc.rejectionReason}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
              <div className="text-xs text-slate-300 font-medium max-w-md">
                <p>{previewDoc.caption}</p>
                <p className="text-slate-500 text-[11px] mt-0.5">
                  Linked to {previewDoc.activityCode} ({previewDoc.projectName})
                </p>
              </div>
              <div className="flex items-center gap-2">
                {previewDoc.status === "Rejected" && (
                  <Link
                    href={`/staff/activities?code=${previewDoc.activityCode}&submit=true`}
                    onClick={() => setPreviewDoc(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500 shadow-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Fix & Resubmit</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer shadow-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download File</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
