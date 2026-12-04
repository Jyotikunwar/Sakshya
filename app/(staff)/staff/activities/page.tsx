"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ListTodo,
  Clock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Upload,
  FileText,
  ImageIcon,
  Plus,
  Filter,
  Eye,
  X,
  MapPin,
  Sparkles,
  ShieldCheck,
  Check,
  Download,
  RotateCcw,
  MessageSquare,
  ChevronRight,
  Info,
} from "lucide-react";
import StaffTopBar from "@/components/Staff/StaffTopBar";
import StatCard from "@/components/StatCard";
import {
  getStaffActivities,
  saveStaffActivities,
  type StaffActivity,
  type StaffEvidence,
  type StaffWorkUpdate,
  type StaffTaskStatus,
} from "@/lib/staff-data";
import {
  createOrUpsertStaffNotification,
  syncActivitiesWithNotificationBackend,
} from "@/lib/staff-notifications-client";
import {
  getStoredDocuments,
  saveStoredDocuments,
  type UnifiedDocument,
} from "@/lib/unified-evidence";

function StaffActivitiesContent() {
  const searchParams = useSearchParams();
  const initialCode = searchParams?.get("code");
  const initialSubmit = searchParams?.get("submit") === "true";

  const [activities, setActivities] = useState<StaffActivity[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [selectedProject, setSelectedProject] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modals state
  const [activeActivity, setActiveActivity] = useState<StaffActivity | null>(null);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [previewEvidence, setPreviewEvidence] = useState<StaffEvidence | null>(null);

  // Form state for submission
  const [actualIncrement, setActualIncrement] = useState<number>(0);
  const [submissionNote, setSubmissionNote] = useState<string>("");
  const [stagedFiles, setStagedFiles] = useState<
    Array<{
      id: string;
      title: string;
      fileName: string;
      fileType: StaffEvidence["fileType"];
      url: string;
      caption: string;
      location: string;
    }>
  >([]);
  const [newFileTitle, setNewFileTitle] = useState("");
  const [newFileType, setNewFileType] = useState<StaffEvidence["fileType"]>("Photo");
  const [newFileCaption, setNewFileCaption] = useState("");
  const [newFileLocation, setNewFileLocation] = useState("Bidur, Nuwakot");
  const [newFileUrl, setNewFileUrl] = useState("");
  const [newFileName, setNewFileName] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    function load() {
      const data = getStaffActivities();
      setActivities(data);

      if (initialCode) {
        const found = data.find((a) => a.code.toLowerCase() === initialCode.toLowerCase());
        if (found) {
          setActiveActivity(found);
          if (initialSubmit || found.status === "Needs Correction") {
            openSubmitModal(found);
          } else {
            setIsDetailsModalOpen(true);
          }
        }
      }
    }
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [initialCode, initialSubmit]);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  }

  // Filter activities
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      const matchStatus =
        selectedStatus === "All" || act.status === selectedStatus;
      const matchProject =
        selectedProject === "All" || act.projectName === selectedProject;
      const matchSearch =
        !searchQuery ||
        act.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        act.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        act.targetIndicator.toLowerCase().includes(searchQuery.toLowerCase()) ||
        act.location.toLowerCase().includes(searchQuery.toLowerCase());
      return matchStatus && matchProject && matchSearch;
    });
  }, [activities, selectedStatus, selectedProject, searchQuery]);

  // Counts
  const counts = {
    total: activities.length,
    inProgress: activities.filter((a) => a.status === "In Progress").length,
    pendingReview: activities.filter((a) => a.status === "Pending Review").length,
    needsCorrection: activities.filter((a) => a.status === "Needs Correction").length,
    completed: activities.filter((a) => a.status === "Completed").length,
  };

  const projectList = Array.from(new Set(activities.map((a) => a.projectName)));

  function getEvidenceSummary(evidenceFiles: StaffEvidence[]) {
    if (evidenceFiles.length === 0) {
      return { label: "Not Uploaded", badgeCls: "bg-slate-100 text-slate-600 border-slate-200" };
    }
    if (evidenceFiles.some((ev) => ev.status === "Rejected")) {
      return { label: "Rejected / Action Required", badgeCls: "bg-rose-100 text-rose-700 border-rose-200" };
    }
    if (evidenceFiles.some((ev) => ev.status === "Pending Review")) {
      return { label: "Pending Review", badgeCls: "bg-purple-100 text-purple-700 border-purple-200" };
    }
    return { label: "Confirmed", badgeCls: "bg-emerald-100 text-emerald-800 border-emerald-200" };
  }

  function getLatestPmNote(act: StaffActivity): { text: string; date?: string; isCorrection: boolean } {
    if (act.correctionNote) {
      const corrHist = [...act.history]
        .reverse()
        .find((h) => h.title.toLowerCase().includes("correction"));
      return {
        text: act.correctionNote,
        date: corrHist?.date,
        isCorrection: true,
      };
    }

    if (act.status === "Pending Review") {
      return {
        text: `Submitted update is awaiting review by ${act.projectManager}.`,
        date: act.workUpdates[0]?.date,
        isCorrection: false,
      };
    }

    const pmEntries = act.history.filter(
      (h) =>
        h.title.includes("PM") ||
        h.title.includes("Approved") ||
        h.title.includes("Verified") ||
        h.title.includes("Assigned") ||
        h.description.includes("PM")
    );
    const latestPm = pmEntries.length > 0 ? pmEntries[pmEntries.length - 1] : null;
    if (latestPm) {
      return {
        text: latestPm.description,
        date: latestPm.date,
        isCorrection: false,
      };
    }

    return {
      text: `Assigned by ${act.projectManager}.`,
      isCorrection: false,
    };
  }

  function openSubmitModal(act: StaffActivity) {
    setActiveActivity(act);
    setActualIncrement(0);
    setSubmissionNote(
      act.status === "Needs Correction"
        ? "Revised submission addressing PM remarks: uploaded updated and clear verification evidence."
        : ""
    );
    setStagedFiles([]);
    setNewFileTitle("");
    setNewFileCaption("");
    setNewFileUrl("");
    setNewFileName("");
    setNewFileLocation(act.location || "Bidur, Nuwakot");
    setIsSubmitModalOpen(true);
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setNewFileName(file.name);
    if (!newFileTitle) {
      setNewFileTitle(file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " "));
    }

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        setNewFileUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      // PDF or Doc mock url
      setNewFileUrl("https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80");
    }
  }

  function addPresetProof(presetType: "photo" | "roster" | "voucher") {
    if (presetType === "photo") {
      setNewFileTitle("Student Practical Lab Session Photo");
      setNewFileName("Lab_Classroom_Verification.jpg");
      setNewFileType("Photo");
      setNewFileUrl("https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=900&q=80");
      setNewFileCaption("Grade-8 students practicing spreadsheets in digital laboratory.");
    } else if (presetType === "roster") {
      setNewFileTitle("Signed Participant Attendance Roster");
      setNewFileName("Signed_Attendance_Roster.pdf");
      setNewFileType("Attendance Sheet");
      setNewFileUrl("https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80");
      setNewFileCaption("Official attendance ledger certified by local school headmaster.");
    } else {
      setNewFileTitle("Local School Handover & Stamp Note");
      setNewFileName("School_Handover_Stamped.pdf");
      setNewFileType("Voucher / Bill");
      setNewFileUrl("https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=900&q=80");
      setNewFileCaption("Official acknowledgment certificate with official school rubber stamp.");
    }
  }

  function handleStageFile() {
    if (!newFileTitle || !newFileUrl) {
      alert("Please provide an evidence title and select a file or preset.");
      return;
    }

    const item = {
      id: `staged-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: newFileTitle,
      fileName: newFileName || `${newFileTitle.toLowerCase().replace(/\s+/g, "_")}.jpg`,
      fileType: newFileType,
      url: newFileUrl,
      caption: newFileCaption || newFileTitle,
      location: newFileLocation,
    };

    setStagedFiles([...stagedFiles, item]);
    setNewFileTitle("");
    setNewFileName("");
    setNewFileUrl("");
    setNewFileCaption("");
  }

  function handleRemoveStaged(id: string) {
    setStagedFiles(stagedFiles.filter((f) => f.id !== id));
  }

  function handleSubmitForReview(e: React.FormEvent) {
    e.preventDefault();
    if (!activeActivity) return;

    if (!submissionNote && stagedFiles.length === 0 && actualIncrement === 0) {
      alert("Please provide at least a progress note, an actual result increment, or upload evidence.");
      return;
    }

    const nowStr = "Today at " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const todayDate = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

    // New evidence items
    const createdEvidenceList: StaffEvidence[] = stagedFiles.map((sf) => ({
      id: `ev-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: sf.title,
      fileName: sf.fileName,
      fileType: sf.fileType,
      url: sf.url,
      caption: sf.caption,
      uploadedAt: nowStr,
      location: sf.location,
      status: "Pending Review",
    }));

    // New work update
    const newWorkUpdate: StaffWorkUpdate = {
      id: `w-${Date.now()}`,
      date: nowStr,
      note: submissionNote || "Field progress update submitted with verification evidence.",
      submittedBy: "Ramesh Thapa",
      resultIncrement: actualIncrement > 0 ? actualIncrement : undefined,
      status: "Pending Review",
    };

    // Calculate new actual
    const updatedActual = activeActivity.currentActual + (actualIncrement > 0 ? actualIncrement : 0);

    // Update Activity
    const updatedActivities = activities.map((act) => {
      if (act.id !== activeActivity.id) return act;
      return {
        ...act,
        status: "Pending Review" as StaffTaskStatus,
        currentActual: updatedActual,
        correctionNote: undefined, // Cleared on resubmission
        workUpdates: [newWorkUpdate, ...act.workUpdates],
        evidenceFiles: [...createdEvidenceList, ...act.evidenceFiles],
        history: [
          {
            id: `h-${Date.now()}`,
            date: todayDate,
            title: act.status === "Needs Correction" ? "Re-submitted after Correction" : "Submitted for PM Review",
            description: `Ramesh Thapa submitted ${actualIncrement > 0 ? `+${actualIncrement} ${act.unit} ` : ""}with ${createdEvidenceList.length} evidence file(s).`,
          },
          ...act.history,
        ],
      };
    });

    setActivities(updatedActivities);
    saveStaffActivities(updatedActivities);

    // Also auto-sync uploaded documents to the unified evidence store so they appear in Documents Hub!
    try {
      const existingDocs = getStoredDocuments();
      const newUnifiedDocs: UnifiedDocument[] = createdEvidenceList.map((ce) => ({
        id: ce.id,
        title: ce.title,
        fileName: ce.fileName,
        fileType: ce.fileType,
        category: "Field Verification & Evidence",
        url: ce.url,
        projectName: activeActivity.projectName,
        activityCode: activeActivity.code,
        activityTitle: activeActivity.title,
        uploadedBy: "Ramesh Thapa (Field Staff)",
        uploadedDate: todayDate,
        status: "Pending Review",
        description: ce.caption,
        autoSyncedFromActivity: true,
      }));
      saveStoredDocuments([...newUnifiedDocs, ...existingDocs]);
    } catch (err) {
      console.error("Failed to sync unified documents", err);
    }

    // Upsert deduplicated staff notification & sync updated activities with backend
    const wasCorrection = activeActivity.status === "Needs Correction";
    void syncActivitiesWithNotificationBackend(updatedActivities).then(() =>
      createOrUpsertStaffNotification({
        title: wasCorrection ? "Corrected Update Resubmitted" : "Update Submitted for Review",
        message: `Your ${wasCorrection ? "revised " : ""}submission for ${activeActivity.code} (${activeActivity.title}${actualIncrement > 0 ? `, +${actualIncrement} ${activeActivity.unit}` : ""}${createdEvidenceList.length > 0 ? `, ${createdEvidenceList.length} file(s)` : ""}) was sent to PM ${activeActivity.projectManager} for review.`,
        timestamp: "Just now",
        type: "task",
        read: false,
        activityCode: activeActivity.code,
        activityTitle: activeActivity.title,
        projectName: activeActivity.projectName,
        actionUrl: `/staff/activities?code=${activeActivity.code}`,
        dedupeKey: `submission:${activeActivity.code}`,
      })
    );

    setIsSubmitModalOpen(false);
    showToast(`Success! ${activeActivity.code} update and ${createdEvidenceList.length} evidence file(s) submitted for PM review.`);
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <StaffTopBar
        title="My Activities & Field Tasks"
        subtitle="Review assigned tasks, record actual results, and submit verified photo/document evidence."
        onSearch={(q) => setSearchQuery(q)}
      />

      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        {/* Toast notification */}
        {toastMessage && (
          <div className="fixed top-24 right-6 z-50 flex items-center gap-2.5 rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white shadow-xl animate-bounce">
            <Check className="h-4 w-4" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* 4 Summary StatCards */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard
            label="Total Assigned"
            value={counts.total}
            subtitle="All allocated tasks"
            icon={<ListTodo className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="In Progress"
            value={counts.inProgress}
            subtitle="Field work underway"
            icon={<Clock className="h-5 w-5" />}
            tone="amber"
          />
          <StatCard
            label="Pending Review"
            value={counts.pendingReview}
            subtitle="Submitted to PM"
            icon={<Sparkles className="h-5 w-5" />}
            tone="purple"
          />
          <StatCard
            label="Needs Correction"
            value={counts.needsCorrection}
            subtitle={counts.needsCorrection > 0 ? "Action required" : "Zero defects"}
            icon={<AlertCircle className="h-5 w-5" />}
            tone={counts.needsCorrection > 0 ? "rose" : "slate"}
          />
        </div>

        {/* Filter Tabs (Compact Segmented Control) & Project Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          {/* Compact Segmented Control */}
          <div
            role="tablist"
            aria-label="Filter activities by status"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1"
          >
            {[
              { id: "All", label: "All Tasks" },
              { id: "In Progress", label: "In Progress" },
              { id: "Pending Review", label: "Pending Review" },
              { id: "Needs Correction", label: "Needs Correction" },
              { id: "Completed", label: "Completed" },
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

          {/* Project Dropdown */}
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <Filter className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="All">All Assigned Projects</option>
              {projectList.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Activities List */}
        <div className="space-y-4">
          {filteredActivities.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
              <ListTodo className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">No activities match your filters.</p>
              <p className="text-xs text-slate-400 mt-1">Try switching status tabs or clearing search query.</p>
            </div>
          ) : (
            filteredActivities.map((act) => {
              const rawPercent =
                act.targetValue > 0
                  ? Math.round((act.currentActual / act.targetValue) * 100)
                  : 0;
              const barPercent = Math.min(100, rawPercent);

              const isRejected = act.status === "Needs Correction";
              const isPending = act.status === "Pending Review";
              const isCompleted = act.status === "Completed";

              const evidenceSummary = getEvidenceSummary(act.evidenceFiles);
              const pmNote = getLatestPmNote(act);

              return (
                <article
                  key={act.id}
                  className={`rounded-2xl border bg-white p-5 sm:p-6 shadow-xs transition hover:shadow-md space-y-4 ${
                    isRejected
                      ? "border-rose-300 ring-1 ring-rose-100"
                      : isPending
                      ? "border-purple-200"
                      : isCompleted
                      ? "border-emerald-200/80"
                      : "border-slate-200/80"
                  }`}
                >
                  {/* 1. Top Header: Activity ID · Project Name + Status Badge */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white tracking-wide">
                        {act.code}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-700 font-semibold">{act.projectName}</span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                        isCompleted
                          ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                          : isPending
                          ? "bg-purple-100 text-purple-800 border-purple-200"
                          : isRejected
                          ? "bg-rose-100 text-rose-800 border-rose-200"
                          : "bg-blue-100 text-blue-800 border-blue-200"
                      }`}
                    >
                      {act.status}
                    </span>
                  </div>

                  {/* 2. Activity Name + Location & Deadline + Target Progress */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Left: Title & Location · Deadline */}
                    <div className="lg:col-span-7 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveActivity(act);
                          setIsDetailsModalOpen(true);
                        }}
                        className="text-left text-base font-bold text-slate-900 hover:text-emerald-700 transition leading-snug cursor-pointer"
                      >
                        {act.title}
                      </button>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 font-medium">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {act.location}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          Due {act.dueDate}
                        </span>
                      </div>

                      {/* PM's Latest Note */}
                      <div
                        className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                          pmNote.isCorrection
                            ? "border-rose-200 bg-rose-50/80 text-rose-900"
                            : "border-slate-200/80 bg-slate-50/80 text-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide ${
                              pmNote.isCorrection ? "text-rose-700" : "text-slate-500"
                            }`}
                          >
                            {pmNote.isCorrection ? (
                              <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                            ) : (
                              <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                            )}
                            <span>
                              {pmNote.isCorrection ? "PM Correction Note" : `PM Note (${act.projectManager})`}
                            </span>
                          </span>
                          {pmNote.date && (
                            <span className="text-[11px] text-slate-400 font-medium">
                              {pmNote.date}
                            </span>
                          )}
                        </div>
                        <p className="leading-relaxed font-medium">{pmNote.text}</p>
                      </div>
                    </div>

                    {/* Right: Target Progress Box */}
                    <div className="lg:col-span-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-500 uppercase tracking-wide text-[11px]">
                          Target Progress
                        </span>
                        <span
                          className={`font-extrabold text-sm ${
                            isCompleted
                              ? "text-emerald-700"
                              : rawPercent >= 75
                              ? "text-blue-700"
                              : "text-slate-800"
                          }`}
                        >
                          {rawPercent}%
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-base font-extrabold text-slate-900">
                          {act.currentActual} / {act.targetValue} {act.unit}
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isCompleted
                              ? "bg-emerald-500"
                              : rawPercent > 60
                              ? "bg-blue-600"
                              : rawPercent > 0
                              ? "bg-amber-500"
                              : "bg-slate-300"
                          }`}
                          style={{ width: `${barPercent}%` }}
                        />
                      </div>

                      <p className="text-[11px] text-slate-500 font-medium truncate">
                        {act.targetIndicator}
                      </p>
                    </div>
                  </div>

                  {/* 3. Evidence Section (File name, Upload date, Verification status, PM review note, View/Download) */}
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-700">
                          Evidence:
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${evidenceSummary.badgeCls}`}
                        >
                          {evidenceSummary.label}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 font-medium">
                        {act.evidenceFiles.length === 0
                          ? "Upload from Activity Details — auto-syncs to Documents Hub"
                          : `${act.evidenceFiles.length} file(s) attached · Auto-synced to Documents Hub`}
                      </span>
                    </div>

                    {act.evidenceFiles.length > 0 && (
                      <div className="divide-y divide-slate-200/70 rounded-lg border border-slate-200/80 bg-white">
                        {act.evidenceFiles.map((ev) => (
                          <div
                            key={ev.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5 text-xs"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                {ev.fileType === "Photo" ? (
                                  <ImageIcon className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                ) : (
                                  <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                )}
                                <span className="font-semibold text-slate-800 truncate max-w-xs">
                                  {ev.fileName}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.2 text-[10px] font-bold ${
                                    ev.status === "Confirmed"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : ev.status === "Rejected"
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-purple-100 text-purple-800"
                                  }`}
                                >
                                  {ev.status}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 pl-5">
                                <span>Uploaded {ev.uploadedAt}</span>
                                {ev.rejectionReason && (
                                  <>
                                    <span className="text-slate-300">·</span>
                                    <span className="font-medium text-rose-700">
                                      PM note: {ev.rejectionReason}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 pl-5 sm:pl-0">
                              <button
                                type="button"
                                onClick={() => setPreviewEvidence(ev)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                <span>View</span>
                              </button>
                              <a
                                href={ev.url}
                                target="_blank"
                                rel="noreferrer"
                                download={ev.fileName}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition"
                              >
                                <Download className="h-3 w-3" />
                                <span>Download</span>
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 4. Footer: Subtle Details Link & One Clear Status-Based Action Button */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveActivity(act);
                        setIsDetailsModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-emerald-700 transition cursor-pointer"
                    >
                      <span>View Activity Details</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>

                    {/* One clear action based on status */}
                    {isCompleted ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveActivity(act);
                          setIsDetailsModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        <span>View Verified Activity</span>
                      </button>
                    ) : isRejected ? (
                      <button
                        type="button"
                        onClick={() => openSubmitModal(act)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition shadow-xs cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Fix & Resubmit</span>
                      </button>
                    ) : isPending ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveActivity(act);
                          setIsDetailsModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-4 py-2 text-xs font-bold text-purple-800 hover:bg-purple-100 transition cursor-pointer"
                      >
                        <Clock className="h-3.5 w-3.5 text-purple-600" />
                        <span>Awaiting PM</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openSubmitModal(act)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-xs cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Update Progress</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </main>

      {/* ========================================================================= */}
      {/* MODAL 1: Submit Result & Evidence Modal                                   */}
      {/* ========================================================================= */}
      {isSubmitModalOpen && activeActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden my-8">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                    {activeActivity.code}
                  </span>
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {activeActivity.status === "Needs Correction" ? "Correction Submission" : "Activity Submission"}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1">
                  {activeActivity.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmitForReview} className="p-6 space-y-5">
              {/* PM Rejection Callout in Modal if Needs Correction */}
              {activeActivity.status === "Needs Correction" && activeActivity.correctionNote && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-rose-900 space-y-1">
                  <p className="text-xs font-bold flex items-center gap-1.5 text-rose-700">
                    <AlertCircle className="h-4 w-4" />
                    Instructions from PM Sita Sharma:
                  </p>
                  <p className="text-xs font-medium leading-relaxed">
                    {activeActivity.correctionNote}
                  </p>
                </div>
              )}

              {/* 1. Actual Result Increment Input */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Enter Actual Beneficiary / Milestone Output Achieved
                  </label>
                  <span className="text-xs text-slate-500 font-medium">
                    Indicator: <strong>{activeActivity.targetIndicator}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                      New Units Achieved In This Session ({activeActivity.unit})
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        value={actualIncrement || ""}
                        onChange={(e) => setActualIncrement(Math.max(0, parseInt(e.target.value) || 0))}
                        placeholder="e.g. 25"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                        {activeActivity.unit}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-xs space-y-1">
                    <div className="flex justify-between text-slate-500 font-medium">
                      <span>Current Verified:</span>
                      <span className="font-bold text-slate-800">{activeActivity.currentActual} {activeActivity.unit}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>After Submission:</span>
                      <span>
                        {activeActivity.currentActual + actualIncrement} / {activeActivity.targetValue} {activeActivity.unit} (
                        {Math.min(100, Math.round(((activeActivity.currentActual + actualIncrement) / activeActivity.targetValue) * 100))}
                        %)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Qualitative Note / Field Narrative */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Field Progress & Narrative Report <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={submissionNote}
                  onChange={(e) => setSubmissionNote(e.target.value)}
                  placeholder="Describe the activity conducted, number of participants, challenges encountered, and training topics covered..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium text-slate-800 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  required
                />
              </div>

              {/* 3. Evidence Uploader Section */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">
                      Upload Verification Evidence (Photos / Roster / Stamp Note)
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Evidence will be submitted to PM and auto-synced into Documents Hub.
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    {stagedFiles.length} file(s) staged
                  </span>
                </div>

                {/* Staged files list */}
                {stagedFiles.length > 0 && (
                  <div className="space-y-2 border-b border-slate-200 pb-3">
                    {stagedFiles.map((sf) => (
                      <div
                        key={sf.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {sf.fileType === "Photo" ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={sf.url}
                              alt={sf.title}
                              className="h-10 w-10 rounded-lg object-cover border border-emerald-300"
                            />
                          ) : (
                            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 font-bold text-xs">
                              DOC
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 truncate">
                              {sf.title}
                            </p>
                            <p className="text-[10px] text-slate-500 font-medium truncate">
                              {sf.fileName} • {sf.fileType} • {sf.location}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveStaged(sf.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Staging input form */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Evidence Title / Label
                    </label>
                    <input
                      type="text"
                      value={newFileTitle}
                      onChange={(e) => setNewFileTitle(e.target.value)}
                      placeholder="e.g. Student Lab Practice Photo"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Evidence Category
                    </label>
                    <select
                      value={newFileType}
                      onChange={(e) => setNewFileType(e.target.value as StaffEvidence["fileType"])}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="Photo">Field Photo (.jpg, .png)</option>
                      <option value="Attendance Sheet">Participant Attendance Sheet</option>
                      <option value="PDF Document">PDF Report / MOU</option>
                      <option value="Voucher / Bill">Stamped Voucher / Bill</option>
                      <option value="Spreadsheet">Spreadsheet Data</option>
                    </select>
                  </div>
                </div>

                {/* Real File Input & Quick Presets */}
                <div className="space-y-2 pt-1">
                  <div className="flex flex-col sm:flex-row items-center gap-2">
                    <label className="flex-1 w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-2.5 px-3 text-xs font-medium text-slate-600 hover:border-emerald-500 hover:bg-emerald-50/50 cursor-pointer transition">
                      <Upload className="h-4 w-4 text-emerald-600" />
                      <span>{newFileName ? newFileName : "Choose image or document file..."}</span>
                      <input
                        type="file"
                        onChange={handleFileSelect}
                        className="hidden"
                        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={handleStageFile}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer shadow-xs"
                    >
                      <Plus className="h-4 w-4" />
                      Stage File
                    </button>
                  </div>

                  {/* Fast realistic presets */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                      Quick Demo Presets:
                    </span>
                    <button
                      type="button"
                      onClick={() => addPresetProof("photo")}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-700 cursor-pointer"
                    >
                      + Field Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => addPresetProof("roster")}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-700 cursor-pointer"
                    >
                      + Signed Roster
                    </button>
                    <button
                      type="button"
                      onClick={() => addPresetProof("voucher")}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-700 cursor-pointer"
                    >
                      + Stamped Note
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer shadow-md transition"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Submit for PM Review</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: Activity Details & History Modal                                  */}
      {/* ========================================================================= */}
      {isDetailsModalOpen && activeActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden my-8">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                  {activeActivity.code}
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {activeActivity.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailsModalOpen(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Target & Status Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
                <div>
                  <span className="text-slate-400 font-semibold block">Status</span>
                  <span className="font-bold text-slate-800">{activeActivity.status}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">Due Date</span>
                  <span className="font-bold text-slate-800">{activeActivity.dueDate}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">Target Indicator</span>
                  <span className="font-bold text-slate-800">{activeActivity.targetIndicator}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">Actual / Target</span>
                  <span className="font-bold text-emerald-700">
                    {activeActivity.currentActual} / {activeActivity.targetValue} {activeActivity.unit}
                  </span>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Activity Scope & Deliverables
                </h4>
                <p className="text-xs text-slate-700 leading-relaxed font-medium">
                  {activeActivity.description}
                </p>
              </div>

              {/* Submitted Evidence Gallery */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Uploaded Evidence Files ({activeActivity.evidenceFiles.length})
                  </h4>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                    <Info className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>Upload here — files auto-sync to Documents Hub (no duplicate upload needed).</span>
                  </span>
                </div>
                {activeActivity.evidenceFiles.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No evidence uploaded yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeActivity.evidenceFiles.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            {ev.fileType === "Photo" ? (
                              <ImageIcon className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <FileText className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <h5 className="text-xs font-bold text-slate-800 truncate">
                                {ev.fileName}
                              </h5>
                              <p className="text-[10px] text-slate-500 truncate">{ev.title}</p>
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                              ev.status === "Confirmed"
                                ? "bg-emerald-100 text-emerald-700"
                                : ev.status === "Rejected"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-purple-100 text-purple-700"
                            }`}
                          >
                            {ev.status}
                          </span>
                        </div>

                        {ev.fileType === "Photo" && (
                          <div
                            onClick={() => setPreviewEvidence(ev)}
                            className="relative h-28 w-full overflow-hidden rounded-lg bg-slate-200 cursor-pointer group"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={ev.url}
                              alt={ev.title}
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold">
                              Click to Preview
                            </div>
                          </div>
                        )}

                        <p className="text-[11px] text-slate-600 font-medium">
                          {ev.caption}
                        </p>

                        {ev.rejectionReason && (
                          <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800 font-medium">
                            <span className="font-bold">PM Note: </span>
                            {ev.rejectionReason}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-200 pt-2">
                          <span>Uploaded {ev.uploadedAt}</span>
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => setPreviewEvidence(ev)}
                              className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              <span>View</span>
                            </button>
                            <a
                              href={ev.url}
                              target="_blank"
                              rel="noreferrer"
                              download={ev.fileName}
                              className="inline-flex items-center gap-1 text-slate-700 font-bold hover:text-emerald-700 hover:underline"
                            >
                              <Download className="h-3 w-3" />
                              <span>Download</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* History Timeline */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Activity Audit & History Trail
                </h4>
                <div className="relative pl-6 border-l border-slate-200 space-y-4">
                  {activeActivity.history.map((hist) => (
                    <div key={hist.id} className="relative">
                      <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white bg-slate-400" />
                      <div className="text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{hist.title}</span>
                          <span className="text-[10px] text-slate-400">{hist.date}</span>
                        </div>
                        <p className="text-slate-600 mt-0.5">{hist.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50 px-6 py-3">
              <button
                type="button"
                onClick={() => setIsDetailsModalOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                Close
              </button>
              {activeActivity.status === "Needs Correction" && (
                <button
                  type="button"
                  onClick={() => {
                    setIsDetailsModalOpen(false);
                    openSubmitModal(activeActivity);
                  }}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer shadow-xs"
                >
                  Fix & Resubmit Evidence
                </button>
              )}
              {activeActivity.status === "In Progress" && (
                <button
                  type="button"
                  onClick={() => {
                    setIsDetailsModalOpen(false);
                    openSubmitModal(activeActivity);
                  }}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer shadow-xs"
                >
                  Update Progress & Upload Evidence
                </button>
              )}
              {activeActivity.status === "Pending Review" && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-bold text-purple-800">
                  <Clock className="h-3.5 w-3.5 text-purple-600" />
                  <span>Awaiting PM Review</span>
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: In-Place Evidence Preview Modal                                   */}
      {/* ========================================================================= */}
      {previewEvidence && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="text-base font-bold">{previewEvidence.title}</h4>
                <p className="text-xs text-slate-400 font-medium">
                  {previewEvidence.fileName} • {previewEvidence.fileType} • {previewEvidence.uploadedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEvidence(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-hidden rounded-xl bg-slate-950 flex items-center justify-center p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewEvidence.url}
                alt={previewEvidence.title}
                className="max-h-[55vh] w-auto max-w-full rounded-lg object-contain shadow-lg"
              />
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 pt-3">
              <p className="text-xs text-slate-300 font-medium max-w-md">
                {previewEvidence.caption}
              </p>
              <a
                href={previewEvidence.url}
                target="_blank"
                rel="noreferrer"
                download={previewEvidence.fileName}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer shadow-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download File</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StaffActivitiesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="flex items-center gap-3 text-slate-500 text-sm font-medium">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
            <span>Loading field activities...</span>
          </div>
        </div>
      }
    >
      <StaffActivitiesContent />
    </Suspense>
  );
}
