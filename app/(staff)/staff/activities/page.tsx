"use client";

import { Suspense, useEffect, useMemo, useRef, useState, useTransition } from "react";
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
  Trash2,
  RefreshCw,
  FolderOpen,
  Lock,
} from "lucide-react";
import StaffTopBar from "@/components/Staff/StaffTopBar";
import StatCard from "@/components/StatCard";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import {
  getStaffActivities,
  submitWorkUpdate,
  submitTargetProgress,
  uploadActivityEvidence,
  deleteStaffEvidence,
  replaceStaffEvidence,
} from "@/app/actions/staff/activities";
import type {
  StaffActivity,
  StaffTargetItem,
  StaffEvidence,
  StaffEvidenceType,
  PmNote,
} from "@/app/actions/staff/activities";
import { Target } from "lucide-react";

type StagedFile = {
  id: string;
  file: File;
  title: string;
  fileType: StaffEvidenceType;
  caption: string;
  location: string;
  containsFaces: boolean;
  faceConsentGranted: boolean;
  previewUrl: string | null; // only for images
};

const IMAGE_RE = /\.(jpe?g|png|webp|gif)$/i;
const PDF_RE = /\.pdf$/i;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 8;

function getNepalTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function clampSubmissionDate(
  startIso?: string | null,
  maxIso?: string | null
): string {
  const today = getNepalTodayIso();
  const upper = maxIso && maxIso < today ? maxIso : today;
  if (startIso && upper < startIso) return startIso;
  if (startIso && today < startIso) return startIso;
  return upper;
}

