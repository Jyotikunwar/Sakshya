"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  RotateCcw,
  Eye,
  Pencil,
  X,
  Check,
  MapPin,
  Calendar,
  Building,
  User,
  Users,
  Target,
  FileText,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import {
  initialProjects,
  type Project,
  type ProjectCategory,
  type ProjectStatus,
} from "@/lib/projects-data";

/* ------------------------------------------------------------------ */
/* Types & Constants                                                   */
/* ------------------------------------------------------------------ */

type NewProjectInput = {
  name: string;
  code: string;
  description: string;
  category: ProjectCategory;
  location: string;
  province: string;
  budget: number;
  startDate: string;
  endDate: string;
  projectManager: string;
  targetBeneficiaries: number;
};

const CURRENT_USER = { name: "Sita Sharma", role: "Project Manager" };

const CATEGORIES: ProjectCategory[] = [
  "Education & Literacy",
  "Health & Nutrition",
  "Skills & Livelihood",
  "Water & Sanitation",
  "Climate & Agriculture",
];

const STATUSES: ProjectStatus[] = ["Ongoing", "Completed", "Delayed"];

const PROVINCES = [
  "Bagmati Province",
  "Gandaki Province",
  "Koshi Province",
  "Madhesh Province",
  "Lumbini Province",
  "Karnali Province",
  "Sudurpashchim Province",
];

const MANAGERS = [
  "Sita Sharma",
  "Ramesh Thapa",
  "Dipendra Shahi",
  "Pooja Gurung",
  "Sunita Chaudhary",
  "Dr. Bishal Adhikari",
];

const statusStyles: Record<
  ProjectStatus,
  { badge: string; dot: string; bar: string }
> = {
  Ongoing: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  Completed: {
    badge: "bg-blue-50 text-blue-700 border-blue-200/60",
    dot: "bg-blue-500",
    bar: "bg-blue-600",
  },
  Delayed: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/60",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
  },
};

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";
const labelCls = "text-xs font-bold text-slate-700 uppercase tracking-wide";
const selectCls =
  "rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer";

// Lakh/crore grouping for Nepalese Rupees, e.g. NPR 10,00,000
const formatNPR = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;

// Dates are formatted for clean display
function formatDate(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function nextProjectCode(list: Project[]) {
  const nums = list
    .map((p) => {
      const match = p.code.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    })
    .filter((n) => !isNaN(n));
  const max = nums.length > 0 ? Math.max(...nums) : 0;
  return `PRJ-${String(max + 1).padStart(3, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Shared Accessible Modal Shell                                      */
/* ------------------------------------------------------------------ */

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Modal({
  title,
  subtitle,
  eyebrow,
  icon,
  onClose,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  icon?: ReactNode;
  onClose: () => void;
  wide?: boolean;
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
        className={`flex max-h-[90vh] w-full ${
          wide ? "max-w-2xl" : "max-w-lg"
        } flex-col rounded-2xl bg-white shadow-2xl outline-none`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon}
            <div className="min-w-0">
              {eyebrow && (
                <span className="text-xs font-bold text-blue-600">
                  {eyebrow}
                </span>
              )}
              <h3 id={titleId} className="text-base font-bold text-slate-900">
                {title}
              </h3>
              {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
            </div>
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

const iconBox = (bg: string, fg: string, icon: ReactNode) => (
  <span
    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${bg} ${fg}`}
  >
    {icon}
  </span>
);

/* ------------------------------------------------------------------ */
/* Modal 1: Create New Project                                        */
/* ------------------------------------------------------------------ */

