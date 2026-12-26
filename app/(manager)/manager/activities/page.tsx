"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  ListTodo,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  Edit3,
  Eye,
  X,
  Calendar,
  Check,
  User,
  Target,
  Search,
  ArrowRight,
  ImageIcon,
  Maximize2,
  Files,
  Sparkles,
  FileText,
  Star,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import StatCard from "@/components/StatCard";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import { computeTargetProgressInt } from "@/lib/metrics";
import {
  getActivityPageData,
  createActivity,
  updateActivity,
  setActivityStatus,
  confirmWorkUpdate,
  rejectWorkUpdate,
  editWorkUpdate,
  replyToDonorReview,
} from "@/app/actions/manager/activities"; // change if you save activities.ts elsewhere
import type {
  ActivityStatus,
  EditableStatus,
  EvidenceItem,
  ActivityItem,
  WorkUpdate,
  ProjectOption,
  TargetOption,
  StaffOption,
} from "@/app/actions/manager/activities";

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const EDITABLE_STATUSES: EditableStatus[] = ["In Progress", "Completed", "Pending"];

const rejectionPresets = [
  "Photo is unclear or does not match the work described.",
  "Attendance sheet or proof document is missing.",
  "The reported number is higher than the photos show.",
  "Photo has no date or location.",
];

type EditForm = {
  id: string;
  code: string;
  projectName: string;
  title: string;
  description: string;
  assignedToId: string;
  assignedToIds: string[];
  startDate: string;
  dueDate: string;
  status: EditableStatus;
  targetTitle: string;
  targetValue: string;
  targetUnit: string;
};

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";
const labelCls = "text-xs font-bold text-slate-700 uppercase tracking-wide";

function statusPill(status: ActivityStatus) {
  return status === "Completed"
    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
    : status === "In Progress"
    ? "bg-amber-50 text-amber-700 border-amber-200"
    : status === "Overdue"
    ? "bg-rose-50 text-rose-700 border-rose-200"
    : "bg-slate-100 text-slate-600 border-slate-200";
}

/* ------------------------------------------------------------------ */
/* Accessible Modal Shell                                             */
/* ------------------------------------------------------------------ */

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Modal({
  title,
  subtitle,
  onClose,
  maxWidth = "max-w-lg",
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus();
  }, []);

  function handleKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
    ).filter((el) => !el.hasAttribute("disabled"));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`flex max-h-[92vh] w-full ${maxWidth} flex-col rounded-2xl bg-white shadow-2xl outline-none`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h3 id={titleId} className="text-base font-bold text-slate-900">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main Activities Page Component                                     */
/* ------------------------------------------------------------------ */