function StaffActivitiesContent() {
  const searchParams = useSearchParams();
  const initialCode = searchParams?.get("code");
  const initialSubmit = searchParams?.get("submit") === "true";

  // Data from the database (loaded by server actions)
  const [activities, setActivities] = useState<StaffActivity[]>([]);
  const [targets, setTargets] = useState<StaffTargetItem[]>([]);
  const [viewTab, setViewTab] = useState<"activities" | "targets">("activities");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, startSubmitting] = useTransition();
  const openedFromUrl = useRef(false);

  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [selectedProject, setSelectedProject] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modals state
  const [activeActivity, setActiveActivity] = useState<StaffActivity | null>(null);
  const [activeTarget, setActiveTarget] = useState<StaffTargetItem | null>(null);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [submitMode, setSubmitMode] = useState<"new" | "attach">("new");
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [detailsTab, setDetailsTab] = useState<"overview" | "documents" | "history">("overview");
  const [previewEvidence, setPreviewEvidence] = useState<StaffEvidence | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<StaffEvidence | null>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceTitle, setReplaceTitle] = useState("");
  const [replaceCategory, setReplaceCategory] = useState<StaffEvidenceType>("Photo");
  const [replaceCaption, setReplaceCaption] = useState("");
  const [replaceLocation, setReplaceLocation] = useState("");
  const [replaceError, setReplaceError] = useState("");
  const [deletingEvidenceId, setDeletingEvidenceId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [evidenceUpdateId, setEvidenceUpdateId] = useState<string>("");
  const [resubmitReason, setResubmitReason] = useState<string>("");

  // Form state for submission
  const [selectedTargetId, setSelectedTargetId] = useState<string>("");
  const [actualIncrement, setActualIncrement] = useState<number>(0);
  const [participantsCount, setParticipantsCount] = useState<number>(0);
  const [maleCount, setMaleCount] = useState<number>(0);
  const [femaleCount, setFemaleCount] = useState<number>(0);
  const [otherGenderCount, setOtherGenderCount] = useState<number>(0);
  const [childrenCount, setChildrenCount] = useState<number>(0);
  const [youthCount, setYouthCount] = useState<number>(0);
  const [adultCount, setAdultCount] = useState<number>(0);
  const [submissionDate, setSubmissionDate] = useState<string>(() => getNepalTodayIso());
  const [submissionNote, setSubmissionNote] = useState<string>("");
  const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newFileTitle, setNewFileTitle] = useState("");
  const [newFileType, setNewFileType] = useState<StaffEvidenceType>("Photo");
  const [newFileCaption, setNewFileCaption] = useState("");
  const [newFileLocation, setNewFileLocation] = useState("");
  const [newContainsFaces, setNewContainsFaces] = useState(false);
  const [newFaceConsentGranted, setNewFaceConsentGranted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastIsError, setToastIsError] = useState(false);

  async function loadData() {
    const res = await getStaffActivities();
    if (!res.ok) {
      setLoadError(res.error);
      setLoading(false);
      return null;
    }
    setActivities(res.data.activities);
    setTargets(res.data.targets);
    // keep an open window in step with fresh data
    setActiveActivity((prev) => (prev ? res.data.activities.find((a) => a.id === prev.id) ?? null : null));
    setActiveTarget((prev) => (prev ? res.data.targets.find((t) => t.id === prev.id) ?? null : null));
    setLoadError("");
    setLoading(false);
    return res.data.activities;
  }

  useEffect(() => {
    let active = true;
    getStaffActivities().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setLoadError(res.error);
        setLoading(false);
        return;
      }
      const list = res.data.activities;
      setActivities(list);
      setTargets(res.data.targets);
      setLoadError("");
      setLoading(false);
      // Open the activity named in the link (?code=ACT-01&submit=true) once
      if (openedFromUrl.current || !initialCode) return;
      openedFromUrl.current = true;
      const found = list.find((a) => a.code.toLowerCase() === initialCode.toLowerCase());
      if (!found) return;
      if ((initialSubmit || found.status === "Needs Correction") && found.status !== "Completed") {
        openSubmitModal(found);
      } else {
        setActiveActivity(found);
        setIsDetailsModalOpen(true);
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Free the image previews held in memory when the page closes
  const stagedRef = useRef<StagedFile[]>([]);
  stagedRef.current = stagedFiles;
  useEffect(() => {
    return () => {
      stagedRef.current.forEach((s) => s.previewUrl && URL.revokeObjectURL(s.previewUrl));
    };
  }, []);

  function showToast(msg: string, isError = false) {
    setToastIsError(isError);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4500);
  }

  // Filter activities
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      const matchStatus = selectedStatus === "All" || act.status === selectedStatus;
      const matchProject = selectedProject === "All" || act.projectName === selectedProject;
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        act.title.toLowerCase().includes(q) ||
        act.code.toLowerCase().includes(q) ||
        act.targetIndicator.toLowerCase().includes(q) ||
        act.location.toLowerCase().includes(q);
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

  function clearStaged(files: StagedFile[]) {
    files.forEach((s) => s.previewUrl && URL.revokeObjectURL(s.previewUrl));
  }

  function resetStagingInputs(location: string) {
    setNewFile(null);
    setNewFileTitle("");
    setNewFileCaption("");
    setNewFileType("Photo");
    setNewFileLocation(location);
    setNewContainsFaces(false);
    setNewFaceConsentGranted(false);
  }

  function resetDemographics() {
    setParticipantsCount(0);
    setMaleCount(0);
    setFemaleCount(0);
    setOtherGenderCount(0);
    setChildrenCount(0);
    setYouthCount(0);
    setAdultCount(0);
  }

  function openSubmitModal(
    act: StaffActivity,
    prefill?: { increment?: number; note?: string; reason?: string; mode?: "new" | "attach" }
  ) {
    const pendingMine = act.workUpdates.filter((w) => w.status === "Pending Review");
    const mode = prefill?.mode === "attach" && pendingMine.length > 0 ? "attach" : "new";
    setActiveTarget(null);
    setActiveActivity(act);
    setSubmitMode(mode);
    setEvidenceUpdateId(pendingMine[0]?.id ?? "");
    setSelectedTargetId(act.availableTargets[0]?.id ?? act.targetId ?? "");
    setActualIncrement(prefill?.increment ?? 0);
    resetDemographics();
    setSubmissionDate(clampSubmissionDate(act.startDateIso, act.maxSubmissionDateIso));
    setResubmitReason(prefill?.reason ?? (act.status === "Needs Correction" ? act.correctionNote ?? "" : ""));
    setSubmissionNote(
      prefill?.note ??
        (mode === "new" && act.status === "Needs Correction"
          ? "Revised submission addressing PM remarks: uploaded updated and clear verification evidence."
          : "")
    );
    clearStaged(stagedFiles);
    setStagedFiles([]);
    setSubmitError("");
    resetStagingInputs(act.location === "Location not set" ? "" : act.location);
    setIsSubmitModalOpen(true);
  }

  function openTargetSubmitModal(
    tgt: StaffTargetItem,
    prefill?: { increment?: number; note?: string; reason?: string }
  ) {
    setActiveActivity(null);
    setActiveTarget(tgt);
    setSubmitMode("new");
    setEvidenceUpdateId("");
    setSelectedTargetId(tgt.id);
    setActualIncrement(prefill?.increment ?? 0);
    resetDemographics();
    setSubmissionDate(getNepalTodayIso());
    setResubmitReason(prefill?.reason ?? "");
    setSubmissionNote(prefill?.note ?? "");
    clearStaged(stagedFiles);
    setStagedFiles([]);
    setSubmitError("");
    resetStagingInputs("");
    setIsSubmitModalOpen(true);
  }

  function closeSubmitModal() {
    clearStaged(stagedFiles);
    setStagedFiles([]);
    setIsSubmitModalOpen(false);
    setActiveTarget(null);
    setSubmitMode("new");
    setEvidenceUpdateId("");
    setResubmitReason("");
  }

  function openReplaceModal(ev: StaffEvidence) {
    setReplaceTarget(ev);
    setReplaceFile(null);
    setReplaceTitle(ev.title);
    setReplaceCategory(ev.fileType);
    setReplaceCaption(ev.caption);
    setReplaceLocation(ev.location ?? "");
    setReplaceError("");
  }

  function closeReplaceModal() {
    setReplaceTarget(null);
    setReplaceFile(null);
    setReplaceError("");
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be picked again later
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setSubmitError(`${file.name} exceeds the 10 MB file size limit.`);
      return;
    }
    setSubmitError("");
    setNewFile(file);
    if (!newFileTitle) {
      setNewFileTitle(file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " "));
    }
    setNewFileType(file.type.startsWith("image/") ? "Photo" : newFileType === "Photo" ? "PDF Document" : newFileType);
  }

  function handleStageFile() {
    if (!newFile) {
      setSubmitError("Choose a file first.");
      return;
    }
    if (stagedFiles.length >= MAX_FILES) {
      setSubmitError(`You can attach up to ${MAX_FILES} files per submission.`);
      return;
    }
    if (newFile.size > MAX_FILE_BYTES) {
      setSubmitError(`${newFile.name} exceeds the 10 MB file size limit.`);
      return;
    }
    if (!newFileTitle.trim()) {
      setSubmitError("Give the file a short title.");
      return;
    }
    if (newFileType === "Photo" && !newFile.type.startsWith("image/")) {
      setSubmitError("A Field Photo must be an image file.");
      return;
    }
    if (newFileType === "Photo" && !newFileLocation.trim()) {
      setSubmitError("Location is required for field photos.");
      return;
    }
    if (newFileType === "Photo" && newContainsFaces && !newFaceConsentGranted) {
      setSubmitError("Please confirm informed consent before staging a photo that shows a person's face.");
      return;
    }

    const item: StagedFile = {
      id: `staged-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      file: newFile,
      title: newFileTitle.trim(),
      fileType: newFileType,
      caption: newFileCaption.trim(),
      location: newFileLocation.trim(),
      containsFaces: newFileType === "Photo" && newContainsFaces,
      faceConsentGranted: newFileType === "Photo" && newContainsFaces && newFaceConsentGranted,
      previewUrl: newFile.type.startsWith("image/") ? URL.createObjectURL(newFile) : null,
    };

    setStagedFiles((prev) => [...prev, item]);
    setSubmitError("");
    resetStagingInputs(newFileLocation);
  }

  function handleRemoveStaged(id: string) {
    const target = stagedFiles.find((f) => f.id === id);
    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
    setStagedFiles(stagedFiles.filter((f) => f.id !== id));
  }

  function handleSubmitForReview(e: React.FormEvent) {
    e.preventDefault();
    if (!activeActivity && !activeTarget) return;

    if (newFile) {
      setSubmitError("You picked a file but did not stage it. Press Stage File or remove it.");
      return;
    }
    if (stagedFiles.length === 0) {
      setSubmitError("Stage at least one supporting document or photo.");
      return;
    }

    if (submitMode === "attach" && activeActivity && evidenceUpdateId) {
      const fd = new FormData();
      fd.set("activityId", activeActivity.id);
      if (selectedTargetId) fd.set("targetId", selectedTargetId);
      fd.set("activityUpdateId", evidenceUpdateId);
      if (submissionNote.trim()) fd.set("note", submissionNote.trim());
      fd.set(
        "meta",
        JSON.stringify(
          stagedFiles.map((s) => ({
            title: s.title,
            category: s.fileType,
            caption: s.caption,
            location: s.location,
            containsFaces: s.containsFaces,
            faceConsentGranted: s.faceConsentGranted,
          }))
        )
      );
      stagedFiles.forEach((s) => fd.append("files", s.file));

      const actCode = activeActivity.code;
      setSubmitError("");
      startSubmitting(async () => {
        const res = await uploadActivityEvidence(fd);
        if (!res.ok) return setSubmitError(res.error);

        clearStaged(stagedFiles);
        setStagedFiles([]);
        setIsSubmitModalOpen(false);
        setSubmitMode("new");
        setEvidenceUpdateId("");
        await loadData();
        showToast(
          `Attached ${res.data.count} evidence file(s) to pending submission for ${actCode}.`
        );
      });
      return;
    }

    if (!submissionNote.trim()) {
      setSubmitError("Please write the field progress note.");
      return;
    }
    if (!submissionDate) {
      setSubmitError("Please select the submission date.");
      return;
    }
    const todayNepal = getNepalTodayIso();
    if (submissionDate > todayNepal) {
      setSubmitError("Submission date cannot be in the future.");
      return;
    }
    if (activeActivity?.startDateIso && submissionDate < activeActivity.startDateIso) {
      setSubmitError(
        `Submission date cannot be before activity start date (${activeActivity.startDateIso}).`
      );
      return;
    }
    if (activeActivity?.endDateIso && submissionDate > activeActivity.endDateIso) {
      setSubmitError(
        `Submission date cannot be after activity end date (${activeActivity.endDateIso}).`
      );
      return;
    }

    if ((activeTarget || activeActivity?.hasTarget) && actualIncrement <= 0) {
      setSubmitError("Enter actual beneficiaries / achievement value greater than 0.");
      return;
    }
    if (
      (activeTarget || activeActivity?.hasTarget) &&
      activeTargetGoal > 0 &&
      activeTargetBaseline + activeTargetPending + actualIncrement > activeTargetGoal + 1e-6
    ) {
      const capacityLeft = Math.max(
        0,
        activeTargetGoal - activeTargetBaseline - activeTargetPending
      );
      setSubmitError(
        `Cannot submit ${actualIncrement} ${activeTargetUnit}. Only ${capacityLeft} ${activeTargetUnit} remaining after verified and pending submissions.`
      );
      return;
    }

    const genderSum = maleCount + femaleCount + otherGenderCount;
    if (genderSum !== participantsCount) {
      setSubmitError(
        `Gender counts (${maleCount} + ${femaleCount} + ${otherGenderCount} = ${genderSum}) must equal Total beneficiaries (${participantsCount}).`
      );
      return;
    }
    const ageSum = childrenCount + youthCount + adultCount;
    if (ageSum !== participantsCount) {
      setSubmitError(
        `Age group counts (${childrenCount} + ${youthCount} + ${adultCount} = ${ageSum}) must equal Total beneficiaries (${participantsCount}).`
      );
      return;
    }

    const fd = new FormData();
    fd.set("submissionDate", submissionDate);
    fd.set("participants", String(participantsCount));
    fd.set("maleCount", String(maleCount));
    fd.set("femaleCount", String(femaleCount));
    fd.set("otherGenderCount", String(otherGenderCount));
    fd.set("childrenCount", String(childrenCount));
    fd.set("youthCount", String(youthCount));
    fd.set("adultCount", String(adultCount));
    fd.set(
      "meta",
      JSON.stringify(
        stagedFiles.map((s) => ({
          title: s.title,
          category: s.fileType,
          caption: s.caption,
          location: s.location,
          containsFaces: s.containsFaces,
          faceConsentGranted: s.faceConsentGranted,
        }))
      )
    );
    stagedFiles.forEach((s) => fd.append("files", s.file));

    const fileCount = stagedFiles.length;
    setSubmitError("");

    if (activeTarget) {
      const tgt = activeTarget;
      fd.set("targetId", tgt.id);
      fd.set("actualValue", String(actualIncrement));
      fd.set("description", submissionNote);

      startSubmitting(async () => {
        const res = await submitTargetProgress(fd);
        if (!res.ok) return setSubmitError(res.error);

        clearStaged(stagedFiles);
        setStagedFiles([]);
        setIsSubmitModalOpen(false);
        setActiveTarget(null);
        await loadData();
        showToast(
          `Success! ${tgt.code} (+${actualIncrement} ${tgt.unit}) and ${fileCount} supporting file(s) submitted for PM review.`
        );
      });
      return;
    }

    if (!activeActivity) return;
    fd.set("activityId", activeActivity.id);
    if (selectedTargetId) fd.set("targetId", selectedTargetId);
    fd.set("note", submissionNote);
    if (actualIncrement > 0) fd.set("targetIncrement", String(actualIncrement));

    const act = activeActivity;
    startSubmitting(async () => {
      const res = await submitWorkUpdate(fd);
      if (!res.ok) return setSubmitError(res.error);

      clearStaged(stagedFiles);
      setStagedFiles([]);
      setIsSubmitModalOpen(false);
      await loadData();
      showToast(`Success! ${act.code} update and ${fileCount} evidence file(s) submitted for PM review.`);
    });
  }

  function openDetails(
    act: StaffActivity,
    tab: "overview" | "documents" | "history" = "overview"
  ) {
    setActiveActivity(act);
    setDetailsTab(tab);
    setConfirmDeleteId(null);
    setIsDetailsModalOpen(true);
  }

  function handleDeleteEvidence(ev: StaffEvidence) {
    if (!ev.canModify) return;
    setDeletingEvidenceId(ev.id);
    startSubmitting(async () => {
      const res = await deleteStaffEvidence(ev.id);
      setDeletingEvidenceId(null);
      setConfirmDeleteId(null);
      if (!res.ok) {
        showToast(res.error, true);
        return;
      }
      if (previewEvidence?.id === ev.id) setPreviewEvidence(null);
      await loadData();
      showToast(`Deleted "${ev.fileName}" cleanly.`);
    });
  }

  function handleReplaceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!replaceTarget) return;
    if (!replaceFile) {
      setReplaceError("Choose a replacement file.");
      return;
    }
    if (replaceFile.size > MAX_FILE_BYTES) {
      setReplaceError(`${replaceFile.name} exceeds the 10 MB file size limit.`);
      return;
    }
    if (!replaceTitle.trim()) {
      setReplaceError("Enter an evidence title.");
      return;
    }
    if (replaceCategory === "Photo" && !replaceFile.type.startsWith("image/")) {
      setReplaceError("A Photo category requires an image file.");
      return;
    }
    if (replaceCategory === "Photo" && !replaceLocation.trim()) {
      setReplaceError("Location is required for field photos.");
      return;
    }

    const fd = new FormData();
    fd.set("evidenceId", replaceTarget.id);
    fd.set("title", replaceTitle.trim());
    fd.set("category", replaceCategory);
    fd.set("caption", replaceCaption.trim());
    fd.set("location", replaceLocation.trim());
    fd.set("file", replaceFile);

    const fileName = replaceFile.name;
    setReplaceError("");
    startSubmitting(async () => {
      const res = await replaceStaffEvidence(fd);
      if (!res.ok) {
        setReplaceError(res.error);
        return;
      }
      closeReplaceModal();
      await loadData();
      showToast(`Replaced pending evidence with "${fileName}".`);
    });
  }

  if (loading) {
    return (
      <>
        <StaffTopBar
          title="My Activities & Field Submissions"
          subtitle="Track assigned activities, submit results, and upload field evidence."
        />
        <PortalPageSkeleton />
      </>
    );
  }
  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-8 text-sm font-semibold text-rose-600">
        {loadError}
      </div>
    );
  }

  const selectedActivityTarget = activeActivity
    ? activeActivity.availableTargets.find((t) => t.id === selectedTargetId) ??
      activeActivity.availableTargets[0] ??
      null
    : null;
  const activeTargetBaseline = activeTarget
    ? activeTarget.currentActual
    : selectedActivityTarget
    ? selectedActivityTarget.currentActual
    : activeActivity?.currentActual ?? 0;
  const activeTargetPending = activeTarget
    ? activeTarget.pendingActual
    : selectedActivityTarget
    ? selectedActivityTarget.pendingActual
    : activeActivity?.pendingActual ?? 0;
  const activeTargetGoal = activeTarget
    ? activeTarget.targetValue
    : selectedActivityTarget
    ? selectedActivityTarget.targetValue
    : activeActivity?.targetValue ?? 0;
  const activeTargetRemaining = Math.max(activeTargetGoal - activeTargetBaseline, 0);
  const activeTargetCapacityLeft = Math.max(
    activeTargetGoal - activeTargetBaseline - activeTargetPending,
    0
  );
  const activeTargetUnit = activeTarget
    ? activeTarget.unit
    : selectedActivityTarget
    ? selectedActivityTarget.unit
    : activeActivity?.unit ?? "";
  const activeTargetName = activeTarget
    ? activeTarget.title
    : selectedActivityTarget
    ? selectedActivityTarget.title
    : activeActivity?.targetIndicator ?? "";
  const projectedActual = activeTargetBaseline + actualIncrement;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <StaffTopBar
        title="My Activities & Field Tasks"
        subtitle="Review assigned tasks, record actual results, and submit verified photo/document evidence."
        onSearch={(q) => setSearchQuery(q)}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Toast notification */}
        {toastMessage && (
          <div
            role="status"
            className={`fixed top-24 right-6 z-50 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-bold text-white shadow-xl ${
              toastIsError ? "bg-rose-600" : "bg-emerald-600"
            }`}
          >
            {toastIsError ? (
              <AlertCircle className="h-4 w-4" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            <span>{toastMessage}</span>
          </div>
        )}

        {/* 4 Summary StatCards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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

        {/* View Mode Switcher: Assigned Activities vs Assigned Targets */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewTab("activities")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer ${
                viewTab === "activities"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ListTodo className="h-3.5 w-3.5" />
              My Activities ({activities.length})
            </button>
            <button
              type="button"
              onClick={() => setViewTab("targets")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer ${
                viewTab === "targets"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              My Assigned Targets ({targets.length})
            </button>
          </div>
          <span className="text-xs text-slate-500">
            Multiple progress updates and evidence documents can be submitted per target.
          </span>
        </div>

        {viewTab === "targets" ? (
          <div className="space-y-4">
            {targets.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
                <Target className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">No targets assigned to you yet.</p>
                <p className="text-xs text-slate-400 mt-1">
                  Targets created by your Project Manager for you or your activities will appear here.
                </p>
              </div>
            ) : (
              targets.map((tgt) => {
                const barPct = Math.min(100, tgt.achievementPct);
                const statusBadge =
                  tgt.status === "Achieved"
                    ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                    : tgt.status === "Delayed"
                    ? "bg-rose-100 text-rose-800 border-rose-200"
                    : tgt.status === "In Progress"
                    ? "bg-blue-100 text-blue-800 border-blue-200"
                    : "bg-slate-100 text-slate-700 border-slate-200";

                return (
                  <article
                    key={tgt.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                            {tgt.code}
                          </span>
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                            {tgt.projectName}
                          </span>
                          {tgt.activityLabel && (
                            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 border border-blue-200">
                              {tgt.activityLabel}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{tgt.title}</h3>
                        {tgt.description && (
                          <p className="text-xs text-slate-600">{tgt.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge}`}>
                          {tgt.status}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          Due {tgt.deadline}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs">
                      <div>
                        <span className="text-slate-400 block">Planned Target</span>
                        <strong className="text-sm text-slate-900">
                          {tgt.targetValue.toLocaleString()} {tgt.unit}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Verified Actual</span>
                        <strong className="text-sm text-emerald-700">
                          {tgt.currentActual.toLocaleString()} {tgt.unit}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Submitted Total</span>
                        <strong className="text-sm text-blue-700">
                          {tgt.submittedTotal.toLocaleString()} {tgt.unit}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Pending Review</span>
                        <strong className="text-sm text-amber-700">
                          {tgt.pendingActual > 0
                            ? `+${tgt.pendingActual.toLocaleString()} ${tgt.unit}`
                            : "None"}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Remaining</span>
                        <strong className="text-sm text-slate-800">
                          {tgt.remaining.toLocaleString()} {tgt.unit}
                        </strong>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-600">
                          Official Verified Progress (pending updates do not count until approved)
                        </span>
                        <span className="text-emerald-700">{tgt.achievementPct}%</span>
                      </div>
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>

                    {tgt.updates.length > 0 && (
                      <div className="space-y-2 border-t border-slate-100 pt-3">
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Submission History ({tgt.updates.length})
                        </h4>
                        <div className="space-y-2">
                          {tgt.updates.map((upd) => (
                            <div
                              key={upd.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs"
                            >
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-slate-900">
                                    +{upd.actualValue.toLocaleString()} {tgt.unit}
                                  </span>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-slate-600">Date: {upd.submissionDate}</span>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-slate-500">{upd.evidenceCount} file(s)</span>
                                </div>
                                <p className="text-slate-700">{upd.description}</p>
                                {upd.reviewNote && (
                                  <p
                                    className={`text-[11px] font-semibold ${
                                      upd.status === "Rejected" ? "text-rose-700" : "text-emerald-700"
                                    }`}
                                  >
                                    PM Feedback: {upd.reviewNote}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {upd.status === "Rejected" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openTargetSubmitModal(tgt, {
                                        increment: upd.actualValue,
                                        note: `Corrected resubmission: ${upd.description}`,
                                        reason: upd.reviewNote ?? "Rejected by PM — please revise and attach updated evidence.",
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-700 transition cursor-pointer"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    <span>Correct & Resubmit</span>
                                  </button>
                                )}
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                    upd.status === "Verified"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : upd.status === "Rejected"
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {upd.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {tgt.evidenceFiles.length > 0 && (
                      <div className="space-y-2 border-t border-slate-100 pt-3">
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Supporting Documents ({tgt.evidenceFiles.length})
                        </h4>
                        <div className="divide-y divide-slate-200/70 rounded-xl border border-slate-200/80 bg-white">
                          {tgt.evidenceFiles.map((ev) => (
                            <div
                              key={ev.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 text-xs"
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
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                    {ev.fileType}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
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
                                <p className="text-[11px] text-slate-500 pl-5">Uploaded {ev.uploadedAt}</p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-5 sm:pl-0">
                                <button
                                  type="button"
                                  onClick={() => setPreviewEvidence(ev)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 cursor-pointer"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>View</span>
                                </button>
                                <a
                                  href={ev.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  download={ev.fileName}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700"
                                >
                                  <Download className="h-3 w-3" />
                                  <span>Download</span>
                                </a>
                                {ev.canModify && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openReplaceModal(ev)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                                    >
                                      <RefreshCw className="h-3 w-3" />
                                      <span>Replace</span>
                                    </button>
                                    {confirmDeleteId === ev.id ? (
                                      <button
                                        type="button"
                                        disabled={deletingEvidenceId === ev.id}
                                        onClick={() => handleDeleteEvidence(ev)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer disabled:opacity-60"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                        <span>Confirm</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(ev.id)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                        <span>Delete</span>
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => openTargetSubmitModal(tgt)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-xs cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Update Progress</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        ) : (
        <>
        {/* Filter Tabs & Project Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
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
              <p className="text-sm font-bold text-slate-700">
                {activities.length === 0 ? "No activities are assigned to you yet." : "No activities match your filters."}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {activities.length === 0
                  ? "Your Project Manager will assign tasks here."
                  : "Try switching status tabs or clearing search query."}
              </p>
            </div>
          ) : (
            filteredActivities.map((act) => {
              const rawPercent =
                act.targetValue > 0 ? Math.round((act.currentActual / act.targetValue) * 100) : 0;
              const barPercent = Math.min(100, rawPercent);

              const isRejected = act.status === "Needs Correction";
              const isPending = act.status === "Pending Review";
              const isCompleted = act.status === "Completed";

              const evidenceSummary = getEvidenceSummary(act.evidenceFiles);
              const pmNote: PmNote = act.pmNote;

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
                  {/* 1. Top Header */}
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
                    <div className="lg:col-span-7 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => openDetails(act)}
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
                            <span className="text-[11px] text-slate-400 font-medium">{pmNote.date}</span>
                          )}
                        </div>
                        <p className="leading-relaxed font-medium">{pmNote.text}</p>
                      </div>
                    </div>

                    {/* Right: Target Progress Box */}
                    <div className="lg:col-span-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5">
                      {act.hasTarget ? (
                        <>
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
                              {rawPercent}% verified
                            </span>
                          </div>

                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-base font-extrabold text-slate-900">
                              {act.currentActual} / {act.targetValue} {act.unit}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                              Remaining: {act.remaining} {act.unit}
                            </span>
                          </div>

                          <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full transition-all duration-300 ${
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

                          <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                            <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-1.5">
                              <span className="text-slate-400 block">Submitted Total</span>
                              <span className="font-bold text-slate-800">
                                {act.submittedTotal} {act.unit}
                              </span>
                            </div>
                            <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-1.5">
                              <span className="text-slate-400 block">Pending PM Review</span>
                              <span className="font-bold text-purple-700">
                                {act.pendingActual > 0 ? `+${act.pendingActual} ${act.unit}` : "0"}
                              </span>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-500 font-medium truncate">{act.targetIndicator}</p>
                        </>
                      ) : (
                        <div className="text-xs text-slate-500">
                          <p className="font-bold uppercase tracking-wide text-[11px]">Target Progress</p>
                          <p className="mt-1 font-medium">This activity has no linked target, so there is no number to report.</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3. Evidence Section */}
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-700">Evidence & Documents:</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${evidenceSummary.badgeCls}`}>
                          {evidenceSummary.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-slate-500 font-medium">
                          {act.evidenceFiles.length === 0
                            ? "No documents attached yet"
                            : `${act.evidenceFiles.length} file(s) attached`}
                        </span>
                        {isPending && (
                          <button
                            type="button"
                            onClick={() => openSubmitModal(act, { mode: "attach" })}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <Upload className="h-3 w-3" />
                            <span>Attach to Pending</span>
                          </button>
                        )}
                      </div>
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
                                <span className="font-semibold text-slate-800 truncate max-w-xs">{ev.fileName}</span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                  {ev.fileType}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    ev.status === "Confirmed"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : ev.status === "Rejected"
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-purple-100 text-purple-800"
                                  }`}
                                >
                                  {ev.status}
                                </span>
                                {ev.status === "Confirmed" && (
                                  <span
                                    title="Verified evidence is locked"
                                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700"
                                  >
                                    <Lock className="h-2.5 w-2.5" />
                                    Locked
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 pl-5">
                                <span>Uploaded {ev.uploadedAt}</span>
                                {ev.rejectionReason && (
                                  <>
                                    <span className="text-slate-300">·</span>
                                    <span className="font-medium text-rose-700">PM note: {ev.rejectionReason}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-5 sm:pl-0">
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
                              {ev.canModify && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openReplaceModal(ev)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                                  >
                                    <RefreshCw className="h-3 w-3" />
                                    <span>Replace</span>
                                  </button>
                                  {confirmDeleteId === ev.id ? (
                                    <button
                                      type="button"
                                      disabled={deletingEvidenceId === ev.id}
                                      onClick={() => handleDeleteEvidence(ev)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 transition cursor-pointer disabled:opacity-60"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      <span>Confirm</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(ev.id)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      <span>Delete</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 4. Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openDetails(act, "overview")}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-emerald-700 transition cursor-pointer"
                      >
                        <span>View Activity Details</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openDetails(act, "documents")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-700 transition cursor-pointer"
                      >
                        <FolderOpen className="h-3.5 w-3.5 text-slate-500" />
                        <span>View Documents ({act.evidenceFiles.length})</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isCompleted ? (
                        <button
                          type="button"
                          onClick={() => openDetails(act, "overview")}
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
                          onClick={() => openSubmitModal(act)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-xs cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Submit Another Update</span>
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
                  </div>
                </article>
              );
            })
          )}
        </div>
        </>
        )}
      </main>

      {/* ========================================================================= */}
      {/* MODAL 1: Submit Result & Evidence                                          */}
      {/* ========================================================================= */}
      {isSubmitModalOpen && (activeActivity || activeTarget) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Submit update"
            className="relative w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                    {activeTarget ? activeTarget.code : activeActivity?.code}
                  </span>
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {activeTarget
                      ? "Target Progress Submission"
                      : activeActivity?.status === "Needs Correction"
                      ? "Correction Submission"
                      : "Activity Submission"}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1">
                  {activeTarget ? activeTarget.title : activeActivity?.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeSubmitModal}
                aria-label="Close dialog"
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForReview} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
              {/* Unified mode switch when this activity already has pending updates */}
              {activeActivity && activeActivity.workUpdates.some((w) => w.status === "Pending Review") && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitMode("new");
                      setSubmitError("");
                    }}
                    className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      submitMode === "new"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Submit Progress &amp; Evidence
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitMode("attach");
                      setSubmitError("");
                      if (!evidenceUpdateId) {
                        const firstPending = activeActivity.workUpdates.find(
                          (w) => w.status === "Pending Review"
                        );
                        setEvidenceUpdateId(firstPending?.id ?? "");
                      }
                    }}
                    className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      submitMode === "attach"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Attach Extra Files to Pending
                  </button>
                </div>
              )}

              {submitMode === "attach" && activeActivity ? (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="space-y-1.5">
                    <label htmlFor="ev-update-select" className="text-xs font-bold text-slate-800">
                      Attach to Pending Submission <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="ev-update-select"
                      value={evidenceUpdateId}
                      onChange={(e) => setEvidenceUpdateId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                    >
                      {activeActivity.workUpdates
                        .filter((w) => w.status === "Pending Review")
                        .map((w) => (
                          <option key={w.id} value={w.id}>
                            Pending: {w.submissionDate}
                            {w.resultIncrement !== undefined ? ` (+${w.resultIncrement} ${activeActivity.unit})` : ""} —{" "}
                            {w.note.slice(0, 60)}
                          </option>
                        ))}
                    </select>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Extra photos, attendance sheets, or reports added below will join the selected pending submission for PM verification.
                  </p>
                </div>
              ) : (
                <>
                  {/* PM correction callout */}
                  {resubmitReason && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-rose-900 space-y-1">
                      <p className="text-xs font-bold flex items-center gap-1.5 text-rose-700">
                        <AlertCircle className="h-4 w-4" />
                        Correction feedback from PM{activeActivity ? ` ${activeActivity.projectManager}` : ""}:
                      </p>
                      <p className="text-xs font-medium leading-relaxed">{resubmitReason}</p>
                      <p className="text-[11px] text-rose-700">
                        Resubmitting creates a new review entry while preserving prior history without double-counting.
                      </p>
                    </div>
                  )}

                  {/* Target selector if activity has multiple targets */}
                  {activeActivity && activeActivity.availableTargets.length > 1 && (
                    <div className="space-y-1.5">
                      <label htmlFor="target-select" className="text-xs font-bold text-slate-800">
                        Target Indicator <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="target-select"
                        value={selectedTargetId}
                        onChange={(e) => setSelectedTargetId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                      >
                        {activeActivity.availableTargets.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.code} · {t.title} ({t.currentActual}/{t.targetValue} {t.unit})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* 1. Actual result increment */}
                  {(activeTarget || activeActivity?.hasTarget) && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <label htmlFor="increment" className="text-xs font-bold text-slate-800">
                          Actual Target Output Achieved{" "}
                          <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-xs text-slate-500 font-medium">
                          Indicator: <strong>{activeTargetName}</strong>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                        <div>
                          <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                            New Units Achieved In This Session ({activeTargetUnit})
                          </span>
                          <div className="relative">
                            <input
                              id="increment"
                              type="number"
                              min="0"
                              max={activeTargetGoal > 0 ? activeTargetCapacityLeft : undefined}
                              step="any"
                              value={actualIncrement || ""}
                              onChange={(e) => setActualIncrement(Math.max(0, Number(e.target.value) || 0))}
                              placeholder="e.g. 25"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                              {activeTargetUnit}
                            </span>
                          </div>
                          {activeTargetGoal > 0 && activeTargetCapacityLeft <= 0 ? (
                            <p className="mt-1 text-[11px] font-semibold text-amber-700">
                              All remaining units ({activeTargetRemaining} {activeTargetUnit}) are already pending PM review.
                            </p>
                          ) : activeTargetGoal > 0 && actualIncrement > activeTargetCapacityLeft ? (
                            <p className="mt-1 text-[11px] font-semibold text-rose-600">
                              Exceeds available capacity ({activeTargetCapacityLeft} {activeTargetUnit} after pending).
                            </p>
                          ) : null}
                        </div>

                        <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-xs space-y-1">
                          <div className="flex justify-between text-slate-500 font-medium">
                            <span>Verified / Goal:</span>
                            <span className="font-bold text-slate-800">
                              {activeTargetBaseline} / {activeTargetGoal} {activeTargetUnit}
                            </span>
                          </div>
                          <div className="flex justify-between text-slate-500 font-medium">
                            <span>Pending / Remaining:</span>
                            <span className="font-bold text-slate-700">
                              +{activeTargetPending} / {activeTargetRemaining} {activeTargetUnit}
                            </span>
                          </div>
                          <div className="flex justify-between text-slate-500 font-medium">
                            <span>Submittable Now:</span>
                            <span className="font-bold text-blue-700">
                              {activeTargetCapacityLeft} {activeTargetUnit}
                            </span>
                          </div>
                          <div className="flex justify-between text-emerald-700 font-bold border-t border-slate-100 pt-1">
                            <span>If approved:</span>
                            <span>
                              {projectedActual} / {activeTargetGoal} {activeTargetUnit} (
                              {activeTargetGoal > 0
                                ? Math.min(100, Math.round((projectedActual / activeTargetGoal) * 100))
                                : 0}
                              %)
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Submitted values remain pending until verified by your Project Manager.
                      </p>
                    </div>
                  )}

                  {/* 1b. Beneficiary Demographics (Gender & Age Breakdown) */}
                  {(() => {
                    const genderTotal = maleCount + femaleCount + otherGenderCount;
                    const ageTotal = childrenCount + youthCount + adultCount;
                    const genderOk = genderTotal === participantsCount;
                    const ageOk = ageTotal === participantsCount;
                    return (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold text-slate-800">
                              Beneficiaries &amp; Demographic Breakdown
                            </h4>
                            <p className="text-[11px] text-slate-500">
                              Male + Female + Other and Children + Youth + Adult must each match Total Beneficiaries.
                            </p>
                          </div>
                          <div className="w-36">
                            <label htmlFor="total-beneficiaries" className="text-[11px] font-semibold text-slate-600 block mb-1">
                              Total Beneficiaries
                            </label>
                            <input
                              id="total-beneficiaries"
                              type="number"
                              min="0"
                              step="1"
                              value={participantsCount}
                              onChange={(e) =>
                                setParticipantsCount(Math.max(0, Math.trunc(Number(e.target.value) || 0)))
                              }
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-slate-700">By Gender</span>
                              <span
                                className={`text-[10px] font-bold ${
                                  genderOk ? "text-emerald-700" : "text-rose-600"
                                }`}
                              >
                                {genderTotal} / {participantsCount}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label htmlFor="demo-male" className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                                  Male
                                </label>
                                <input
                                  id="demo-male"
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={maleCount}
                                  onChange={(e) =>
                                    setMaleCount(Math.max(0, Math.trunc(Number(e.target.value) || 0)))
                                  }
                                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label htmlFor="demo-female" className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                                  Female
                                </label>
                                <input
                                  id="demo-female"
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={femaleCount}
                                  onChange={(e) =>
                                    setFemaleCount(Math.max(0, Math.trunc(Number(e.target.value) || 0)))
                                  }
                                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label htmlFor="demo-other-gender" className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                                  Other
                                </label>
                                <input
                                  id="demo-other-gender"
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={otherGenderCount}
                                  onChange={(e) =>
                                    setOtherGenderCount(Math.max(0, Math.trunc(Number(e.target.value) || 0)))
                                  }
                                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-slate-700">By Age Group</span>
                              <span
                                className={`text-[10px] font-bold ${
                                  ageOk ? "text-emerald-700" : "text-rose-600"
                                }`}
                              >
                                {ageTotal} / {participantsCount}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label htmlFor="demo-children" className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                                  Children
                                </label>
                                <input
                                  id="demo-children"
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={childrenCount}
                                  onChange={(e) =>
                                    setChildrenCount(Math.max(0, Math.trunc(Number(e.target.value) || 0)))
                                  }
                                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label htmlFor="demo-youth" className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                                  Youth
                                </label>
                                <input
                                  id="demo-youth"
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={youthCount}
                                  onChange={(e) =>
                                    setYouthCount(Math.max(0, Math.trunc(Number(e.target.value) || 0)))
                                  }
                                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label htmlFor="demo-adult" className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                                  Adult
                                </label>
                                <input
                                  id="demo-adult"
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={adultCount}
                                  onChange={(e) =>
                                    setAdultCount(Math.max(0, Math.trunc(Number(e.target.value) || 0)))
                                  }
                                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Submission Date */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="submission-date" className="text-xs font-bold text-slate-800">
                        Submission / Activity Date <span className="text-rose-500">*</span>
                      </label>
                      {activeActivity && (activeActivity.startDateIso || activeActivity.endDateIso) && (
                        <span className="text-[11px] font-medium text-slate-500">
                          Allowed window: {activeActivity.startDateIso ?? "Any"} to{" "}
                          {activeActivity.maxSubmissionDateIso}
                        </span>
                      )}
                    </div>
                    <input
                      id="submission-date"
                      type="date"
                      min={activeActivity?.startDateIso ?? undefined}
                      max={activeActivity?.maxSubmissionDateIso ?? getNepalTodayIso()}
                      value={submissionDate}
                      onChange={(e) => setSubmissionDate(e.target.value)}
                      className="w-full sm:w-56 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>

                  {/* 2. Narrative */}
                  <div className="space-y-1.5">
                    <label htmlFor="note" className="text-xs font-bold text-slate-800">
                      Field Progress &amp; Narrative Report <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      id="note"
                      rows={3}
                      value={submissionNote}
                      onChange={(e) => setSubmissionNote(e.target.value)}
                      placeholder="Describe the activity conducted, number of participants, challenges encountered, and training topics covered..."
                      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium text-slate-800 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </>
              )}

              {/* 3. Evidence uploader */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">
                      Upload Verification Evidence (Photos / Roster / Stamp Note)
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Evidence is sent to your PM. Once the PM confirms it, it appears in Documents Hub.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    {stagedFiles.length} file(s) staged
                  </span>
                </div>

                {stagedFiles.length > 0 && (
                  <div className="space-y-2 border-b border-slate-200 pb-3">
                    {stagedFiles.map((sf) => (
                      <div
                        key={sf.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {sf.previewUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={sf.previewUrl}
                              alt={sf.title}
                              className="h-10 w-10 rounded-lg object-cover border border-emerald-300"
                            />
                          ) : (
                            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 font-bold text-xs">
                              DOC
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 truncate">{sf.title}</p>
                            <p className="text-[10px] text-slate-500 font-medium truncate">
                              {sf.file.name} • {sf.fileType}
                              {sf.location ? ` • ${sf.location}` : ""}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveStaged(sf.id)}
                          aria-label={`Remove ${sf.title}`}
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
                    <label htmlFor="file-title" className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Evidence Title / Label
                    </label>
                    <input
                      id="file-title"
                      type="text"
                      value={newFileTitle}
                      onChange={(e) => setNewFileTitle(e.target.value)}
                      placeholder="e.g. Student Lab Practice Photo"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="file-type" className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Evidence Category
                    </label>
                    <select
                      id="file-type"
                      value={newFileType}
                      onChange={(e) => setNewFileType(e.target.value as StaffEvidenceType)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="Photo">Field Photo (.jpg, .png)</option>
                      <option value="Attendance Sheet">Participant Attendance Sheet</option>
                      <option value="PDF Document">PDF Report / MOU</option>
                      <option value="Voucher / Bill">Stamped Voucher / Bill</option>
                      <option value="Spreadsheet">Spreadsheet Data</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="file-caption" className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Short caption (optional)
                    </label>
                    <input
                      id="file-caption"
                      type="text"
                      value={newFileCaption}
                      onChange={(e) => setNewFileCaption(e.target.value)}
                      placeholder="What does this show?"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="file-location" className="text-[11px] font-semibold text-slate-600 block mb-1">
                      {newFileType === "Photo" ? "Location * (required for photo)" : "Location (optional)"}
                    </label>
                    <input
                      id="file-location"
                      type="text"
                      value={newFileLocation}
                      onChange={(e) => setNewFileLocation(e.target.value)}
                      placeholder="e.g. Bidur, Nuwakot"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                {newFileType === "Photo" && (
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 space-y-2">
                    <label className="flex items-start gap-2 cursor-pointer text-xs text-slate-800">
                      <input
                        type="checkbox"
                        checked={newContainsFaces}
                        onChange={(e) => {
                          setNewContainsFaces(e.target.checked);
                          if (!e.target.checked) setNewFaceConsentGranted(false);
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                      <span className="font-semibold">
                        This photo clearly shows a person&apos;s face (identifiable beneficiary or community member)
                      </span>
                    </label>
                    {newContainsFaces && (
                      <label className="flex items-start gap-2 pl-6 cursor-pointer text-[11px] text-amber-900">
                        <input
                          type="checkbox"
                          checked={newFaceConsentGranted}
                          onChange={(e) => setNewFaceConsentGranted(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-amber-400 text-emerald-600"
                        />
                        <span>
                          <strong>Informed consent confirmed *</strong> — I confirm consent was obtained from all identifiable individuals (or parent/guardian for minors) to capture and display this photo.
                        </span>
                      </label>
                    )}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                  <label className="flex-1 w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-2.5 px-3 text-xs font-medium text-slate-600 hover:border-emerald-500 hover:bg-emerald-50/50 cursor-pointer transition">
                    <Upload className="h-4 w-4 text-emerald-600" />
                    <span className="truncate">{newFile ? newFile.name : "Choose image or document file..."}</span>
                    <input
                      type="file"
                      onChange={handleFileSelect}
                      className="hidden"
                      accept="image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.xls,.xlsx"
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
                <p className="text-[11px] text-slate-400">JPG, PNG, WebP, PDF, Word or Excel. Up to 10 MB each, 8 files.</p>
              </div>

              {submitError && (
                <p role="alert" className="flex items-start gap-1.5 text-xs font-semibold text-rose-600">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {submitError}
                </p>
              )}

              {/* Action buttons */}
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeSubmitModal}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer shadow-md transition disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{isSubmitting ? "Uploading…" : "Submit for PM Review"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: Activity Details & History                                        */}
      {/* ========================================================================= */}
      {isDetailsModalOpen && activeActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Activity details"
            className="relative w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                  {activeActivity.code}
                </span>
                <span className="text-sm font-bold text-slate-900">{activeActivity.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailsModalOpen(false)}
                aria-label="Close dialog"
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-1 border-b border-slate-100 bg-white px-6 py-2">
              {[
                { id: "overview" as const, label: `Progress & Updates (${activeActivity.workUpdates.length})` },
                { id: "documents" as const, label: `Documents (${activeActivity.evidenceFiles.length})` },
                { id: "history" as const, label: `Audit History (${activeActivity.history.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailsTab(t.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    detailsTab === t.id
                      ? "bg-emerald-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              {detailsTab === "overview" && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
                    <div>
                      <span className="text-slate-400 font-semibold block">Status</span>
                      <span className="font-bold text-slate-800">{activeActivity.status}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold block">Due Date</span>
                      <span className="font-bold text-slate-800">{activeActivity.dueDate}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold block">Verified Actual</span>
                      <span className="font-bold text-emerald-700">
                        {activeActivity.hasTarget
                          ? `${activeActivity.currentActual} / ${activeActivity.targetValue} ${activeActivity.unit}`
                          : "No target"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold block">Submitted Total</span>
                      <span className="font-bold text-blue-700">
                        {activeActivity.hasTarget
                          ? `${activeActivity.submittedTotal} ${activeActivity.unit}`
                          : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold block">Remaining</span>
                      <span className="font-bold text-slate-800">
                        {activeActivity.hasTarget
                          ? `${activeActivity.remaining} ${activeActivity.unit}`
                          : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Activity Scope & Deliverables
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed font-medium">
                      {activeActivity.description || "No description."}
                    </p>
                  </div>

                  {/* Your updates */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Submission History ({activeActivity.workUpdates.length})
                    </h4>
                    {activeActivity.workUpdates.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No progress submissions yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {activeActivity.workUpdates.map((w) => (
                          <div key={w.id} className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-500 font-medium">
                                {w.submittedBy} · Activity date: {w.submissionDate} · Logged {w.date}
                              </span>
                              <div className="flex items-center gap-2">
                                {w.status === "Needs Correction" && activeActivity.status !== "Completed" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsDetailsModalOpen(false);
                                      openSubmitModal(activeActivity, {
                                        increment: w.resultIncrement ?? 0,
                                        note: `Revised submission: ${w.note}`,
                                        reason: w.reviewNote ?? "Rejected by PM — revise values or attach clearer evidence.",
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    <span>Correct & Resubmit</span>
                                  </button>
                                )}
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    w.status === "Confirmed"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : w.status === "Needs Correction"
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-purple-100 text-purple-800"
                                  }`}
                                >
                                  {w.status}
                                </span>
                              </div>
                            </div>
                            <p className="font-medium text-slate-800">{w.note}</p>
                            {w.resultIncrement !== undefined && (
                              <p className="font-bold text-blue-700">
                                +{w.resultIncrement} {activeActivity.unit}
                              </p>
                            )}
                            {w.reviewNote && (
                              <p
                                className={`text-[11px] font-semibold ${
                                  w.status === "Needs Correction" ? "text-rose-700" : "text-emerald-700"
                                }`}
                              >
                                PM Feedback: {w.reviewNote}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {detailsTab === "documents" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Uploaded Evidence Files ({activeActivity.evidenceFiles.length})
                      </h4>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-medium mt-0.5">
                        <Info className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>Pending files can be replaced or deleted. Verified files are locked for audit integrity.</span>
                      </span>
                    </div>
                    {activeActivity.status !== "Completed" && (
                      <button
                        type="button"
                        onClick={() => {
                          const hasPending = activeActivity.workUpdates.some(
                            (w) => w.status === "Pending Review"
                          );
                          setIsDetailsModalOpen(false);
                          openSubmitModal(
                            activeActivity,
                            hasPending ? { mode: "attach" } : undefined
                          );
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {activeActivity.workUpdates.some((w) => w.status === "Pending Review")
                            ? "Attach to Pending"
                            : "Update Progress & Evidence"}
                        </span>
                      </button>
                    )}
                  </div>

                  {activeActivity.evidenceFiles.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-6 text-center">No evidence uploaded yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeActivity.evidenceFiles.map((ev) => (
                        <div key={ev.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              {ev.fileType === "Photo" ? (
                                <ImageIcon className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <FileText className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <h5 className="text-xs font-bold text-slate-800 truncate">{ev.fileName}</h5>
                                <p className="text-[10px] text-slate-500 truncate">
                                  {ev.title} · {ev.fileType}
                                </p>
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
                                loading="lazy"
                                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold">
                                Click to Preview
                              </div>
                            </div>
                          )}

                          {ev.caption && <p className="text-[11px] text-slate-600 font-medium">{ev.caption}</p>}

                          {ev.rejectionReason && (
                            <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800 font-medium">
                              <span className="font-bold">PM Note: </span>
                              {ev.rejectionReason}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-slate-200 pt-2">
                            <span>{ev.uploadedAt}</span>
                            <div className="flex flex-wrap items-center gap-2">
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
                              {ev.canModify && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openReplaceModal(ev)}
                                    className="inline-flex items-center gap-1 text-blue-700 font-bold hover:underline cursor-pointer"
                                  >
                                    <RefreshCw className="h-3 w-3" />
                                    <span>Replace</span>
                                  </button>
                                  {confirmDeleteId === ev.id ? (
                                    <button
                                      type="button"
                                      disabled={deletingEvidenceId === ev.id}
                                      onClick={() => handleDeleteEvidence(ev)}
                                      className="inline-flex items-center gap-1 text-rose-700 font-extrabold hover:underline cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      <span>Confirm</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(ev.id)}
                                      className="inline-flex items-center gap-1 text-rose-600 font-bold hover:underline cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      <span>Delete</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {detailsTab === "history" && (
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
                          {hist.description && <p className="text-slate-600 mt-0.5">{hist.description}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-3">
              <button
                type="button"
                onClick={() => setIsDetailsModalOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                Close
              </button>
              {activeActivity.status !== "Completed" && (
                <button
                  type="button"
                  onClick={() => {
                    setIsDetailsModalOpen(false);
                    openSubmitModal(activeActivity);
                  }}
                  className={`rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer shadow-xs ${
                    activeActivity.status === "Needs Correction"
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  {activeActivity.status === "Needs Correction"
                    ? "Fix & Resubmit"
                    : "Update Progress"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: Evidence preview                                                  */}
      {/* ========================================================================= */}
      {previewEvidence && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Evidence preview"
            className="relative w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl overflow-hidden p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="min-w-0">
                <h4 className="text-base font-bold truncate">{previewEvidence.title}</h4>
                <p className="text-xs text-slate-400 font-medium truncate">
                  {previewEvidence.fileName} • {previewEvidence.fileType} • {previewEvidence.uploadedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEvidence(null)}
                aria-label="Close preview"
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-hidden rounded-xl bg-slate-950 flex items-center justify-center p-2">
              {IMAGE_RE.test(previewEvidence.fileName) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewEvidence.url}
                  alt={previewEvidence.title}
                  className="max-h-[55vh] w-auto max-w-full rounded-lg object-contain shadow-lg"
                />
              ) : PDF_RE.test(previewEvidence.fileName) ? (
                <iframe
                  src={previewEvidence.url}
                  title={previewEvidence.title}
                  className="h-[55vh] w-full rounded-lg bg-white"
                />
              ) : (
                <div className="p-10 text-center text-xs text-slate-300">
                  <FileText className="mx-auto mb-2 h-8 w-8 text-slate-500" />
                  This file type cannot be previewed here. Use Download to open it.
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-3">
              <p className="text-xs text-slate-300 font-medium max-w-md">{previewEvidence.caption}</p>
              <a
                href={previewEvidence.url}
                target="_blank"
                rel="noreferrer"
                download={previewEvidence.fileName}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer shadow-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download File</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: Replace Pending Evidence File                                     */}
      {/* ========================================================================= */}
      {replaceTarget && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Replace pending evidence"
            className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  Replace Pending Evidence
                </span>
                <h3 className="text-sm font-bold text-slate-900 mt-0.5 truncate max-w-sm">
                  {replaceTarget.fileName}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeReplaceModal}
                aria-label="Close dialog"
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleReplaceSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  New File <span className="text-rose-500">*</span>
                </label>
                <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 py-3 px-4 text-xs font-medium text-slate-600 hover:border-blue-500 hover:bg-blue-50/40 cursor-pointer transition">
                  <RefreshCw className="h-4 w-4 text-blue-600" />
                  <span className="truncate">
                    {replaceFile ? replaceFile.name : "Choose replacement image or document..."}
                  </span>
                  <input
                    type="file"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      if (f.size > MAX_FILE_BYTES) {
                        setReplaceError(`${f.name} exceeds the 10 MB file size limit.`);
                        return;
                      }
                      setReplaceError("");
                      setReplaceFile(f);
                    }}
                    className="hidden"
                    accept="image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.xls,.xlsx"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rep-title" className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Title
                  </label>
                  <input
                    id="rep-title"
                    type="text"
                    value={replaceTitle}
                    onChange={(e) => setReplaceTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="rep-cat" className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Category
                  </label>
                  <select
                    id="rep-cat"
                    value={replaceCategory}
                    onChange={(e) => setReplaceCategory(e.target.value as StaffEvidenceType)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="Photo">Photo</option>
                    <option value="Attendance Sheet">Attendance Sheet</option>
                    <option value="PDF Document">PDF Document</option>
                    <option value="Voucher / Bill">Voucher / Bill</option>
                    <option value="Spreadsheet">Spreadsheet</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="rep-caption" className="text-[11px] font-semibold text-slate-600 block mb-1">
                  Caption (optional)
                </label>
                <input
                  id="rep-caption"
                  type="text"
                  value={replaceCaption}
                  onChange={(e) => setReplaceCaption(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="rep-loc" className="text-[11px] font-semibold text-slate-600 block mb-1">
                  {replaceCategory === "Photo" ? "Location * (required for photo)" : "Location (optional)"}
                </label>
                <input
                  id="rep-loc"
                  type="text"
                  value={replaceLocation}
                  onChange={(e) => setReplaceLocation(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {replaceError && (
                <p role="alert" className="flex items-start gap-1.5 text-xs font-semibold text-rose-600">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {replaceError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={closeReplaceModal}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{isSubmitting ? "Replacing…" : "Save Replacement"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StaffActivitiesPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <StaffActivitiesContent />
    </Suspense>
  );
}