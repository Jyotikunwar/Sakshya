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
  Target,
  CheckCircle2,
  Clock,
  Plus,
  Eye,
  X,
  Check,
  FolderKanban,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  ImageIcon,
  Maximize2,
  Layers,
  BarChart3,
  Award,
  Coins,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import {
  getTargetPageData,
  createTarget,
  approveUpdate,
  rejectUpdate,
} from "@/app/actions/manager/target";
import type {
  ShownStatus,
  TargetLevel,
  EvidencePhoto,
  StaffUpdate,
  TargetItem,
  ProjectInfo,
  ActivityOption,
  ActivityComparisonRow,
  StaffMember,
} from "@/app/actions/manager/target";
import { FileText, ExternalLink } from "lucide-react";
/* ------------------------------------------------------------------ */
/* UI constants (these are not data, so they stay here)                */
/* ------------------------------------------------------------------ */

const rejectionPresets = [
  "Evidence photo is unclear or does not match the reported number.",
  "Attendance sheet or inspection report is missing.",
  "The reported number is higher than what the evidence shows.",
  "Photo has no date or location.",
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";
const labelCls = "text-xs font-bold text-slate-700 uppercase tracking-wide";

// NPR in lakh/crore format, for example NPR 1,923
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;
const round1 = (n: number) => Math.round(n * 10) / 10;
const singular = (unit: string) => (unit.endsWith("s") ? unit.slice(0, -1) : unit);
const shortName = (name: string) =>
  name.replace("Community ", "").replace(" Initiative", "");

function rawPercent(t: TargetItem) {
  return t.target > 0 ? round1((t.actual / t.target) * 100) : 0;
}

// Overall progress = weighted average of each target's achievement, capped at 100% per target.
function overallProgress(list: TargetItem[]) {
  const totalWeight = list.reduce((s, t) => s + t.weight, 0);
  if (totalWeight === 0) return 0;
  const sum = list.reduce(
    (s, t) => s + t.weight * Math.min(t.target > 0 ? t.actual / t.target : 0, 1),
    0
  );
  return round1((sum / totalWeight) * 100);
}

// How much of the project time has passed (informational only, not an alert).
function expectedPct(start: string, end: string) {
  const s = Date.parse(start);
  const e = Date.parse(end);
  const t = Date.now();
  if (!(e > s)) return 0;
  return Math.round(Math.max(0, Math.min(1, (t - s) / (e - s))) * 100);
}

function statusOf(t: TargetItem, pending: Map<string, StaffUpdate>): ShownStatus {
  if (t.status === "Achieved") return "Achieved";
  if (t.status === "Delayed") return "Delayed";
  if (pending.has(t.id) || t.pendingCount > 0) return "Pending Review";
  return t.status;
}

const statusStyle: Record<ShownStatus, string> = {
  Achieved: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  "Pending Review": "bg-amber-50 text-amber-700 border border-amber-200",
  "In Progress": "bg-blue-50 text-blue-700 border border-blue-200",
  "Not Started": "bg-slate-100 text-slate-600 border border-slate-200",
  Delayed: "bg-rose-50 text-rose-700 border border-rose-200",
};

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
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
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EvidenceImage({ photo, className }: { photo: EvidencePhoto; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={photo.url} alt={photo.title} className={className} loading="lazy" />;
}

function PhotoCard({
  photo,
  onOpen,
  tall = false,
}: {
  photo: EvidencePhoto;
  onOpen: (p: EvidencePhoto) => void;
  tall?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(photo)}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-2xs transition hover:border-blue-400 hover:shadow-xs cursor-pointer"
    >
      <div className={`relative w-full overflow-hidden bg-slate-100 ${tall ? "h-32" : "h-24"}`}>
        <EvidenceImage
          photo={photo}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 flex items-center justify-center gap-1 bg-slate-900/30 text-[11px] font-bold text-white opacity-0 transition group-hover:opacity-100">
          <Maximize2 className="h-3.5 w-3.5" />
          Preview
        </div>
      </div>
      <div className="flex flex-col p-2">
        <span className="truncate text-[11px] font-bold text-slate-900">{photo.title}</span>
        <span className="truncate text-[10px] text-slate-400">{photo.timestamp}</span>
        <span className="truncate text-[10px] text-slate-500">
          {photo.location ? `Location: ${photo.location}` : "No location recorded"}
        </span>
      </div>
    </button>
  );
}

function StatusBadge({ status }: { status: ShownStatus }) {
  return (
    <span className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold ${statusStyle[status]}`}>
      {status}
    </span>
  );
}

function LevelBadge({ level }: { level: TargetLevel }) {
  return (
    <span
      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${
        level === "Outcome"
          ? "border-violet-200 bg-violet-50 text-violet-700"
          : "border-slate-200 bg-slate-50 text-slate-600"
      }`}
    >
      {level}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  note,
  icon,
  tone,
  labelTone,
}: {
  label: string;
  value: number;
  note: string;
  icon: ReactNode;
  tone: string;
  labelTone: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
      <div className="flex min-w-0 flex-col gap-1">
        <span className={`text-xs font-semibold uppercase tracking-wide ${labelTone}`}>{label}</span>
        <span className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{value}</span>
        <span className="truncate text-xs text-slate-400">{note}</span>
      </div>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${tone}`}>
        {icon}
      </span>
    </div>
  );
}

type ChartRow = {
  key: string;
  label: string;
  sub: string;
  percent: number; // capped at 100 for the bar
  raw: number; // real percent, can be above 100
  expected?: number;
  caption: string;
  lines: string[];
  right: string;
  onClick: () => void;
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function TargetVsActualPage() {
  // Data from the database (loaded by server actions)
  const [targets, setTargets] = useState<TargetItem[]>([]);
  const [staffUpdates, setStaffUpdates] = useState<StaffUpdate[]>([]);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [activities, setActivities] = useState<ActivityOption[]>([]);
  const [activityComparisons, setActivityComparisons] = useState<ActivityComparisonRow[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSaving, startSaving] = useTransition();

  const PROJECTS = useMemo(() => projects.map((p) => p.name), [projects]);

  const [selectedProject, setSelectedProject] = useState("All Projects");
  const [selectedStatus, setSelectedStatus] = useState<"All Status" | ShownStatus>("All Status");
  const [chartView, setChartView] = useState<"column" | "horizontal">("column");

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [reviewingUpdate, setReviewingUpdate] = useState<StaffUpdate | null>(null);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [rejectingUpdate, setRejectingUpdate] = useState<StaffUpdate | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [viewingTarget, setViewingTarget] = useState<TargetItem | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<EvidencePhoto | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "warn";
    title: string;
    message: string;
  } | null>(null);

  // New target form (newStaff holds the staff user id)
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newProject, setNewProject] = useState("");
  const [newActivityId, setNewActivityId] = useState("");
  const [newLevel, setNewLevel] = useState<TargetLevel>("Output");
  const [newTargetVal, setNewTargetVal] = useState("");
  const [newUnit, setNewUnit] = useState("students");
  const [newWeight, setNewWeight] = useState("");
  const [newStaff, setNewStaff] = useState("");
  const [newDeadline, setNewDeadline] = useState("2026-12-31");
  const [formError, setFormError] = useState("");

  // Load everything from the database
  async function loadData() {
    const res = await getTargetPageData();
    if (!res.ok) {
      setLoadError(res.error);
      setLoading(false);
      return;
    }
    const d = res.data;
    setProjects(d.projects);
    setActivities(d.activities);
    setActivityComparisons(d.activityComparisons);
    setStaff(d.staff);
    setTargets(d.targets);
    setStaffUpdates(d.staffUpdates);
    setCurrentUser(d.currentUser);
    setNewProject((p) => p || d.projects[0]?.name || "");
    setNewStaff((s) => s || d.staff[0]?.id || "");
    setLoadError("");
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    getTargetPageData().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setLoadError(res.error);
        setLoading(false);
        return;
      }
      const d = res.data;
      setProjects(d.projects);
      setActivities(d.activities);
      setActivityComparisons(d.activityComparisons);
      setStaff(d.staff);
      setTargets(d.targets);
      setStaffUpdates(d.staffUpdates);
      setCurrentUser(d.currentUser);
      setNewProject((p) => p || d.projects[0]?.name || "");
      setNewStaff((s) => s || d.staff[0]?.id || "");
      setLoadError("");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Staff updates waiting for approval, one per target
  const pendingByTarget = useMemo(() => {
    const map = new Map<string, StaffUpdate>();
    staffUpdates.forEach((u) => {
      if (u.status === "Pending Review" && !map.has(u.targetId)) map.set(u.targetId, u);
    });
    return map;
  }, [staffUpdates]);

  // Summary numbers (follow the project filter)
  const scopeTargets = useMemo(
    () =>
      selectedProject === "All Projects"
        ? targets
        : targets.filter((t) => t.projectName === selectedProject),
    [targets, selectedProject]
  );
  const scopeUpdates = useMemo(
    () =>
      selectedProject === "All Projects"
        ? staffUpdates
        : staffUpdates.filter((u) => u.projectName === selectedProject),
    [staffUpdates, selectedProject]
  );
  const pendingUpdates = scopeUpdates.filter((u) => u.status === "Pending Review");
  const correctionUpdates = scopeUpdates.filter((u) => u.status === "Needs Correction");

  const totalTargetsCount = scopeTargets.length;
  const achievedCount = scopeTargets.filter((t) => t.status === "Achieved").length;
  const inProgressCount = totalTargetsCount - achievedCount;
  const pendingCount = pendingUpdates.length;

  // Per-project summary
  const projectSummaries = useMemo(() => {
    return projects.map((p) => {
      const proj = p.name;
      const all = targets.filter((t) => t.projectName === proj);
      const main = all.find((t) => t.id === p.mainTargetId);
      const weightTotal = all.reduce((s, t) => s + t.weight, 0);
      return {
        projectName: proj,
        sector: p.sector,
        allTargets: all,
        shownTargets: all.filter(
          (t) => selectedStatus === "All Status" || statusOf(t, pendingByTarget) === selectedStatus
        ),
        totalTargets: all.length,
        achievedTargets: all.filter((t) => t.status === "Achieved").length,
        overall: overallProgress(all),
        weightTotal,
        expected: expectedPct(p.start, p.end),
        spent: p.spent,
        costPerResult: main && main.actual > 0 ? Math.round(p.spent / main.actual) : null,
        costUnit: main ? singular(main.unit) : "result",
        mainTitle: main?.title ?? "",
      };
    });
  }, [projects, targets, selectedStatus, pendingByTarget]);

  // Rows for the chart (projects when "All", targets when one project is chosen)
  const chartRows: ChartRow[] =
    selectedProject === "All Projects"
      ? projectSummaries.map((p) => ({
          key: p.projectName,
          label: shortName(p.projectName),
          sub: p.sector,
          percent: Math.min(p.overall, 100),
          raw: p.overall,
          expected: p.expected,
          caption: `${p.totalTargets} Targets · ${p.overall}%`,
          lines: [
            p.projectName,
            `${p.overall}% overall approved progress`,
            `${p.totalTargets} targets (${p.achievedTargets} achieved)`,
            `Time passed: ${p.expected}%`,
            p.costPerResult !== null
              ? `${npr(p.costPerResult)} per ${p.costUnit}`
              : "No approved result yet",
          ],
          right:
            p.costPerResult !== null
              ? `${npr(p.costPerResult)} per ${p.costUnit}`
              : "No approved result yet",
          onClick: () => setSelectedProject(p.projectName),
        }))
      : targets
          .filter((t) => t.projectName === selectedProject)
          .map((t) => {
            const raw = rawPercent(t);
            const pending = pendingByTarget.get(t.id);
            return {
              key: t.id,
              label: t.title,
              sub: t.assignedStaff,
              percent: Math.min(raw, 100),
              raw,
              caption: `${t.actual.toLocaleString()} / ${t.target.toLocaleString()} ${t.unit}`,
              lines: [
                t.title,
                `${raw}% approved actual`,
                `Target ${t.target.toLocaleString()} · Approved ${t.actual.toLocaleString()} ${t.unit}`,
                `${t.level} · weight ${t.weight}%`,
                ...(pending
                  ? [`+${pending.submittedActual} ${t.unit} waiting for PM approval`]
                  : []),
              ],
              right: `Target ${t.target.toLocaleString()} ${t.unit} · Approved ${t.actual.toLocaleString()} ${t.unit} (${raw}%)`,
              onClick: () => setViewingTarget(t),
            };
          });

  const selectedProjectObj = useMemo(
    () => projects.find((p) => p.name === newProject) ?? null,
    [projects, newProject]
  );
  const activitiesForNewProject = useMemo(
    () =>
      selectedProjectObj
        ? activities.filter((a) => a.projectId === selectedProjectObj.id)
        : [],
    [activities, selectedProjectObj]
  );

  // Add target
  function weightUsed(project: string) {
    return targets.filter((t) => t.projectName === project).reduce((s, t) => s + t.weight, 0);
  }
  const weightLeft = Math.max(0, 100 - weightUsed(newProject));

  function openAddModal() {
    if (selectedProject !== "All Projects") setNewProject(selectedProject);
    setNewActivityId("");
    setNewDescription("");
    setFormError("");
    setIsAddModalOpen(true);
  }

  function handleSaveNewTarget(e: FormEvent) {
    e.preventDefault();
    const value = Number(newTargetVal);
    const weight = Number(newWeight);
    const project = projects.find((p) => p.name === newProject);
    if (!project) return setFormError("Select a project.");
    if (!newTitle.trim()) return setFormError("Target title is required.");
    if (!(value > 0)) return setFormError("Target value must be greater than 0.");
    if (!Number.isInteger(weight) || weight < 1 || weight > 100) {
      return setFormError("Weight must be a whole number from 1 to 100.");
    }
    if (weight > weightLeft) {
      return setFormError(
        `Weights in this project add up to ${weightUsed(newProject)}% already. Only ${weightLeft}% is left, so this weight is too high.`
      );
    }
    if (!newStaff) return setFormError("Choose a staff member.");
    if (!newDeadline) return setFormError("Deadline is required.");

    startSaving(async () => {
      const res = await createTarget({
        projectId: project.id,
        activityId: newActivityId || undefined,
        title: newTitle,
        description: newDescription,
        level: newLevel,
        weight,
        targetValue: value,
        unit: newUnit,
        assignedToId: newStaff,
        deadline: newDeadline,
      });
      if (!res.ok) return setFormError(res.error);

      await loadData();
      setIsAddModalOpen(false);
      setNewTitle("");
      setNewDescription("");
      setNewActivityId("");
      setNewTargetVal("");
      setNewWeight("");
      setFormError("");
      setNotice({
        type: "success",
        title: `${res.data.code} added`,
        message: `${res.data.title} (${newLevel}, weight ${weight}%) was added to ${newProject}. It is recorded in the Audit Log.`,
      });
    });
  }

  // Review, approve, reject
  function openReview(update: StaffUpdate) {
    setReviewError("");
    setReviewFeedback("");
    setReviewingUpdate(update);
  }

  function handleApproveUpdate(update: StaffUpdate) {
    // The person who submitted an update must never approve it (the server checks this too).
    if (update.staffId === currentUser?.id) {
      setReviewError("You submitted this update yourself, so another person must approve it.");
      return;
    }
    const target = targets.find((t) => t.id === update.targetId);
    if (!target) return;

    const previous = target.actual;
    const updated = previous + update.submittedActual;

    startSaving(async () => {
      const res = await approveUpdate(update.id, reviewFeedback);
      if (!res.ok) return setReviewError(res.error);

      await loadData();
      setReviewingUpdate(null);
      setReviewFeedback("");
      setNotice({
        type: "success",
        title: `Approved: +${update.submittedActual} ${update.unit}`,
        message: `${target.title} went from ${previous.toLocaleString()} to ${updated.toLocaleString()} ${update.unit} (${round1(
          target.target > 0 ? (updated / target.target) * 100 : 0
        )}% of target). The graph, overall progress and cost per result now include it. The approval is recorded in the Audit Log.`,
      });
    });
  }

  function openReject(update: StaffUpdate) {
    setReviewingUpdate(null);
    setRejectingUpdate(update);
    setRejectReason("");
    setRejectError("");
  }

  function confirmReject() {
    if (!rejectingUpdate) return;
    const target = rejectingUpdate;
    if (!rejectReason.trim()) {
      setRejectError("A reason is required so the staff member knows what to fix.");
      return;
    }

    startSaving(async () => {
      const res = await rejectUpdate(target.id, rejectReason);
      if (!res.ok) return setRejectError(res.error);

      await loadData();
      setRejectingUpdate(null);
      setNotice({
        type: "warn",
        title: "Update sent back for correction",
        message: `${target.staffName} will see your reason and can submit a corrected update. It is not added to the actual.`,
      });
    });
  }

  /* ---------------- Derived values for modals ---------------- */

  const reviewTarget = reviewingUpdate
    ? targets.find((t) => t.id === reviewingUpdate.targetId)
    : undefined;
  const reviewAfter =
    reviewingUpdate && reviewTarget ? reviewTarget.actual + reviewingUpdate.submittedActual : 0;
  const reviewAfterPct =
    reviewTarget && reviewTarget.target > 0 ? round1((reviewAfter / reviewTarget.target) * 100) : 0;
  const reviewIsOwn = !!reviewingUpdate && reviewingUpdate.staffId === currentUser?.id;
  const reviewMissingLocation = reviewingUpdate
    ? reviewingUpdate.evidencePhotos.filter((p) => !p.location).length
    : 0;

  const detailPending = viewingTarget ? pendingByTarget.get(viewingTarget.id) : undefined;
  const detailProject = viewingTarget
    ? projectSummaries.find((p) => p.projectName === viewingTarget.projectName)
    : undefined;

  // Early returns come after every hook so the hook order never changes
  if (loading) {
    return <main className="p-8 text-sm text-slate-500">Loading targets…</main>;
  }
  if (loadError) {
    return <main className="p-8 text-sm font-semibold text-rose-600">{loadError}</main>;
  }

  return (
    <>
      <ManagerTopBar
        title="Target vs Actual"
        subtitle="Track targets, staff updates and approved results."
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Notice banner */}
        {notice && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-xs shadow-xs animate-in fade-in duration-300 ${
              notice.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${
                  notice.type === "success" ? "bg-emerald-600" : "bg-amber-600"
                }`}
              >
                {notice.type === "success" ? (
                  <Check className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </div>
              <div>
                <p className="text-sm font-bold">{notice.title}</p>
                <p className="mt-0.5 opacity-90">{notice.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
              className="cursor-pointer rounded-lg p-1.5 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Filters and Add Target */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="project-filter" className="text-xs font-semibold text-slate-500">
                Project:
              </label>
              <select
                id="project-filter"
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="cursor-pointer rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="All Projects">All Projects</option>
                {PROJECTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="status-filter" className="text-xs font-semibold text-slate-500">
                Status:
              </label>
              <select
                id="status-filter"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as "All Status" | ShownStatus)}
                className="cursor-pointer rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="All Status">All Status</option>
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Pending Review">Pending Review</option>
                <option value="Delayed">Delayed</option>
                <option value="Achieved">Achieved</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            disabled={projects.length === 0}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            Add Target
          </button>
        </div>

        {projects.length === 0 && (
          <p className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center text-xs text-slate-500">
            No projects yet. Create a project first, then add its targets here.
          </p>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Total Targets"
            value={totalTargetsCount}
            note="Defined project indicators"
            icon={<Target className="h-5 w-5" />}
            tone="border-blue-100 bg-blue-50 text-blue-600"
            labelTone="text-slate-500"
          />
          <SummaryCard
            label="In progress"
            value={inProgressCount}
            note="Not yet at 100%"
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="border-blue-100 bg-blue-50 text-blue-600"
            labelTone="text-blue-700"
          />
          <SummaryCard
            label="Pending Review"
            value={pendingCount}
            note="Staff updates to review"
            icon={<Clock className="h-5 w-5" />}
            tone="border-amber-100 bg-amber-50 text-amber-600"
            labelTone="text-amber-700"
          />
          <SummaryCard
            label="Achieved"
            value={achievedCount}
            note="100% or above reached"
            icon={<Award className="h-5 w-5" />}
            tone="border-emerald-100 bg-emerald-50 text-emerald-600"
            labelTone="text-emerald-700"
          />
        </div>

        {/* Chart */}
        <section className="flex flex-col gap-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Target vs Actual</h3>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                  {chartView === "column" ? "Column graph" : "Horizontal progress"}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                {selectedProject === "All Projects"
                  ? "Overall approved progress of each project (weighted, each target capped at 100%)"
                  : selectedProject}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-xs bg-blue-600" />
                  <span className="font-semibold text-slate-700">Planned target (100%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-xs bg-emerald-500" />
                  <span className="font-semibold text-slate-700">Approved actual</span>
                </div>
                {selectedProject === "All Projects" && chartView === "horizontal" && (
                  <div className="flex items-center gap-1.5">
                    <span className="h-3 w-0.5 bg-amber-500" />
                    <span className="font-semibold text-slate-700">Time passed</span>
                  </div>
                )}
              </div>

              <div className="flex items-center rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setChartView("column")}
                  aria-pressed={chartView === "column"}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                    chartView === "column"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5 text-blue-600" />
                  Column Graph
                </button>
                <button
                  type="button"
                  onClick={() => setChartView("horizontal")}
                  aria-pressed={chartView === "horizontal"}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                    chartView === "horizontal"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 text-slate-600" />
                  Horizontal Bars
                </button>
              </div>
            </div>
          </div>

          {/* Project tabs */}
          <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-100 pb-1">
            <button
              type="button"
              onClick={() => setSelectedProject("All Projects")}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                selectedProject === "All Projects"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All Projects Overview
            </button>
            {PROJECTS.map((proj) => (
              <button
                key={proj}
                type="button"
                onClick={() => setSelectedProject(proj)}
                className={`cursor-pointer whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  selectedProject === proj
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {shortName(proj)}
              </button>
            ))}
          </div>

          {chartRows.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">Nothing to show in the graph yet.</p>
          ) : chartView === "column" ? (
            <div className="flex flex-col gap-6 pt-2">
              <div className="relative h-80 w-full rounded-2xl border border-slate-100 bg-slate-50/60 px-2 pb-4 pt-8 sm:px-6">
                {/* Gridlines */}
                <div className="pointer-events-none absolute inset-x-2 bottom-16 top-8 flex flex-col justify-between sm:inset-x-6">
                  {[100, 75, 50, 25, 0].map((val) => (
                    <div key={val} className="flex w-full items-center gap-2">
                      <span className="w-8 shrink-0 text-right text-[10px] font-bold text-slate-400">
                        {val}%
                      </span>
                      <div className="h-px w-full border-b border-dashed border-slate-200" />
                    </div>
                  ))}
                </div>

                <div className="relative z-10 flex h-full items-end justify-around gap-2 pb-14 pl-10 pr-2 sm:gap-6">
                  {chartRows.map((row) => (
                    <button
                      key={row.key}
                      type="button"
                      onClick={row.onClick}
                      className="group relative flex h-full max-w-[140px] flex-1 cursor-pointer flex-col items-center justify-end"
                    >
                      {/* Tooltip */}
                      <div className="pointer-events-none absolute -top-4 z-30 flex flex-col items-center opacity-0 transition-all duration-200 group-hover:opacity-100">
                        <div className="flex flex-col items-center gap-0.5 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xl">
                          {row.lines.map((line, i) => (
                            <span
                              key={i}
                              className={
                                i === 0
                                  ? "font-bold text-slate-100"
                                  : i === 1
                                  ? "font-bold text-emerald-400"
                                  : "text-[10px] text-slate-300"
                              }
                            >
                              {line}
                            </span>
                          ))}
                        </div>
                        <div className="-mt-1 h-2 w-2 rotate-45 bg-slate-900" />
                      </div>

                      <div className="flex h-full w-full items-end justify-center gap-2 sm:gap-3">
                        {/* Target bar */}
                        <div className="flex h-full max-w-[44px] flex-1 flex-col items-center justify-end">
                          <div
                            className="min-h-[6px] w-full rounded-t-lg bg-blue-600 shadow-xs transition-all duration-300 group-hover:bg-blue-700"
                            style={{ height: "100%" }}
                          />
                          <span className="mt-1 text-[9px] font-bold uppercase text-slate-400">Target</span>
                        </div>

                        {/* Actual bar */}
                        <div className="flex h-full max-w-[44px] flex-1 flex-col items-center justify-end">
                          <span className="mb-1 whitespace-nowrap rounded-md bg-emerald-100/95 px-1.5 py-0.5 text-[10px] font-black text-emerald-800 shadow-2xs sm:text-xs">
                            {row.raw}%
                          </span>
                          <div
                            className="min-h-[6px] w-full rounded-t-lg bg-emerald-500 shadow-xs transition-all duration-300 group-hover:bg-emerald-600"
                            style={{ height: `${row.percent}%` }}
                          />
                          <span className="mt-1 text-[9px] font-bold uppercase text-emerald-700">Actual</span>
                        </div>
                      </div>

                      {/* X-axis label */}
                      <div className="absolute -bottom-12 flex w-full flex-col items-center px-1 text-center">
                        <span className="line-clamp-1 text-xs font-bold text-slate-900 transition group-hover:text-blue-600">
                          {row.label}
                        </span>
                        <span className="max-w-full truncate text-[10px] font-medium text-slate-400">
                          {row.sub}
                        </span>
                        <span className="mt-0.5 whitespace-nowrap rounded-md bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-600">
                          {row.caption}
                        </span>
                        {row.expected !== undefined && (
                          <span className="whitespace-nowrap text-[10px] font-semibold text-amber-700">
                            Time passed: {row.expected}%
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <p className="border-t border-slate-100 px-1 pt-6 text-xs text-slate-500">
                {selectedProject === "All Projects"
                  ? "Click a project column to see its targets. The blue bar is always 100%, so the green bar shows how close the approved actual is."
                  : "Click a target column to see details and evidence."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-6 pt-1">
              <div className="flex flex-col divide-y divide-slate-100">
                {chartRows.map((row) => (
                  <div key={row.key} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{row.label}</span>
                        <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {row.sub}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span>{row.right}</span>
                        <button
                          type="button"
                          onClick={row.onClick}
                          className="inline-flex cursor-pointer items-center gap-1 font-bold text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {selectedProject === "All Projects" ? "View targets" : "View details"}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex h-4 w-full items-center overflow-hidden rounded-md bg-slate-100">
                        <div className="flex h-full w-full items-center justify-end rounded-md bg-blue-600 pr-2 text-[10px] font-bold text-white">
                          100% planned target
                        </div>
                      </div>
                      <div className="relative flex h-4 w-full items-center overflow-hidden rounded-md bg-slate-100">
                        <div
                          className="flex h-full min-w-[48px] shrink-0 items-center justify-end rounded-md bg-emerald-500 pr-2 text-[10px] font-bold text-white transition-all duration-300"
                          style={{ width: `${row.percent}%` }}
                        >
                          {row.raw}%
                        </div>
                        {row.expected !== undefined && (
                          <div
                            className="absolute top-0 h-full w-0.5 bg-amber-500"
                            style={{ left: `${row.expected}%` }}
                            title={`Time passed: ${row.expected}%`}
                          />
                        )}
                      </div>
                      {row.expected !== undefined && (
                        <span className="text-[11px] font-semibold text-amber-700">
                          Time passed: {row.expected}% of the project period
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between border-t border-slate-200/80 px-1 pt-2 text-[11px] font-semibold text-slate-400">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] italic text-slate-400">
              Actual values change only after the Project Manager approves a staff update.
            </p>
            {selectedProject !== "All Projects" && (
              <button
                type="button"
                onClick={() => setSelectedProject("All Projects")}
                className="cursor-pointer self-start text-xs font-bold text-blue-600 hover:underline sm:self-auto"
              >
                ← Back to All Projects
              </button>
            )}
          </div>
        </section>

        {/* Pending staff updates */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">Pending Staff Updates</h3>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                {pendingUpdates.length} {pendingUpdates.length === 1 ? "Update" : "Updates"}
              </span>
            </div>
            <span className="hidden text-xs text-slate-500 sm:inline">
              Photos open here, no download needed
            </span>
          </div>

          <div className="flex flex-col divide-y divide-slate-100">
            {pendingUpdates.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No pending staff updates awaiting review{selectedProject === "All Projects" ? "" : ` for ${selectedProject}`}.
              </p>
            ) : (
              pendingUpdates.map((update) => {
                const tgt = targets.find((t) => t.id === update.targetId);
                const own = update.staffId === currentUser?.id;
                return (
                  <div key={update.id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{update.indicatorTitle}</h4>
                          <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            Pending
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">· {update.projectName}</span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Submitted by <strong className="text-slate-800">{update.staffName}</strong> · Submission date:{" "}
                          <strong className="text-slate-700">{update.submissionDate}</strong> · Logged {update.submittedDate}
                          {update.activityTitle && (
                            <span className="ml-1 font-semibold text-blue-700">· {update.activityTitle}</span>
                          )}
                        </p>
                        {update.description && (
                          <p className="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                            &quot;{update.description}&quot;
                          </p>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                          <span>
                            Submitted actual: <strong className="font-bold text-emerald-700">+{update.submittedActual} {update.unit}</strong>
                          </span>
                          {tgt && (
                            <span>
                              Would make it <strong className="text-slate-900">{(tgt.actual + update.submittedActual).toLocaleString()} / {tgt.target.toLocaleString()}</strong>
                            </span>
                          )}
                          <span>
                            Evidence: <span className="font-medium text-slate-800">{update.evidenceName}</span>
                          </span>
                        </div>
                        {own && (
                          <p className="mt-1 text-[11px] font-semibold text-rose-600">
                            You submitted this one, so someone else must approve it.
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {update.evidencePhotos.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(update.evidencePhotos[0])}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5 text-blue-600" />
                            View Photo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openReview(update)}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
                        >
                          Review Update
                        </button>
                      </div>
                    </div>

                    {update.evidencePhotos.length > 0 && (
                      <div className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                          Attached photos ({update.evidencePhotos.length}) · click to preview
                        </span>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {update.evidencePhotos.map((photo) => (
                            <PhotoCard key={photo.id} photo={photo} onOpen={setPreviewPhoto} />
                          ))}
                        </div>
                      </div>
                    )}
                    {update.evidenceDocuments.length > 0 && (
                      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                        {update.evidenceDocuments.map((doc) => (
                          <a
                            key={doc.id}
                            href={doc.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>{doc.title}</span>
                            <ExternalLink className="h-3 w-3 text-slate-400" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Updates sent back for correction */}
        {correctionUpdates.length > 0 && (
          <section className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/60 p-6 shadow-xs">
            <h3 className="text-base font-bold text-rose-900">
              Sent back for correction ({correctionUpdates.length})
            </h3>
            <ul className="flex flex-col divide-y divide-rose-100">
              {correctionUpdates.map((u) => (
                <li key={u.id} className="py-3 text-xs first:pt-0 last:pb-0">
                  <p className="text-sm font-bold text-slate-900">
                    {u.indicatorTitle} · +{u.submittedActual} {u.unit}
                  </p>
                  <p className="text-slate-600">
                    {u.staffName} · {u.projectName}
                  </p>
                  {u.rejectionReason && (
                    <p className="mt-1 text-rose-800">
                      <strong>Reason:</strong> {u.rejectionReason}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-rose-700">
              These are not counted in the actual. The staff member can submit a corrected update.
            </p>
          </section>
        )}

        {/* Activity-wise Target vs Actual Comparison */}
        {activityComparisons.filter(
          (row) =>
            selectedProject === "All Projects" ||
            row.projectName === selectedProject
        ).length > 0 && (
          <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Activity-wise Target vs Actual
                </h3>
                <p className="text-xs text-slate-500">
                  Compares planned targets against manager-verified achievements per activity.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {
                  activityComparisons.filter(
                    (row) =>
                      selectedProject === "All Projects" ||
                      row.projectName === selectedProject
                  ).length
                }{" "}
                activities with targets
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-4">Activity</th>
                    <th className="py-2.5 pr-4">Staff</th>
                    <th className="py-2.5 pr-4">Target</th>
                    <th className="py-2.5 pr-4">Verified Actual</th>
                    <th className="py-2.5 pr-4">Remaining</th>
                    <th className="py-2.5 pr-4">Pending Review</th>
                    <th className="py-2.5 pr-4">Achievement</th>
                    <th className="py-2.5 text-right">Status &amp; Deadline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activityComparisons
                    .filter(
                      (row) =>
                        selectedProject === "All Projects" ||
                        row.projectName === selectedProject
                    )
                    .map((row) => (
                      <tr key={row.activityId} className="hover:bg-slate-50/60">
                        <td className="py-3 pr-4">
                          <div className="font-bold text-slate-900">
                            {row.activityCode} · {row.activityTitle}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.projectName} · {row.targetCount}{" "}
                            {row.targetCount === 1 ? "target" : "targets"}
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-medium text-slate-700">
                          {row.assignedStaff}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                          {row.targetValue.toLocaleString()} {row.unit}
                        </td>
                        <td className="py-3 pr-4 font-bold text-emerald-700 whitespace-nowrap">
                          {row.verifiedActual.toLocaleString()} {row.unit}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-slate-700 whitespace-nowrap">
                          {row.remaining.toLocaleString()} {row.unit}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          {row.pendingCount > 0 ? (
                            <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 border border-amber-200">
                              +{row.pendingValue.toLocaleString()} ({row.pendingCount})
                            </span>
                          ) : (
                            <span className="text-slate-400">None</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{
                                  width: `${Math.min(100, row.achievementPct)}%`,
                                }}
                              />
                            </div>
                            <span className="font-bold text-slate-800">
                              {row.achievementPct}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="flex flex-col items-end gap-0.5">
                            <StatusBadge status={row.status} />
                            <span className="text-[10px] text-slate-400">
                              Due {row.deadline}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* All targets, grouped by project */}
        <section className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              All Targets {selectedProject !== "All Projects" && `· ${selectedProject}`}
            </h3>
            <span className="text-xs text-slate-500">Total {totalTargetsCount} targets</span>
          </div>

          {projectSummaries
            .filter((p) => selectedProject === "All Projects" || p.projectName === selectedProject)
            .map((proj) => {
              if (proj.shownTargets.length === 0) return null;

              return (
                <div key={proj.projectName} className="flex flex-col gap-3">
                  {/* Project header */}
                  <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 px-5 py-3.5 shadow-2xs">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                          <FolderKanban className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">{proj.projectName}</h4>
                          <span className="text-[11px] font-medium text-slate-500">
                            {proj.sector} · {proj.totalTargets} Targets · {proj.achievedTargets} achieved
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${Math.min(proj.overall, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-emerald-700">
                          {proj.overall}% overall progress
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-slate-200/70 pt-2.5 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Coins className="h-3.5 w-3.5 text-slate-400" />
                        Approved spending <strong className="text-slate-900">{npr(proj.spent)}</strong>
                      </span>
                      <span>
                        Cost per result{" "}
                        <strong className="text-slate-900">
                          {proj.costPerResult !== null
                            ? `${npr(proj.costPerResult)} per ${proj.costUnit}`
                            : "No approved result yet"}
                        </strong>
                        {proj.mainTitle && (
                          <span className="text-slate-400"> (based on {proj.mainTitle})</span>
                        )}
                      </span>
                      <span>
                        Time passed <strong className="text-amber-700">{proj.expected}%</strong>
                      </span>
                      {proj.weightTotal !== 100 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Weights add up to {proj.weightTotal}%, not 100%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Target cards */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {proj.shownTargets.map((item) => {
                      const raw = item.achievementPct;
                      const approvedBar = Math.min(raw, 100);
                      const pending = pendingByTarget.get(item.id);
                      const pendingVal = item.pendingValue > 0 ? item.pendingValue : (pending?.submittedActual ?? 0);
                      const pendingBar = item.target > 0 && pendingVal > 0
                        ? Math.max(
                            0,
                            Math.min((pendingVal / item.target) * 100, 100 - approvedBar)
                          )
                        : 0;
                      const shown = statusOf(item, pendingByTarget);

                      return (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300"
                        >
                          <div className="flex flex-col gap-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-base font-bold leading-snug text-slate-900">{item.title}</h4>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-medium text-slate-400">{item.code}</span>
                                  <LevelBadge level={item.level} />
                                  <span className="text-[10px] font-semibold text-slate-500">
                                    Weight {item.weight}%
                                  </span>
                                </div>
                                {item.activityLabel && (
                                  <p className="mt-1 truncate text-[11px] font-medium text-blue-700">
                                    Activity: {item.activityLabel}
                                  </p>
                                )}
                              </div>
                              <StatusBadge status={shown} />
                            </div>

                            <dl className="grid grid-cols-3 gap-3 border-t border-slate-100 pt-3 text-xs">
                              <div>
                                <dt className="text-[11px] text-slate-400">Target</dt>
                                <dd className="font-semibold text-slate-900">
                                  {item.target.toLocaleString()} {item.unit}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[11px] text-slate-400">Approved</dt>
                                <dd className="font-bold text-emerald-700">
                                  {item.actual.toLocaleString()} {item.unit}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[11px] text-slate-400">Remaining</dt>
                                <dd className="font-semibold text-slate-800">
                                  {item.remaining.toLocaleString()} {item.unit}
                                </dd>
                              </div>
                            </dl>

                            {(pending || item.pendingCount > 0) && (
                              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/90 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                                <span className="font-medium">
                                  +{pendingVal.toLocaleString()} {item.unit} awaiting verification ({item.pendingCount})
                                </span>
                                {pending && (
                                  <button
                                    type="button"
                                    onClick={() => openReview(pending)}
                                    className="ml-1.5 shrink-0 cursor-pointer font-bold text-blue-700 hover:underline"
                                  >
                                    Review →
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Approved (solid) and pending (light) parts of the bar */}
                            <div className="flex flex-col gap-1.5">
                              <div
                                className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100"
                                role="progressbar"
                                aria-valuenow={Math.round(approvedBar)}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={`${item.title} approved progress`}
                              >
                                <div
                                  className="h-full bg-emerald-500 transition-all duration-300"
                                  style={{ width: `${approvedBar}%` }}
                                />
                                {pendingBar > 0 && (
                                  <div
                                    className="h-full bg-amber-300"
                                    style={{ width: `${pendingBar}%` }}
                                    title="Waiting for approval"
                                  />
                                )}
                              </div>
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-emerald-700">
                                  {raw}% achieved{raw > 100 ? " (above target)" : ""}
                                </span>
                                <div className="flex items-center gap-2">
                                  {item.evidencePhotos && item.evidencePhotos.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setPreviewPhoto(item.evidencePhotos![0])}
                                      className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                                    >
                                      <Eye className="h-3 w-3" />
                                      {item.evidencePhotos.length} {item.evidencePhotos.length === 1 ? "Photo" : "Photos"}
                                    </button>
                                  )}
                                  {item.evidenceDocuments && item.evidenceDocuments.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setViewingTarget(item)}
                                      className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-600 hover:underline"
                                    >
                                      <FileText className="h-3 w-3" />
                                      {item.evidenceDocuments.length} Doc{item.evidenceDocuments.length === 1 ? "" : "s"}
                                    </button>
                                  )}
                                </div>
                              </div>
                              {pendingBar > 0 && (
                                <p className="text-[10px] text-amber-700">
                                  Light bar = waiting for approval, not counted yet
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                            <div className="flex flex-col text-[11px] text-slate-400">
                              <span>Staff: {item.assignedStaff}</span>
                              <span className={item.isOverdue ? "font-semibold text-rose-600" : ""}>
                                Due: {item.deadline}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setViewingTarget(item)}
                              className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
                            >
                              View Details
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </section>
      </main>

      {/* MODAL 1: Add Target */}
      {isAddModalOpen && (
        <Modal
          title="Add Target"
          subtitle="Set a planned target, its level and weight"
          onClose={() => setIsAddModalOpen(false)}
        >
          <form
            onSubmit={handleSaveNewTarget}
            className="flex flex-1 flex-col gap-4 overflow-y-auto p-6"
          >
            <label className="block">
              <span className={labelCls}>
                Project <span className="text-rose-500">*</span>
              </span>
              <select
                value={newProject}
                onChange={(e) => {
                  setNewProject(e.target.value);
                  setNewActivityId("");
                }}
                className={`${inputCls} cursor-pointer`}
              >
                {PROJECTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelCls}>Linked Activity (optional)</span>
              <select
                value={newActivityId}
                onChange={(e) => setNewActivityId(e.target.value)}
                className={`${inputCls} cursor-pointer`}
              >
                <option value="">
                  {activitiesForNewProject.length > 0
                    ? "Link to project activity..."
                    : "No activities in this project yet"}
                </option>
                {activitiesForNewProject.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} · {a.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelCls}>
                Target title / indicator <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                placeholder="e.g. Students Trained in Coding"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className={inputCls}
              />
            </label>

            <label className="block">
              <span className={labelCls}>Description</span>
              <textarea
                rows={2}
                placeholder="Describe what this target measures and how it will be verified..."
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                className={`${inputCls} resize-none`}
              />
            </label>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>Level</span>
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(e.target.value as TargetLevel)}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="Output">Output (what was delivered)</option>
                  <option value="Outcome">Outcome (lasting change)</option>
                </select>
              </label>

              <label className="block">
                <span className={labelCls}>
                  Weight (%) <span className="text-rose-500">*</span>
                </span>
                <input
                  type="number"
                  min="1"
                  max="100"
                  placeholder={`Up to ${weightLeft}`}
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                  className={inputCls}
                />
                <span className={`mt-1 block text-[11px] ${weightLeft === 0 ? "font-semibold text-rose-600" : "text-slate-400"}`}>
                  {weightLeft === 0
                    ? "Weights already add up to 100%. Lower another target's weight first."
                    : `${weightLeft}% left in this project (weights should add up to 100%).`}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>
                  Target value <span className="text-rose-500">*</span>
                </span>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 500"
                  value={newTargetVal}
                  onChange={(e) => setNewTargetVal(e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className={labelCls}>Unit</span>
                <input
                  type="text"
                  placeholder="e.g. students, schools"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>Assigned staff</span>
                <select
                  value={newStaff}
                  onChange={(e) => setNewStaff(e.target.value)}
                  className={`${inputCls} cursor-pointer`}
                >
                  {staff.length === 0 && <option value="">No staff available</option>}
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className={labelCls}>Deadline</span>
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            {formError && (
              <p role="alert" className="flex items-start gap-1.5 text-xs font-semibold text-rose-600">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {formError}
              </p>
            )}

            <div className="mt-2 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {isSaving ? "Saving…" : "Save Target"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 2: Review staff update */}
      {reviewingUpdate && reviewTarget && (
        <Modal
          title="Review Staff Update"
          subtitle={`${reviewingUpdate.indicatorTitle} · ${reviewingUpdate.projectName}`}
          maxWidth="max-w-xl"
          onClose={() => setReviewingUpdate(null)}
        >
          <div className="flex max-h-[80vh] flex-col gap-4 overflow-y-auto p-6 text-sm">
            <div className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Submitted by:</span>
                <span className="font-bold text-slate-900">{reviewingUpdate.staffName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Submission date:</span>
                <span className="font-semibold text-slate-700">{reviewingUpdate.submissionDate}</span>
              </div>
              {reviewingUpdate.activityTitle && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Activity:</span>
                  <span className="font-semibold text-blue-700">{reviewingUpdate.activityTitle}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Submitted result:</span>
                <span className="font-extrabold text-emerald-700">
                  +{reviewingUpdate.submittedActual} {reviewingUpdate.unit}
                </span>
              </div>
              {reviewingUpdate.description && (
                <div className="border-t border-slate-200/70 pt-2 text-slate-700">
                  <span className="block font-semibold text-slate-500 mb-0.5">Progress note:</span>
                  {reviewingUpdate.description}
                </div>
              )}
            </div>

            {/* What approving would change */}
            <div className="rounded-xl border border-slate-100 bg-white p-3.5 text-xs text-slate-700">
              <p className="font-bold text-slate-900">If you approve</p>
              <p className="mt-1">
                Approved actual goes from <strong>{reviewTarget.actual.toLocaleString()}</strong> to{" "}
                <strong className="text-emerald-700">
                  {reviewAfter.toLocaleString()} {reviewingUpdate.unit}
                </strong>{" "}
                ({reviewAfterPct}% of the {reviewTarget.target.toLocaleString()} target).
              </p>
              {reviewAfterPct > 100 && (
                <p className="mt-1 font-semibold text-amber-700">
                  This is above the target. The target shows {reviewAfterPct}%, but the project&apos;s overall progress counts it as 100% only.
                </p>
              )}
              {reviewAfter >= reviewTarget.target && reviewAfterPct <= 100 && (
                <p className="mt-1 font-semibold text-emerald-700">This will mark the target as Achieved.</p>
              )}
            </div>

            {/* Evidence */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Field evidence ({reviewingUpdate.evidencePhotos.length})
                </span>
                <span className="text-[11px] text-slate-400">Click a photo to enlarge</span>
              </div>

              {reviewMissingLocation > 0 && (
                <p className="mb-2 flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-[11px] font-semibold text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {reviewMissingLocation} photo{reviewMissingLocation === 1 ? " has" : "s have"} no location recorded.
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {reviewingUpdate.evidencePhotos.map((photo) => (
                  <PhotoCard key={photo.id} photo={photo} onOpen={setPreviewPhoto} tall />
                ))}
              </div>
              {reviewingUpdate.evidenceDocuments.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {reviewingUpdate.evidenceDocuments.map((doc) => (
                    <a
                      key={doc.id}
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>{doc.title}</span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Optional manager feedback */}
            <div>
              <label htmlFor="review-feedback" className="block text-xs font-bold text-slate-700 mb-1">
                Manager feedback / verification note (optional)
              </label>
              <input
                id="review-feedback"
                type="text"
                value={reviewFeedback}
                onChange={(e) => setReviewFeedback(e.target.value)}
                placeholder="e.g. Verified against signed school attendance roster."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* Approval gate */}
            <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-950">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <span className="block font-bold">Approval gate</span>
                <p className="mt-0.5 text-blue-800">
                  This result is <em>Pending Review</em> and is <strong>not</strong> in the actual, the graphs or cost per result yet. Sakshya does not check the photos itself. You decide after looking at the evidence.
                </p>
              </div>
            </div>

            {reviewIsOwn && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                You submitted this update yourself, so you cannot approve it. Ask another person to review it.
              </p>
            )}

            {reviewError && (
              <p role="alert" className="flex items-center gap-1 text-xs font-semibold text-rose-600">
                <AlertCircle className="h-3.5 w-3.5" />
                {reviewError}
              </p>
            )}

            <div className="mt-2 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => openReject(reviewingUpdate)}
                disabled={isSaving}
                className="cursor-pointer self-start rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
              >
                Reject (needs correction)
              </button>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewingUpdate(null)}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleApproveUpdate(reviewingUpdate)}
                  disabled={reviewIsOwn || isSaving}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-4 w-4" />
                  {isSaving ? "Approving…" : "Approve & Add to Actual"}
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 3: Reject with mandatory reason */}
      {rejectingUpdate && (
        <Modal
          title="Reject Staff Update"
          subtitle={`${rejectingUpdate.indicatorTitle} · +${rejectingUpdate.submittedActual} ${rejectingUpdate.unit}`}
          onClose={() => setRejectingUpdate(null)}
        >
          <div className="flex flex-col gap-4 p-6">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              <p className="font-bold text-slate-900">{rejectingUpdate.indicatorTitle}</p>
              <p className="text-[11px] text-slate-400">
                Submitted by {rejectingUpdate.staffName} · {rejectingUpdate.projectName}
              </p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="reject-reason" className="text-xs font-bold text-slate-800">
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
                id="reject-reason"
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
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {rejectError}
                </p>
              )}
            </div>

            <div className="mt-1 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setRejectingUpdate(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmReject}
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

      {/* MODAL 4: Target details */}
      {viewingTarget && (
        <Modal
          title={viewingTarget.title}
          subtitle={viewingTarget.projectName}
          maxWidth="max-w-xl"
          onClose={() => setViewingTarget(null)}
        >
          <div className="flex max-h-[80vh] flex-col gap-4 overflow-y-auto p-6 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div>
                <span className="text-xs text-slate-500">Approved achievement</span>
                <p className="mt-0.5 text-2xl font-extrabold text-slate-900">{rawPercent(viewingTarget)}%</p>
              </div>
              <div className="text-right text-xs">
                <span className="text-slate-500">Planned target:</span>
                <p className="font-bold text-slate-900">
                  {viewingTarget.target.toLocaleString()} {viewingTarget.unit}
                </p>
                <span className="mt-1 block text-slate-500">Approved actual:</span>
                <p className="font-extrabold text-emerald-700">
                  {viewingTarget.actual.toLocaleString()} {viewingTarget.unit}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={statusOf(viewingTarget, pendingByTarget)} />
              <LevelBadge level={viewingTarget.level} />
              <span className="text-xs font-semibold text-slate-500">
                Counts for {viewingTarget.weight}% of the project&apos;s overall progress
              </span>
            </div>

            {detailPending && (
              <p className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-xs font-semibold text-amber-800">
                +{detailPending.submittedActual} {viewingTarget.unit} reported by {detailPending.staffName} is waiting for approval.
              </p>
            )}

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-400">Assigned staff</dt>
                <dd className="mt-0.5 font-bold text-slate-900">{viewingTarget.assignedStaff}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Deadline</dt>
                <dd className={`mt-0.5 font-semibold ${viewingTarget.isOverdue ? "text-rose-600" : "text-slate-900"}`}>
                  {viewingTarget.deadline}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Remaining target</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {viewingTarget.remaining.toLocaleString()} {viewingTarget.unit}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Pending verification</dt>
                <dd className="mt-0.5 font-semibold text-amber-700">
                  {viewingTarget.pendingCount > 0
                    ? `+${viewingTarget.pendingValue.toLocaleString()} ${viewingTarget.unit} (${viewingTarget.pendingCount})`
                    : "None"}
                </dd>
              </div>
              {viewingTarget.linkedActivities.length > 0 && (
                <div className="col-span-2 border-t border-slate-100 pt-3">
                  <dt className="text-slate-400">Connected activities</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {viewingTarget.linkedActivities.map((a) => (
                      <span
                        key={a.id}
                        className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800"
                      >
                        {a.code} · {a.title}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              {detailProject && (
                <div className="col-span-2 border-t border-slate-100 pt-3">
                  <dt className="text-slate-400">Project cost per result</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {detailProject.costPerResult !== null
                      ? `${npr(detailProject.costPerResult)} per ${detailProject.costUnit}`
                      : "No approved result yet"}
                    <span className="font-normal text-slate-400">
                      {" "}
                      (spending {npr(detailProject.spent)})
                    </span>
                  </dd>
                </div>
              )}
            </dl>

            <div className="border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span className="mb-1 block font-bold text-slate-800">Description</span>
              <p>{viewingTarget.description || "No description."}</p>
            </div>

            {viewingTarget.evidencePhotos && viewingTarget.evidencePhotos.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <span className="mb-2 block text-xs font-bold text-slate-800">
                  Approved field evidence ({viewingTarget.evidencePhotos.length})
                </span>
                <div className="grid grid-cols-2 gap-3">
                  {viewingTarget.evidencePhotos.map((photo) => (
                    <PhotoCard key={photo.id} photo={photo} onOpen={setPreviewPhoto} />
                  ))}
                </div>
              </div>
            )}

            {viewingTarget.evidenceDocuments && viewingTarget.evidenceDocuments.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <span className="mb-2 block text-xs font-bold text-slate-800">
                  Approved supporting documents ({viewingTarget.evidenceDocuments.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {viewingTarget.evidenceDocuments.map((doc) => (
                    <a
                      key={doc.id}
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>{doc.title}</span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setViewingTarget(null)}
                className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 5: Photo preview (opens on top of other dialogs) */}
      {previewPhoto && (
        <Modal
          title={previewPhoto.title}
          subtitle={previewPhoto.location || "Field evidence photo"}
          maxWidth="max-w-2xl"
          onClose={() => setPreviewPhoto(null)}
        >
          <div className="flex flex-col gap-4 p-5">
            <div className="relative flex max-h-[60vh] w-full items-center justify-center overflow-hidden rounded-xl bg-slate-950">
              <EvidenceImage
                photo={previewPhoto}
                className="max-h-[60vh] w-full rounded-xl object-contain"
              />
            </div>

            <div className="flex flex-col gap-1.5 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs">
              <span className="text-sm font-bold text-slate-900">{previewPhoto.title}</span>
              <p className="text-slate-600">{previewPhoto.caption}</p>
              <div className="mt-1 flex flex-wrap items-center gap-4 border-t border-slate-200/60 pt-1 text-[11px] text-slate-400">
                <span>
                  Date and time: <strong className="text-slate-700">{previewPhoto.timestamp}</strong>
                </span>
                <span>
                  Location:{" "}
                  <strong className={previewPhoto.location ? "text-slate-700" : "text-amber-700"}>
                    {previewPhoto.location || "Not recorded"}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-[11px] text-slate-400">
                Shown here directly. No download needed. Sakshya does not check the photo itself.
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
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