export default function ActivitiesPage() {
  // Data from the database (loaded by server actions)
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [targets, setTargets] = useState<TargetOption[]>([]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSaving, startSaving] = useTransition();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterProject, setFilterProject] = useState("All Projects");
  const [filterStaff, setFilterStaff] = useState("All Staff");
  const [filterStatus, setFilterStatus] = useState("All Status");

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingActivity, setViewingActivity] = useState<ActivityItem | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [editError, setEditError] = useState("");
  const [viewError, setViewError] = useState("");
  const [previewPhoto, setPreviewPhoto] = useState<EvidenceItem | null>(null);

  // Reviewing staff work updates
  const [filterReview, setFilterReview] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<WorkUpdate | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [editUpdate, setEditUpdate] = useState<{
    id: string;
    note: string;
    increment: string;
    canHaveNumber: boolean;
    targetName: string;
  } | null>(null);
  const [editUpdateError, setEditUpdateError] = useState("");

  const [notification, setNotification] = useState<{
    type: "success" | "warn";
    message: string;
  } | null>(null);

  // New Activity Form State
  const [newProjectId, setNewProjectId] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newTargetMode, setNewTargetMode] = useState<"create" | "existing" | "none">("create");
  const [newTargetTitle, setNewTargetTitle] = useState("");
  const [newTargetValue, setNewTargetValue] = useState("");
  const [newTargetUnit, setNewTargetUnit] = useState("Beneficiaries");
  const [newLinkedTargetId, setNewLinkedTargetId] = useState("");
  const [newStaffIds, setNewStaffIds] = useState<string[]>([]);
  const [newStartDate, setNewStartDate] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [formError, setFormError] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySavingId, setReplySavingId] = useState<string | null>(null);
  const [replyError, setReplyError] = useState("");

  async function loadData() {
    const res = await getActivityPageData();
    if (!res.ok) {
      setLoadError(res.error);
      setLoading(false);
      return;
    }
    const d = res.data;
    setActivities(d.activities);
    setProjects(d.projects);
    setTargets(d.targets);
    setStaff(d.staff);
    // Keep an open details window in sync with the fresh data
    setViewingActivity((prev) => (prev ? d.activities.find((a) => a.id === prev.id) ?? null : null));
    setNewStaffIds((prev) => (prev.length > 0 ? prev : d.staff[0] ? [d.staff[0].id] : []));
    setLoadError("");
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    getActivityPageData().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setLoadError(res.error);
        setLoading(false);
        return;
      }
      const d = res.data;
      setActivities(d.activities);
      setProjects(d.projects);
      setTargets(d.targets);
      setStaff(d.staff);
      setNewStaffIds((prev) => (prev.length > 0 ? prev : d.staff[0] ? [d.staff[0].id] : []));
      setLoadError("");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const projectNames = useMemo(() => projects.map((p) => p.name), [projects]);

  // Targets of the project chosen in the Add form
  const targetsForNewProject = useMemo(
    () => targets.filter((t) => t.projectId === newProjectId),
    [targets, newProjectId]
  );

  // Summary Cards Metrics
  const totalActivities = activities.length;
  const assignedStaffCount = useMemo(
    () => new Set(activities.flatMap((a) => a.assignedStaffIds)).size,
    [activities]
  );
  const inProgressCount = useMemo(
    () => activities.filter((a) => a.status === "In Progress").length,
    [activities]
  );
  const pendingReviewCount = useMemo(
    () => activities.reduce((sum, a) => sum + a.pendingUpdates, 0),
    [activities]
  );
  const overdueCount = useMemo(
    () => activities.filter((a) => a.status === "Overdue").length,
    [activities]
  );

  // Filtered Activities
  const filteredActivities = useMemo(() => {
    return activities.filter((item) => {
      const query = searchQuery.toLowerCase().trim();
      const matchSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.code.toLowerCase().includes(query) ||
        item.projectName.toLowerCase().includes(query) ||
        item.assignedStaff.toLowerCase().includes(query);
      const matchProject = filterProject === "All Projects" || item.projectName === filterProject;
      const matchStaff =
        filterStaff === "All Staff" ||
        item.assignedStaffList.some((s) => s.name === filterStaff) ||
        item.assignedStaff === filterStaff;
      const matchStatus = filterStatus === "All Status" || item.status === filterStatus;
      const matchReview = !filterReview || item.pendingUpdates > 0;
      return matchSearch && matchProject && matchStaff && matchStatus && matchReview;
    });
  }, [activities, searchQuery, filterProject, filterStaff, filterStatus, filterReview]);

  function openAddModal() {
    const selected = projects.find((p) => p.name === filterProject);
    setNewProjectId(selected?.id ?? "");
    setNewTargetMode("create");
    setNewTargetTitle("");
    setNewTargetValue("");
    setNewTargetUnit("Beneficiaries");
    setNewLinkedTargetId("");
    setNewStaffIds(staff[0] ? [staff[0].id] : []);
    setFormError("");
    setIsAddModalOpen(true);
  }

  function toggleNewStaff(id: string) {
    setNewStaffIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleCreateActivity(e: FormEvent) {
    e.preventDefault();
    if (!newProjectId) return setFormError("Please choose a project.");
    if (!newTitle.trim()) return setFormError("Activity name is required.");
    if (newStaffIds.length === 0) return setFormError("Please select at least one assigned staff member.");
    if (!newStartDate || !newDueDate) return setFormError("Start date and due date are required.");
    if (newDueDate < newStartDate) return setFormError("Due date cannot be before the start date.");

    const parsedTargetVal = Number(newTargetValue);
    if (newTargetMode === "create") {
      if (!Number.isFinite(parsedTargetVal) || parsedTargetVal <= 0) {
        return setFormError("Enter a target goal greater than 0 (e.g. 100 Beneficiaries).");
      }
      if (!newTargetUnit.trim()) {
        return setFormError("Enter a unit for the activity target (e.g. Beneficiaries, Students).");
      }
    }
    if (newTargetMode === "existing" && !newLinkedTargetId) {
      return setFormError("Select an existing target to link, or switch to Create Target.");
    }

    startSaving(async () => {
      const res = await createActivity({
        projectId: newProjectId,
        title: newTitle,
        description: newDescription,
        linkedTargetId: newTargetMode === "existing" ? newLinkedTargetId : "",
        newTarget:
          newTargetMode === "create"
            ? {
                title: newTargetTitle.trim() || newTitle.trim(),
                targetValue: parsedTargetVal,
                unit: newTargetUnit.trim(),
                level: "Output",
              }
            : null,
        assignedToId: newStaffIds[0],
        assignedToIds: newStaffIds,
        startDate: newStartDate,
        dueDate: newDueDate,
      });
      if (!res.ok) return setFormError(res.error);

      await loadData();
      setIsAddModalOpen(false);
      setNewTitle("");
      setNewDescription("");
      setNewTargetTitle("");
      setNewTargetValue("");
      setNewTargetUnit("Beneficiaries");
      setNewLinkedTargetId("");
      setFormError("");
      setNotification({
        type: "success",
        message: `${res.data.code} was created with its target and assigned to staff.`,
      });
    });
  }

  function openEdit(act: ActivityItem) {
    setEditError("");
    setEditForm({
      id: act.id,
      code: act.code,
      projectName: act.projectName,
      title: act.title,
      description: act.description,
      assignedToId: act.assignedStaffId,
      assignedToIds:
        act.assignedStaffIds.length > 0
          ? act.assignedStaffIds
          : act.assignedStaffId
          ? [act.assignedStaffId]
          : [],
      startDate: act.startIso,
      dueDate: act.dueIso,
      // "Overdue" is automatic, so the form starts from In Progress
      status: act.status === "Overdue" ? "In Progress" : act.status,
      targetTitle: act.linkedTarget === "No linked target" ? "" : act.linkedTarget,
      targetValue: act.targetValue > 0 ? String(act.targetValue) : "",
      targetUnit: act.targetUnit || "Beneficiaries",
    });
  }

  function toggleEditStaff(id: string) {
    setEditForm((prev) => {
      if (!prev) return prev;
      const next = prev.assignedToIds.includes(id)
        ? prev.assignedToIds.filter((x) => x !== id)
        : [...prev.assignedToIds, id];
      return {
        ...prev,
        assignedToIds: next,
        assignedToId: next[0] ?? "",
      };
    });
  }

  function handleSaveEditActivity(e: FormEvent) {
    e.preventDefault();
    if (!editForm) return;
    if (!editForm.title.trim()) return setEditError("Activity name is required.");
    if (editForm.assignedToIds.length === 0) {
      return setEditError("Please select at least one assigned staff member.");
    }
    if (!editForm.startDate || !editForm.dueDate) return setEditError("Start date and due date are required.");
    if (editForm.dueDate < editForm.startDate) return setEditError("Due date cannot be before the start date.");

    const rawTargetVal = editForm.targetValue.trim();
    const parsedTargetVal = rawTargetVal ? Number(rawTargetVal) : undefined;
    if (parsedTargetVal !== undefined && (!Number.isFinite(parsedTargetVal) || parsedTargetVal <= 0)) {
      return setEditError("Activity target goal must be greater than 0.");
    }

    startSaving(async () => {
      const res = await updateActivity({
        id: editForm.id,
        title: editForm.title,
        description: editForm.description,
        assignedToId: editForm.assignedToIds[0],
        assignedToIds: editForm.assignedToIds,
        startDate: editForm.startDate,
        dueDate: editForm.dueDate,
        status: editForm.status,
        targetTitle: editForm.targetTitle.trim() || editForm.title.trim(),
        targetValue: parsedTargetVal,
        targetUnit: editForm.targetUnit.trim() || "Beneficiaries",
      });
      if (!res.ok) return setEditError(res.error);

      await loadData();
      setEditForm(null);
      setNotification({ type: "success", message: "Activity and target updated." });
    });
  }

  function handleQuickStatusChange(actId: string, newStatus: EditableStatus) {
    setViewError("");
    startSaving(async () => {
      const res = await setActivityStatus(actId, newStatus);
      if (!res.ok) return setViewError(res.error);
      await loadData();
    });
  }

  function handleConfirmWorkUpdate(actId: string, updateId: string) {
    const act = activities.find((a) => a.id === actId);
    if (!act) return;
    setViewError("");

    startSaving(async () => {
      const res = await confirmWorkUpdate(updateId);
      if (!res.ok) return setViewError(res.error);

      await loadData();
      setNotification({
        type: "success",
        message: res.data.targetTitle
          ? `Staff work update approved! Linked target (${res.data.targetTitle}) was updated in Target vs Actual, and the verified evidence was published to Documents ('Field Verification & Evidence') for donors.`
          : "Staff work update confirmed! The verified evidence was published to Documents ('Field Verification & Evidence') for donors.",
      });
    });
  }

  function openRejectUpdate(update: WorkUpdate) {
    setRejectTarget(update);
    setRejectReason("");
    setRejectError("");
  }

  function confirmRejectUpdate() {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError("A reason is required so the staff member knows what to fix.");
      return;
    }
    const update = rejectTarget;
    startSaving(async () => {
      const res = await rejectWorkUpdate(update.id, rejectReason);
      if (!res.ok) return setRejectError(res.error);
      await loadData();
      setRejectTarget(null);
      setNotification({
        type: "warn",
        message: `${update.submittedBy} will see your reason and can send a corrected update. It was not added to the target.`,
      });
    });
  }

  function openEditUpdate(act: ActivityItem, update: WorkUpdate) {
    setEditUpdateError("");
    setEditUpdate({
      id: update.id,
      note: update.note,
      increment: update.targetIncrement !== undefined ? String(update.targetIncrement) : "",
      canHaveNumber: !!act.linkedTargetId,
      targetName: act.linkedTarget,
    });
  }

  function saveEditUpdate(e: FormEvent) {
    e.preventDefault();
    if (!editUpdate) return;
    if (!editUpdate.note.trim()) return setEditUpdateError("The work note cannot be empty.");
    const raw = editUpdate.increment.trim();
    const value = raw === "" ? null : Number(raw);
    if (value !== null && !(value > 0)) return setEditUpdateError("The number must be greater than 0.");

    startSaving(async () => {
      const res = await editWorkUpdate({ id: editUpdate.id, note: editUpdate.note, targetIncrement: value });
      if (!res.ok) return setEditUpdateError(res.error);
      await loadData();
      setEditUpdate(null);
      setNotification({
        type: "success",
        message: "Staff update edited. The staff member was told and the change is in the activity history.",
      });
    });
  }

  if (loading) {
    return (
      <>
        <ManagerTopBar
          title="Activities"
          subtitle="Manage project activities and staff assignments."
        />
        <PortalPageSkeleton />
      </>
    );
  }
  if (loadError) {
    return <main className="p-8 text-sm font-semibold text-rose-600">{loadError}</main>;
  }

  return (
    <>
      {/* 1. Header with TopBar */}
      <ManagerTopBar
        title="Activities"
        subtitle="Manage project activities and staff assignments."
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top Header Row with PM Badge and + Add Activity Button */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">Activities</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage project activities and staff assignments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setFilterReview((v) => !v)}
              aria-pressed={filterReview}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                filterReview
                  ? "border-amber-400 bg-amber-100 text-amber-900"
                  : pendingReviewCount > 0
                  ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {pendingReviewCount} staff {pendingReviewCount === 1 ? "update" : "updates"} to review
              {filterReview && <span className="text-[10px] font-semibold">(filtered)</span>}
            </button>
            <div className="flex items-center gap-2 rounded-xl bg-slate-100 border border-slate-200/80 px-3 py-2 text-xs font-bold text-slate-700">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-black text-white">
                PM
              </span>
              <span>Project Manager</span>
            </div>

            <button
              type="button"
              onClick={openAddModal}
              disabled={projects.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Add Activity
            </button>
          </div>
        </div>

        {projects.length === 0 && (
          <p className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center text-xs text-slate-500">
            No projects yet. Create a project first, then add its activities here.
          </p>
        )}

        {/* Notification Toast Banner */}
        {notification && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-sm animate-in fade-in ${
              notification.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${
                  notification.type === "success" ? "bg-emerald-600" : "bg-amber-600"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <p className="text-xs font-semibold leading-relaxed">{notification.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              aria-label="Dismiss message"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/50 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Unified Evidence Flow Callout */}
        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/70 via-white to-blue-50/40 p-4.5 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-bold">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="font-bold text-slate-950">Integrated Activity Evidence & Results Flow</p>
                <p className="text-slate-600 mt-0.5 leading-relaxed">
                  Field staff upload work notes and photos here. When you confirm an activity update,
                  the actual count is automatically updated in <strong>Target vs Actual</strong> and confirmed
                  proof is published to <strong>Documents Hub (&quot;Field Verification &amp; Evidence&quot;)</strong> for donor visibility.
                </p>
              </div>
            </div>

            <Link
              href="/manager/documents"
              className="inline-flex items-center gap-1.5 self-start md:self-auto rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 transition shadow-2xs shrink-0"
            >
              <Files className="h-3.5 w-3.5 text-blue-600" />
              Documents Hub
            </Link>
          </div>
        </div>

        {/* 2. Four Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Activities"
            value={totalActivities}
            note="Operational field tasks"
            icon={<ListTodo className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="Assigned Staff"
            value={assignedStaffCount}
            note="Field & technical officers"
            icon={<User className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="In Progress"
            value={inProgressCount}
            note="Actively executing"
            icon={<Clock className="h-5 w-5" />}
            tone="amber"
          />
          <StatCard
            label="Overdue"
            value={overdueCount}
            note="Past the due date"
            icon={<AlertCircle className="h-5 w-5" />}
            tone="rose"
            danger={overdueCount > 0}
          />
        </div>

        {/* 3. Search and Filters Row */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative w-full lg:flex-1 lg:min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search activity name / project / staff..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2 text-xs font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Project:</span>
              <select
                value={filterProject}
                onChange={(e) => setFilterProject(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All Projects">All Projects</option>
                {projectNames.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Staff:</span>
              <select
                value={filterStaff}
                onChange={(e) => setFilterStaff(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All Staff">All Staff</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Status:</span>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All Status">All Status</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Overdue">Overdue</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>
        </div>

        {/* 4. Activity List */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Activity List</h3>
            <span className="text-xs font-medium text-slate-500">
              Showing {filteredActivities.length} of {totalActivities} activities
            </span>
          </div>

          <div className="flex flex-col gap-3">
            {filteredActivities.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
                {totalActivities === 0 ? "No activities yet." : "No activities match your filters."}
              </div>
            ) : (
              filteredActivities.map((act) => (
                <div
                  key={act.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:border-slate-300 transition flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black tracking-wider text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-md">
                      {act.code}
                    </span>
                    <div className="flex items-center gap-2">
                      {act.pendingUpdates > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                          <Clock className="h-3 w-3" />
                          {act.pendingUpdates} awaiting review
                        </span>
                      )}
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusPill(act.status)}`}>
                        {act.status}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-slate-900 leading-snug">{act.title}</h4>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">{act.projectName}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700">
                        {act.assignedStaff.charAt(0)}
                      </div>
                      <span>{act.assignedStaff}</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {act.startDate} – {act.dueDate}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Target className="h-3.5 w-3.5 text-blue-600" />
                      <span className="text-slate-500">Target:</span>
                      <strong className="text-slate-800">{act.linkedTarget}</strong>
                      {act.targetValue > 0 && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-bold text-blue-700 border border-blue-200">
                          {act.verifiedActual} / {act.targetValue} {act.targetUnit}
                        </span>
                      )}
                      {act.pendingActual > 0 && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                          +{act.pendingActual} pending
                        </span>
                      )}
                    </div>
                  </div>

                  {act.targetValue > 0 && (() => {
                    const targetPct = computeTargetProgressInt(
                      act.verifiedActual,
                      act.targetValue
                    );
                    return (
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-600">
                          Target vs Actual:{" "}
                          <strong className="text-emerald-700">
                            {act.verifiedActual.toLocaleString()} {act.targetUnit}
                          </strong>{" "}
                          of {act.targetValue.toLocaleString()} {act.targetUnit} verified (
                          {targetPct}%)
                        </span>
                        <Link
                          href="/manager/target"
                          className="text-[11px] font-bold text-blue-600 hover:underline"
                        >
                          Open Target vs Actual →
                        </Link>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${targetPct}%` }}
                        />
                      </div>
                    </div>
                    );
                  })()}

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 mt-1">
                    <div className="flex items-center gap-2">
                      {act.evidencePhotos.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPreviewPhoto(act.evidencePhotos[0])}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          <Eye className="h-3 w-3" />
                          <span>
                            {act.evidencePhotos.length} Evidence {act.evidencePhotos.length === 1 ? "Photo" : "Photos"}
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {act.donorReviews.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                          {act.donorReviews.length} {act.donorReviews.length === 1 ? "Review" : "Reviews"}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(act)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setViewError("");
                          setViewingActivity(act);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                      >
                        <span>View Details</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      {/* MODAL 1: Add Activity */}
      {isAddModalOpen && (
        <Modal
          title="Add Activity"
          subtitle="Create a project activity and assign it to staff."
          maxWidth="max-w-lg"
          onClose={() => setIsAddModalOpen(false)}
        >
          <form onSubmit={handleCreateActivity} className="p-6 flex flex-col gap-4 text-sm overflow-y-auto max-h-[80vh]">
            <div>
              <label className="block">
                <span className={labelCls}>
                  Project <span className="text-rose-500">*</span>
                </span>
                <select
                  value={newProjectId}
                  onChange={(e) => {
                    setNewProjectId(e.target.value);
                    setNewLinkedTargetId("");
                  }}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="">Select Project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <p className="mt-1 text-[11px] text-slate-400">
                Need a new project? Create it from the Projects page first.
              </p>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>
                  Activity Name <span className="text-rose-500">*</span>
                </span>
                <input
                  type="text"
                  placeholder="Enter activity name..."
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Description</span>
                <textarea
                  rows={3}
                  placeholder="Describe what needs to be done..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className={`${inputCls} resize-none`}
                />
              </label>
            </div>

            <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={labelCls}>
                  Activity Target (Beneficiaries / Output) <span className="text-rose-500">*</span>
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
                  {[
                    { id: "create" as const, label: "Set Target" },
                    { id: "existing" as const, label: "Link Existing" },
                    { id: "none" as const, label: "None" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setNewTargetMode(m.id)}
                      className={`rounded-md px-2.5 py-1 cursor-pointer transition ${
                        newTargetMode === m.id
                          ? "bg-blue-600 text-white"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {newTargetMode === "create" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600">
                        Target Value <span className="text-rose-500">*</span>
                      </span>
                      <input
                        type="number"
                        min={1}
                        step="any"
                        placeholder="e.g. 100"
                        value={newTargetValue}
                        onChange={(e) => setNewTargetValue(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600">
                        Unit <span className="text-rose-500">*</span>
                      </span>
                      <input
                        type="text"
                        placeholder="e.g. Beneficiaries, Students"
                        value={newTargetUnit}
                        onChange={(e) => setNewTargetUnit(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Target Indicator Name (optional — defaults to activity name)
                    </span>
                    <input
                      type="text"
                      placeholder="e.g. Rural students trained in digital literacy"
                      value={newTargetTitle}
                      onChange={(e) => setNewTargetTitle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                </div>
              )}

              {newTargetMode === "existing" && (
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Choose Existing Project Target
                  </span>
                  <select
                    value={newLinkedTargetId}
                    onChange={(e) => setNewLinkedTargetId(e.target.value)}
                    disabled={!newProjectId}
                    className={`${inputCls} bg-white cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-50`}
                  >
                    <option value="">
                      {newProjectId
                        ? targetsForNewProject.length > 0
                          ? "Choose a target"
                          : "No existing targets in this project yet"
                        : "Choose a project first"}
                    </option>
                    {targetsForNewProject.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.targetValue} {t.unit})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {newTargetMode === "none" && (
                <p className="text-[11px] text-slate-500">
                  Without a target, staff can only upload notes and photos without beneficiary counts.
                </p>
              )}
            </div>

            <div>
              <span className={labelCls}>
                Assigned Staff (select one or more) <span className="text-rose-500">*</span>
              </span>
              {staff.length === 0 ? (
                <p className="mt-1 text-xs text-slate-400">No active staff available in your organization.</p>
              ) : (
                <div className="mt-1.5 flex max-h-36 flex-wrap gap-2 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
                  {staff.map((s) => {
                    const checked = newStaffIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleNewStaff(s.id)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          checked
                            ? "border-blue-500 bg-blue-50 text-blue-800"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span>{checked ? "✓" : "+"}</span>
                        <span>{s.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="mt-1 text-[11px] text-slate-400">
                {newStaffIds.length} staff member{newStaffIds.length === 1 ? "" : "s"} selected
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>
                  Start Date <span className="text-rose-500">*</span>
                </span>
                <input
                  type="date"
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className={labelCls}>
                  Due Date <span className="text-rose-500">*</span>
                </span>
                <input
                  type="date"
                  value={newDueDate}
                  min={newStartDate || undefined}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {isSaving ? "Saving…" : "Create Activity"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 2: View Activity Details */}
      {viewingActivity && (
        <Modal
          title={viewingActivity.title}
          subtitle={`${viewingActivity.code} · ${viewingActivity.projectName}`}
          maxWidth="max-w-2xl"
          onClose={() => setViewingActivity(null)}
        >
          <div className="p-6 flex flex-col gap-5 text-sm overflow-y-auto max-h-[82vh]">
            {/* Header Status & Quick Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/80 p-4">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-slate-500">Status:</span>
                <span className={`text-xs font-bold px-3 py-1 rounded-full border ${statusPill(viewingActivity.status)}`}>
                  {viewingActivity.status}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-400 font-medium text-[11px]">Change:</span>
                {EDITABLE_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleQuickStatusChange(viewingActivity.id, st)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                      viewingActivity.status === st
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            {viewingActivity.status === "Overdue" && (
              <p className="-mt-3 text-[11px] text-rose-700">
                Overdue is set automatically when the due date has passed and the activity is not completed.
              </p>
            )}

            {viewError && (
              <p role="alert" className="flex items-center gap-1 text-xs font-semibold text-rose-600">
                <AlertCircle className="h-3.5 w-3.5" />
                {viewError}
              </p>
            )}

            {/* Core Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="flex flex-col gap-1 p-3.5 rounded-xl border border-slate-100 bg-white">
                <span className="text-slate-400 uppercase tracking-wide font-bold text-[10px]">Assigned Staff</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                    {viewingActivity.assignedStaff.charAt(0)}
                  </div>
                  <span className="font-bold text-slate-900 text-sm">{viewingActivity.assignedStaff}</span>
                </div>
              </div>

              <div className="flex flex-col gap-1 p-3.5 rounded-xl border border-slate-100 bg-white">
                <span className="text-slate-400 uppercase tracking-wide font-bold text-[10px]">Schedule</span>
                <div className="flex items-center gap-1.5 text-slate-900 font-bold text-sm mt-0.5">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <span>
                    {viewingActivity.startDate} – {viewingActivity.dueDate}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1 p-3.5 rounded-xl border border-slate-100 bg-white">
                <span className="text-slate-400 uppercase tracking-wide font-bold text-[10px]">Linked Target</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <Target className="h-4 w-4 text-blue-600" />
                  <span className="font-bold text-slate-900 text-sm">{viewingActivity.linkedTarget}</span>
                  <span className="text-[11px] text-slate-400">
                    (Target progress managed via Target vs Actual module)
                  </span>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="text-xs text-slate-700 border-t border-slate-100 pt-3">
              <span className="font-bold text-slate-900 uppercase text-[10px] tracking-wide block mb-1">
                Activity Scope & Description
              </span>
              <p className="leading-relaxed bg-slate-50/60 p-3 rounded-xl border border-slate-100">
                {viewingActivity.description || "No description."}
              </p>
            </div>

            {/* Staff Work Updates */}
            <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
              <span className="font-bold text-slate-900 uppercase text-[10px] tracking-wide">
                Staff Field Work Updates ({viewingActivity.workUpdates.length})
              </span>
              {viewingActivity.workUpdates.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-2">No work updates logged yet by field staff.</p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {viewingActivity.workUpdates.map((update) => {
                    const photoStrip =
                      update.photos.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {update.photos.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setPreviewPhoto(p)}
                              title={p.title}
                              className="group relative h-16 w-20 cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-slate-100 hover:border-blue-400"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={p.url}
                                alt={p.title}
                                loading="lazy"
                                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                              />
                            </button>
                          ))}
                        </div>
                      ) : (
                        update.files.length === 0 && (
                          <p className="text-[11px] font-semibold text-amber-800">No evidence attached to this update.</p>
                        )
                      );

                    const fileList =
                      update.files.length > 0 ? (
                        <ul className="flex flex-col gap-1">
                          {update.files.map((f) => (
                            <li key={f.id}>
                              <a
                                href={f.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                              >
                                <FileText className="h-3 w-3" />
                                <span className="max-w-[260px] truncate">{f.title}</span>
                                <span className="text-slate-400">({f.fileName})</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null;

                    if (update.status === "Pending Review") {
                      return (
                        <div
                          key={update.id}
                          className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col gap-2.5 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded-full">
                              <Clock className="h-3 w-3" />
                              Pending PM Review
                            </span>
                            {update.targetIncrement !== undefined && (
                              <span className="text-xs font-bold text-blue-700 font-mono">
                                Target Result: +{update.targetIncrement} {viewingActivity.linkedTarget}
                              </span>
                            )}
                          </div>
                          <p className="text-slate-800 font-medium leading-relaxed">&quot;{update.note}&quot;</p>
                          {photoStrip}
                          {fileList}
                          <div className="text-[11px] text-slate-500">
                            Submitted by <strong className="text-slate-700">{update.submittedBy}</strong> on {update.date}
                          </div>

                          <div className="pt-2 border-t border-amber-200/80 flex flex-col gap-2.5">
                            <p className="text-[11px] text-slate-600 leading-snug">
                              Confirming will update <strong>{viewingActivity.linkedTarget}</strong> in Target vs Actual and
                              publish the attached photos to{" "}
                              <strong>Documents (&quot;Field Verification & Evidence&quot;)</strong> for donors. You decide after
                              looking at the photos.
                            </p>

                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => openRejectUpdate(update)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </button>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => openEditUpdate(viewingActivity, update)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleConfirmWorkUpdate(viewingActivity.id, update.id)}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {isSaving ? "Working…" : "Approve & Publish"}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    if (update.status === "Needs Correction") {
                      return (
                        <div
                          key={update.id}
                          className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5 text-xs flex flex-col gap-1.5 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-800 bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-full">
                              <AlertCircle className="h-2.5 w-2.5" />
                              Sent back for correction
                            </span>
                            {update.targetIncrement !== undefined && (
                              <span className="text-[11px] font-bold text-slate-500 font-mono">
                                +{update.targetIncrement} (not counted)
                              </span>
                            )}
                          </div>
                          <p className="text-slate-800 leading-relaxed font-medium">&quot;{update.note}&quot;</p>
                          {update.reviewNote && (
                            <p className="text-rose-800">
                              <strong>Reason:</strong> {update.reviewNote}
                            </p>
                          )}
                          <span className="text-[10px] text-slate-400">
                            Logged by <strong className="text-slate-600">{update.submittedBy}</strong> on {update.date} · The staff
                            member can send a corrected update.
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={update.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 text-xs flex flex-col gap-1.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-slate-800 leading-relaxed font-medium">&quot;{update.note}&quot;</p>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            PM Confirmed · Live in Documents
                          </span>
                        </div>
                        {update.photos.length > 0 && photoStrip}
                        {fileList}
                        <span className="text-[10px] text-slate-400 mt-1">
                          Logged by <strong className="text-slate-600">{update.submittedBy}</strong> on {update.date} · Published to Documents Hub & Donor View
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Evidence Photos */}
            <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 uppercase text-[10px] tracking-wide flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                  Evidence Photos & Proof ({viewingActivity.evidencePhotos.length})
                </span>
                <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  In-place Preview
                </span>
              </div>

              {viewingActivity.evidencePhotos.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-2">No evidence files attached yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {viewingActivity.evidencePhotos.map((photo) => (
                    <div
                      key={photo.id}
                      onClick={() => setPreviewPhoto(photo)}
                      className="group relative flex flex-col rounded-xl border border-slate-200 overflow-hidden bg-white shadow-2xs hover:border-blue-400 hover:shadow-xs transition cursor-pointer"
                    >
                      <div className="relative h-28 w-full bg-slate-100 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.url}
                          alt={photo.title}
                          loading="lazy"
                          className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                        />
                        <div className="absolute inset-0 bg-slate-900/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5 text-white text-xs font-bold">
                          <Maximize2 className="h-4 w-4" />
                          <span>View Full Photo</span>
                        </div>
                      </div>
                      <div className="p-2.5 flex flex-col">
                        <span className="text-xs font-bold text-slate-900 truncate">{photo.title}</span>
                        <p className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{photo.caption}</p>
                        <span className="text-[9px] text-slate-400 mt-1">
                          {photo.timestamp} {photo.location && `· ${photo.location}`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Donor Reviews & Feedback */}
            <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
              <span className="font-bold text-slate-900 uppercase text-[10px] tracking-wide flex items-center gap-1.5">
                <MessageSquare className="h-3.5 w-3.5 text-amber-500" />
                Donor Reviews &amp; Replies ({viewingActivity.donorReviews.length})
              </span>

              {viewingActivity.donorReviews.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-1">
                  No donor reviews submitted for this activity yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {viewingActivity.donorReviews.map((rev) => {
                    const draft = replyDrafts[rev.id] ?? rev.managerReply ?? "";
                    return (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5 text-xs space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900">{rev.donorName}</span>
                            {rev.donorOrg && (
                              <span className="text-slate-500"> · {rev.donorOrg}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= rev.rating
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-slate-300"
                                }`}
                              />
                            ))}
                            <span className="ml-1 text-[11px] font-bold text-slate-700">
                              {rev.rating}/5
                            </span>
                          </div>
                        </div>

                        {rev.comment && (
                          <p className="text-slate-800 leading-relaxed">&quot;{rev.comment}&quot;</p>
                        )}
                        <p className="text-[10px] text-slate-400">Reviewed on {rev.date}</p>

                        {rev.managerReply && (
                          <div className="rounded-lg border border-blue-200 bg-blue-50/80 p-2.5 text-blue-900">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-blue-700">
                              Your Reply{rev.repliedAt ? ` · ${rev.repliedAt}` : ""}
                            </p>
                            <p className="mt-0.5 text-xs">{rev.managerReply}</p>
                          </div>
                        )}

                        <div className="pt-1 space-y-1.5">
                          <textarea
                            rows={2}
                            value={draft}
                            onChange={(e) => {
                              setReplyError("");
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [rev.id]: e.target.value,
                              }));
                            }}
                            placeholder="Write a reply to the donor..."
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                          {replyError && (
                            <p className="text-[11px] font-semibold text-rose-600">{replyError}</p>
                          )}
                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={replySavingId === rev.id || !draft.trim()}
                              onClick={async () => {
                                setReplyError("");
                                setReplySavingId(rev.id);
                                const res = await replyToDonorReview(rev.id, draft.trim());
                                setReplySavingId(null);
                                if (!res.ok) {
                                  setReplyError(res.error);
                                  return;
                                }
                                await loadData();
                                setNotification({
                                  type: "success",
                                  message: "Reply sent to donor.",
                                });
                              }}
                              className="cursor-pointer rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                              {replySavingId === rev.id
                                ? "Sending..."
                                : rev.managerReply
                                ? "Update Reply"
                                : "Reply to Donor"}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Activity History Timeline */}
            <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
              <span className="font-bold text-slate-900 uppercase text-[10px] tracking-wide">
                Activity History & Timeline
              </span>
              <div className="flex flex-col border-l-2 border-blue-200 ml-2 pl-3 py-1 space-y-3 text-xs">
                {viewingActivity.history.map((hist) => (
                  <div key={hist.id} className="relative flex flex-col gap-0.5">
                    <span className="absolute -left-[19px] top-1 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-white" />
                    <span className="font-bold text-slate-900 text-xs">{hist.title}</span>
                    {hist.description && <p className="text-slate-600 text-[11px]">{hist.description}</p>}
                    <span className="text-[10px] text-slate-400">{hist.date}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  openEdit(viewingActivity);
                  setViewingActivity(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Activity</span>
              </button>

              <button
                type="button"
                onClick={() => setViewingActivity(null)}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 3: Edit Activity */}
      {editForm && (
        <Modal
          title="Edit Activity"
          subtitle={editForm.code}
          maxWidth="max-w-lg"
          onClose={() => setEditForm(null)}
        >
          <form onSubmit={handleSaveEditActivity} className="p-6 flex flex-col gap-4 text-sm overflow-y-auto max-h-[80vh]">
            <div>
              <span className={labelCls}>Project</span>
              <p className={`${inputCls} bg-slate-50 text-slate-600`}>{editForm.projectName}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                The project cannot be changed because the linked target belongs to it.
              </p>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Activity Name</span>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className={inputCls}
                />
              </label>
            </div>

            <div>
              <span className={labelCls}>Assigned Staff (select one or more)</span>
              {staff.length === 0 ? (
                <p className="mt-1 text-xs text-slate-400">No staff available.</p>
              ) : (
                <div className="mt-1.5 flex max-h-36 flex-wrap gap-2 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
                  {staff.map((s) => {
                    const checked = editForm.assignedToIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleEditStaff(s.id)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          checked
                            ? "border-blue-500 bg-blue-50 text-blue-800"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span>{checked ? "✓" : "+"}</span>
                        <span>{s.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="mt-1 text-[11px] text-slate-400">
                {editForm.assignedToIds.length} staff member{editForm.assignedToIds.length === 1 ? "" : "s"} assigned
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>Start Date</span>
                <input
                  type="date"
                  value={editForm.startDate}
                  onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className={labelCls}>Due Date</span>
                <input
                  type="date"
                  value={editForm.dueDate}
                  min={editForm.startDate || undefined}
                  onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })}
                  className={inputCls}
                />
              </label>
            </div>

            <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 space-y-2.5">
              <span className={labelCls}>Activity Target</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600">Target Goal</span>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    placeholder="e.g. 100"
                    value={editForm.targetValue}
                    onChange={(e) => setEditForm({ ...editForm, targetValue: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600">Unit</span>
                  <input
                    type="text"
                    placeholder="e.g. Beneficiaries"
                    value={editForm.targetUnit}
                    onChange={(e) => setEditForm({ ...editForm, targetUnit: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600">Target Title (optional)</span>
                <input
                  type="text"
                  placeholder="Defaults to activity name"
                  value={editForm.targetTitle}
                  onChange={(e) => setEditForm({ ...editForm, targetTitle: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </label>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Status</span>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value as EditableStatus })}
                  className={`${inputCls} cursor-pointer`}
                >
                  {EDITABLE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <p className="mt-1 text-[11px] text-slate-400">
                Overdue is automatic: it shows when the due date has passed and the activity is not completed.
              </p>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Description</span>
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className={`${inputCls} resize-none`}
                />
              </label>
            </div>

            {editError && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {editError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
              <button
                type="button"
                onClick={() => setEditForm(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {isSaving ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: Reject a staff work update */}
      {rejectTarget && (
        <Modal
          title="Reject Staff Update"
          subtitle={`Submitted by ${rejectTarget.submittedBy}`}
          onClose={() => setRejectTarget(null)}
        >
          <div className="flex flex-col gap-4 p-6">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              <p className="font-medium text-slate-800">&quot;{rejectTarget.note}&quot;</p>
              <p className="mt-1 text-[11px] text-slate-400">{rejectTarget.date}</p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="reject-update-reason" className="text-xs font-bold text-slate-800">
                  Reason <span className="text-rose-600">*</span>
                </label>
                <span className="text-[11px] text-slate-400">Mandatory</span>
              </div>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {rejectionPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setRejectReason(preset);
                      setRejectError("");
                    }}
                    className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-left text-[11px] text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
              <textarea
                id="reject-update-reason"
                rows={3}
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  if (e.target.value.trim()) setRejectError("");
                }}
                placeholder="Explain what is wrong so it can be corrected..."
                className={`w-full rounded-xl border p-3 text-xs text-slate-800 placeholder-slate-400 outline-none transition focus:bg-white focus:ring-2 ${
                  rejectError
                    ? "border-rose-400 bg-rose-50/30 focus:ring-rose-100"
                    : "border-slate-300 bg-slate-50/50 focus:border-rose-600 focus:ring-rose-100"
                }`}
              />
              {rejectError && (
                <p role="alert" className="mt-1 flex items-center gap-1 text-xs font-semibold text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {rejectError}
                </p>
              )}
            </div>

            <div className="mt-1 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRejectUpdate}
                disabled={isSaving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-4 w-4" />
                {isSaving ? "Saving…" : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL: Edit a pending staff work update */}
      {editUpdate && (
        <Modal
          title="Edit Staff Update"
          subtitle="Fix the note or number before approving"
          onClose={() => setEditUpdate(null)}
        >
          <form onSubmit={saveEditUpdate} className="flex flex-col gap-4 p-6 text-sm">
            <label className="block">
              <span className={labelCls}>Work note</span>
              <textarea
                rows={4}
                value={editUpdate.note}
                onChange={(e) => setEditUpdate({ ...editUpdate, note: e.target.value })}
                className={`${inputCls} resize-none`}
              />
            </label>

            <label className="block">
              <span className={labelCls}>Number to add to the target</span>
              <input
                type="number"
                min="1"
                disabled={!editUpdate.canHaveNumber}
                placeholder={editUpdate.canHaveNumber ? "e.g. 50" : "No linked target"}
                value={editUpdate.increment}
                onChange={(e) => setEditUpdate({ ...editUpdate, increment: e.target.value })}
                className={`${inputCls} disabled:bg-slate-50`}
              />
              <span className="mt-1 block text-[11px] text-slate-400">
                {editUpdate.canHaveNumber
                  ? `Added to "${editUpdate.targetName}" only after you approve. Leave empty to add nothing.`
                  : "This activity has no linked target."}
              </span>
            </label>

            <p className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-[11px] text-blue-900">
              The staff member is told about the change, and the old and new number are saved in the activity history.
            </p>

            {editUpdateError && (
              <p role="alert" className="flex items-center gap-1 text-xs font-semibold text-rose-600">
                <AlertCircle className="h-3.5 w-3.5" />
                {editUpdateError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setEditUpdate(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {isSaving ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 4: In-place photo viewer (no download needed) */}
      {previewPhoto && (
        <Modal
          title={previewPhoto.title}
          subtitle={previewPhoto.location || "Activity Field Evidence"}
          maxWidth="max-w-2xl"
          onClose={() => setPreviewPhoto(null)}
        >
          <div className="p-5 flex flex-col gap-4">
            <div className="relative w-full max-h-[60vh] bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewPhoto.url}
                alt={previewPhoto.title}
                className="w-full max-h-[60vh] object-contain rounded-xl"
              />
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm">{previewPhoto.title}</span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  Field Photo Evidence
                </span>
              </div>
              <p className="text-slate-600 text-xs mt-0.5">{previewPhoto.caption}</p>
              <div className="flex items-center gap-4 text-slate-400 text-[11px] pt-1 border-t border-slate-200/60 mt-1">
                <span>
                  Timestamp: <strong className="text-slate-700">{previewPhoto.timestamp}</strong>
                </span>
                {previewPhoto.location && (
                  <span>
                    Location: <strong className="text-slate-700">{previewPhoto.location}</strong>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-[11px] text-slate-400">
                Viewing field evidence directly in SAKSHYA. No download required.
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}