function CreateProjectModal({
  defaultCode,
  onClose,
  onCreate,
}: {
  defaultCode: string;
  onClose: () => void;
  onCreate: (input: NewProjectInput) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState(defaultCode);
  const [category, setCategory] = useState<ProjectCategory>(
    "Education & Literacy"
  );
  const [location, setLocation] = useState("");
  const [province, setProvince] = useState(PROVINCES[0]);
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("2026-06-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [budget, setBudget] = useState("1000000");
  const [projectManager, setProjectManager] = useState(CURRENT_USER.name);
  const [targetBeneficiaries, setTargetBeneficiaries] = useState("500");
  const [error, setError] = useState("");

  const numericBudget = Number(budget);
  const numericBeneficiaries = Number(targetBeneficiaries);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Project name is required.");
    if (!code.trim()) return setError("Project code is required.");
    if (!location.trim()) return setError("Location is required.");
    if (!description.trim()) return setError("Description is required.");
    if (!(numericBudget > 0))
      return setError("Budget must be greater than 0 NPR.");
    if (endDate < startDate)
      return setError("End date must be on or after start date.");

    onCreate({
      name: name.trim(),
      code: code.trim(),
      category,
      location: location.trim(),
      province,
      description: description.trim(),
      startDate,
      endDate,
      budget: numericBudget,
      projectManager,
      targetBeneficiaries: numericBeneficiaries > 0 ? numericBeneficiaries : 100,
    });
  }

  return (
    <Modal
      wide
      title="Create New Project"
      subtitle="Setup project portfolio details, timeline, allocated budget, and manager"
      icon={iconBox(
        "bg-blue-50",
        "text-blue-600",
        <FolderKanban className="h-4 w-4" />
      )}
      onClose={onClose}
    >
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-6 flex flex-col gap-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block">
              <span className={labelCls}>
                Project Name <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                placeholder="e.g. Rural Student Digital Literacy"
                value={name}
                onChange={(e) => {
                  setError("");
                  setName(e.target.value);
                }}
                className={inputCls}
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className={labelCls}>
                Project Code <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Unique code, auto-generated.
              </span>
            </label>
          </div>
        </div>

        <label className="block">
          <span className={labelCls}>
            Project Description <span className="text-rose-500">*</span>
          </span>
          <textarea
            rows={2}
            required
            placeholder="Outline project objectives, target groups, and intended impact..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>
              Project Category <span className="text-rose-500">*</span>
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProjectCategory)}
              className={`${inputCls} cursor-pointer`}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>
              Location <span className="text-rose-500">*</span>
            </span>
            <input
              type="text"
              required
              placeholder="e.g. Bidur, Nuwakot"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>Province</span>
            <select
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className={`${inputCls} cursor-pointer`}
            >
              {PROVINCES.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>
              Approved Project Budget (NPR){" "}
              <span className="text-rose-500">*</span>
            </span>
            <input
              type="number"
              required
              min="1"
              step="any"
              placeholder="e.g. 1000000"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className={inputCls}
            />
            {numericBudget > 0 && (
              <span className="text-[11px] font-semibold text-emerald-600 mt-1 block">
                {formatNPR(numericBudget)}
              </span>
            )}
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>
              Start Date <span className="text-rose-500">*</span>
            </span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputCls}
            />
          </label>

          <label className="block">
            <span className={labelCls}>
              End Date <span className="text-rose-500">*</span>
            </span>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>Project Manager</span>
            <select
              value={projectManager}
              onChange={(e) => setProjectManager(e.target.value)}
              className={`${inputCls} cursor-pointer`}
            >
              {MANAGERS.map((mgr) => (
                <option key={mgr} value={mgr}>
                  {mgr}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>Target Beneficiaries</span>
            <input
              type="number"
              min="1"
              placeholder="e.g. 500"
              value={targetBeneficiaries}
              onChange={(e) => setTargetBeneficiaries(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            Create Project
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Modal 2: Edit Project                                              */
/* ------------------------------------------------------------------ */

function EditProjectModal({
  project,
  onClose,
  onSave,
}: {
  project: Project;
  onClose: () => void;
  onSave: (updated: Project) => void;
}) {
  const [name, setName] = useState(project.name);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [progress, setProgress] = useState(String(project.progress));
  const [budget, setBudget] = useState(String(project.budget));
  const [location, setLocation] = useState(project.location);
  const [endDate, setEndDate] = useState(project.endDate);
  const [description, setDescription] = useState(project.description);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      ...project,
      name: name.trim(),
      status,
      progress: Math.min(100, Math.max(0, Number(progress) || 0)),
      budget: Number(budget) || project.budget,
      location: location.trim(),
      endDate,
      description: description.trim(),
    });
  }

  return (
    <Modal
      wide
      eyebrow={project.code}
      title={`Edit ${project.name}`}
      subtitle="Update execution status, measurable progress, budget, and timeline"
      icon={iconBox(
        "bg-blue-50",
        "text-blue-600",
        <Pencil className="h-4 w-4" />
      )}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-6 flex flex-col gap-4"
      >
        <label className="block">
          <span className={labelCls}>Project Title</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>Project Status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className={`${inputCls} cursor-pointer`}
            >
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>Progress Achievement (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              value={progress}
              onChange={(e) => setProgress(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>Approved Budget (NPR)</span>
            <input
              type="number"
              min="1"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className={inputCls}
            />
          </label>

          <label className="block">
            <span className={labelCls}>Location</span>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        <label className="block">
          <span className={labelCls}>Target Completion Date</span>
          <input
            type="date"
            required
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={inputCls}
          />
        </label>

        <label className="block">
          <span className={labelCls}>Description</span>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputCls}
          />
        </label>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            Save Changes
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Page Content                                                       */
/* ------------------------------------------------------------------ */

function ProjectsContent() {
  const statusFilterId = useId();
  const categoryFilterId = useId();

  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"All" | ProjectStatus>(
    "All"
  );
  const [selectedCategory, setSelectedCategory] = useState<
    "All" | ProjectCategory
  >("All");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  // Summary Metrics (Backend-friendly: 12 Total, 8 Ongoing, 3 Completed, 1 Delayed)
  const totalProjects = projects.length;
  const ongoingProjects = projects.filter((p) => p.status === "Ongoing").length;
  const completedProjects = projects.filter(
    (p) => p.status === "Completed"
  ).length;
  const delayedProjects = projects.filter((p) => p.status === "Delayed").length;

  // Filtered rows
  const query = searchQuery.trim().toLowerCase();
  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchesSearch =
        query === "" ||
        p.name.toLowerCase().includes(query) ||
        p.code.toLowerCase().includes(query) ||
        p.location.toLowerCase().includes(query) ||
        p.province.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.projectManager.toLowerCase().includes(query);

      const matchesStatus =
        selectedStatus === "All" || p.status === selectedStatus;
      const matchesCategory =
        selectedCategory === "All" || p.category === selectedCategory;

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [projects, query, selectedStatus, selectedCategory]);

  function handleCreateProject(input: NewProjectInput) {
    const created: Project = {
      id: input.code,
      code: input.code,
      name: input.name,
      description: input.description,
      category: input.category,
      location: input.location,
      province: input.province,
      budget: input.budget,
      spent: 0,
      progress: 0,
      status: "Ongoing",
      startDate: input.startDate,
      endDate: input.endDate,
      projectManager: input.projectManager,
      targetBeneficiaries: input.targetBeneficiaries,
      targets: [
        {
          id: `tgt-${Date.now()}`,
          indicator: "Direct Target Beneficiaries Reached",
          target: input.targetBeneficiaries,
          actual: 0,
          unit: "people",
          status: "On Track",
        },
      ],
      activities: [],
      funding: [],
      expenses: [],
      team: [
        {
          id: `tm-${Date.now()}`,
          name: input.projectManager,
          role: "Project Manager",
          email: "manager@sakshya.org.np",
          phone: "+977 9851000000",
        },
      ],
      documents: [],
    };

    setProjects((prev) => [created, ...prev]);
    setIsCreateOpen(false);
  }

  function handleSaveEdit(updated: Project) {
    setProjects((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
    setEditingProject(null);
  }

  return (
    <>
      {/* 1. Standard Unified Manager TopBar */}
      <ManagerTopBar
        title="Projects"
        subtitle="Manage and monitor all your organization's projects."
        searchPlaceholder="Search projects by name, code, location..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* 2. Summary Cards (4 Cards: Total Projects, Ongoing, Completed, Delayed) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Projects */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Projects
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {totalProjects}
              </span>
              <span className="text-xs text-slate-400">
                Active organization portfolio
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <FolderKanban className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Ongoing */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                Ongoing
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {ongoingProjects}
              </span>
              <span className="text-xs text-emerald-600 font-medium">
                Active in execution
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Completed */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                Completed
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {completedProjects}
              </span>
              <span className="text-xs text-blue-600 font-medium">
                Goals verified & closed
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Delayed */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-rose-700 uppercase tracking-wide">
                Delayed
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {delayedProjects}
              </span>
              <span className="text-xs text-rose-600 font-medium">
                Awaiting attention & resources
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <Clock className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* 3. Toolbar (Filters & Single '+' Create Project Button) */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor={statusFilterId}
                className="text-xs font-semibold text-slate-500"
              >
                Status:
              </label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) =>
                  setSelectedStatus(e.target.value as "All" | ProjectStatus)
                }
                className={selectCls}
              >
                <option value="All">All Statuses</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Delayed">Delayed</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor={categoryFilterId}
                className="text-xs font-semibold text-slate-500"
              >
                Category:
              </label>
              <select
                id={categoryFilterId}
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(e.target.value as "All" | ProjectCategory)
                }
                className={`${selectCls} max-w-[200px] truncate`}
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {(selectedStatus !== "All" ||
              selectedCategory !== "All" ||
              searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedStatus("All");
                  setSelectedCategory("All");
                  setSearchQuery("");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          {/* Action button with single '+' icon */}
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Create Project
          </button>
        </div>

        {/* 4. Projects Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">
              All Projects ({filteredProjects.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredProjects.length} of {projects.length} records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Project Name & Code</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Budget (NPR)</th>
                  <th className="px-6 py-3.5">Progress</th>
                  <th className="px-6 py-3.5">Timeline</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-12 text-center text-slate-500"
                    >
                      <FolderKanban className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">
                        No projects found
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Try adjusting your filters or search keywords.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredProjects.map((proj) => {
                    const st = statusStyles[proj.status];
                    return (
                      <tr
                        key={proj.id}
                        className="hover:bg-slate-50/60 transition group"
                      >
                        {/* Name & Code */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-blue-600">
                              {proj.code}
                            </span>
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                              {proj.name}
                            </span>
                            <span className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3 text-slate-400" />
                              {proj.location} · {proj.province}
                            </span>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800">
                            {proj.category}
                          </span>
                        </td>

                        {/* Budget */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-slate-900">
                              {formatNPR(proj.budget)}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatNPR(proj.spent)} spent
                            </span>
                          </div>
                        </td>

                        {/* Progress */}
                        <td className="px-6 py-4 min-w-[180px]">
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-xs font-semibold">
                              <span className="text-slate-700">
                                {proj.progress}%
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {proj.progress >= 80
                                  ? "On Track"
                                  : proj.progress >= 40
                                  ? "Active"
                                  : "Initial Stage"}
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${st.bar}`}
                                style={{
                                  width: `${Math.min(100, proj.progress)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Timeline */}
                        <td className="px-6 py-4 text-xs text-slate-600 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span>
                              {formatDate(proj.startDate)} –{" "}
                              {formatDate(proj.endDate)}
                            </span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${st.dot}`}
                            />
                            {proj.status}
                          </span>
                        </td>

                        {/* Actions: View Details & Edit */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/manager/projects/${proj.id}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-400" />
                              View Details
                            </Link>

                            <button
                              type="button"
                              onClick={() => setEditingProject(proj)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                              title="Edit project"
                              aria-label={`Edit ${proj.code}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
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

      {/* Create Modal */}
      {isCreateOpen && (
        <CreateProjectModal
          defaultCode={nextProjectCode(projects)}
          onClose={() => setIsCreateOpen(false)}
          onCreate={handleCreateProject}
        />
      )}

      {/* Edit Modal */}
      {editingProject && (
        <EditProjectModal
          project={editingProject}
          onClose={() => setEditingProject(null)}
          onSave={handleSaveEdit}
        />
      )}
    </>
  );
}

export default function ProjectsPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <>
        <ManagerTopBar
          title="Projects"
          subtitle="Manage and monitor all your organization's projects."
          searchPlaceholder="Search projects by name, code, location..."
          onSearch={() => {}}
        />
        <main className="p-6 sm:p-8">
          <p className="text-sm text-slate-500" role="status">
            Loading projects...
          </p>
        </main>
      </>
    );
  }

  return <ProjectsContent />;
}
