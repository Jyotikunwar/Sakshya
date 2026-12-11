"use client";

import {
  useCallback,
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
  Users,
  UserCheck,
  Briefcase,
  ListTodo,
  Mail,
  Phone,
  Search,
  RotateCcw,
  Plus,
  Edit3,
  Eye,
  X,
  Check,
  FolderKanban,
  MapPin,
  User,
  CheckCircle2,
  AlertCircle,
  Clock,
  Key,
  ShieldCheck,
  EyeOff,
  Sparkles,
  LayoutGrid,
  Table as TableIcon,
  Loader2,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import {
  createTeamMember,
  getTeamData,
  updateTeamMember,
  updateTeamMemberProjects,
  updateTeamMemberStatus,
} from "@/app/actions/manager/team";
import type {
  NewStaffInput,
  ProjectOption,
  StaffMember,
  StaffStatus,
  TeamRole,
  UpdateStaffInput,
} from "@/app/actions/manager/team";

// Keep in sync with TEAM_ROLES in app/actions/manager/team.ts
const TEAM_ROLES: readonly TeamRole[] = [
  "Project Lead",
  "Field Officer",
  "Finance Officer",
  "Health Specialist",
  "Regional Engineer",
  "Agronomist",
  "M&E Specialist",
];

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const roleStyles: Record<TeamRole, string> = {
  "Project Lead": "bg-purple-50 text-purple-700 border-purple-200/70",
  "Field Officer": "bg-blue-50 text-blue-700 border-blue-200/70",
  "Finance Officer": "bg-amber-50 text-amber-700 border-amber-200/70",
  "Health Specialist": "bg-rose-50 text-rose-700 border-rose-200/70",
  "Regional Engineer": "bg-emerald-50 text-emerald-700 border-emerald-200/70",
  Agronomist: "bg-teal-50 text-teal-700 border-teal-200/70",
  "M&E Specialist": "bg-indigo-50 text-indigo-700 border-indigo-200/70",
};

const statusStyles: Record<
  StaffStatus,
  { badge: string; dot: string; label: string }
> = {
  Active: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
    label: "Active",
  },
  "On Leave": {
    badge: "bg-amber-50 text-amber-700 border-amber-200/60",
    dot: "bg-amber-500",
    label: "On Leave",
  },
  Inactive: {
    badge: "bg-slate-100 text-slate-600 border-slate-200/80",
    dot: "bg-slate-400",
    label: "Inactive",
  },
};

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";
const labelCls = "text-xs font-bold text-slate-700 uppercase tracking-wide";
const selectCls =
  "rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer";

const dash = (value: string) => value || "—";

function generatePassword(length = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$";
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/* ------------------------------------------------------------------ */
/* Accessible Modal Shell                                             */
/* ------------------------------------------------------------------ */

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Modal({
  title,
  subtitle,
  icon,
  onClose,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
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
        className={`flex max-h-[92vh] w-full ${
          wide ? "max-w-2xl" : "max-w-lg"
        } flex-col rounded-2xl bg-white shadow-2xl outline-none`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon}
            <div className="min-w-0">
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

function Spinner() {
  return <Loader2 className="h-4 w-4 animate-spin" />;
}

/* ------------------------------------------------------------------ */
/* Modal 1: Add Team Member                                           */
/* ------------------------------------------------------------------ */

function AddStaffModal({
  projects,
  onClose,
  onSave,
}: {
  projects: ProjectOption[];
  onClose: () => void;
  /** Resolves to an error message, or null on success. */
  onSave: (input: NewStaffInput) => Promise<string | null>;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [role, setRole] = useState<TeamRole>("Field Officer");
  const [selectedProjects, setSelectedProjects] = useState<string[]>(
    projects[0] ? [projects[0].id] : []
  );
  const [tempPassword, setTempPassword] = useState(() => generatePassword());
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleToggleProject(id: string) {
    setError("");
    if (selectedProjects.includes(id)) {
      if (selectedProjects.length === 1) return; // keep at least one
      setSelectedProjects(selectedProjects.filter((p) => p !== id));
    } else {
      setSelectedProjects([...selectedProjects, id]);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return setError("Full name is required.");
    if (!email.trim()) return setError("Email address is required.");
    if (selectedProjects.length === 0)
      return setError("Please assign at least one project.");
    if (tempPassword.length < 8)
      return setError("Temporary password must be at least 8 characters.");

    setSaving(true);
    const err = await onSave({
      name: fullName,
      email,
      phone,
      location,
      role,
      projectIds: selectedProjects,
      tempPassword,
    });
    if (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <Modal
      wide
      title="Add Team Member"
      subtitle="Create a staff account and assign projects."
      icon={iconBox("bg-blue-50", "text-blue-600", <Plus className="h-4 w-4" />)}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-6 flex flex-col gap-6 text-sm"
      >
        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="text-xs text-blue-900 leading-relaxed">
            <span className="font-bold">Unified Staff Profile & Login Account:</span>{" "}
            This form creates both the staff member&apos;s project directory profile
            and their login account. The staff member can log in using their email
            and temporary password, and will be prompted to change their password
            upon first login.
          </div>
        </div>

        {/* PERSONAL DETAILS */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <User className="h-4 w-4 text-slate-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Personal Details
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className={labelCls}>
                Full Name <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                placeholder="e.g. Ramesh Thapa"
                value={fullName}
                onChange={(e) => {
                  setError("");
                  setFullName(e.target.value);
                }}
                className={inputCls}
              />
            </label>

            <label className="block">
              <span className={labelCls}>
                Email Address <span className="text-rose-500">*</span>
              </span>
              <input
                type="email"
                required
                placeholder="e.g. ramesh.thapa@sakshya.org.np"
                value={email}
                onChange={(e) => {
                  setError("");
                  setEmail(e.target.value);
                }}
                className={inputCls}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className={labelCls}>Phone Number</span>
              <input
                type="tel"
                placeholder="e.g. +977 9841234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputCls}
              />
            </label>

            <label className="block">
              <span className={labelCls}>Location</span>
              <input
                type="text"
                placeholder="e.g. Nuwakot / Field Office"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
        </div>

        {/* WORK DETAILS */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Briefcase className="h-4 w-4 text-slate-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Work Details
            </h4>
          </div>

          <label className="block">
            <span className={labelCls}>
              Role <span className="text-rose-500">*</span>
            </span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as TeamRole)}
              className={`${inputCls} cursor-pointer`}
            >
              {TEAM_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <div>
            <div className="mb-1.5">
              <span className={labelCls}>
                Assign Project(s) <span className="text-rose-500">*</span>
              </span>
              <span className="text-xs text-slate-400 block mt-0.5">
                Staff can be assigned to multiple projects simultaneously.
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 max-h-36 overflow-y-auto">
              {projects.length === 0 && (
                <p className="text-xs text-slate-500">
                  No projects found. Create a project first, then add team members.
                </p>
              )}
              {projects.map((proj) => (
                <label
                  key={proj.id}
                  className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer hover:text-blue-600 transition"
                >
                  <input
                    type="checkbox"
                    checked={selectedProjects.includes(proj.id)}
                    onChange={() => handleToggleProject(proj.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <span>{proj.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* LOGIN ACCOUNT */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Key className="h-4 w-4 text-slate-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Login Account
            </h4>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className={labelCls}>
                Temporary Password <span className="text-rose-500">*</span>
              </span>
              <button
                type="button"
                onClick={() => setTempPassword(generatePassword())}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer flex items-center gap-1"
              >
                <Sparkles className="h-3 w-3" />
                Generate Secure
              </button>
            </div>

            <div className="relative mt-1">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                placeholder="Enter initial temporary password..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              Staff must change their password after first login. Share it with them securely.
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2.5 justify-end border-t border-slate-100 pt-4 mt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || projects.length === 0}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? <Spinner /> : <Key className="h-4 w-4" />}
            {saving ? "Creating..." : "Create Staff Account"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Modal 2: View Staff Details                                        */
/* ------------------------------------------------------------------ */

function ViewStaffDetailsModal({
  member,
  statusBusy,
  onClose,
  onOpenEdit,
  onOpenAssignProject,
  onChangeStatus,
}: {
  member: StaffMember;
  statusBusy: boolean;
  onClose: () => void;
  onOpenEdit: (m: StaffMember) => void;
  onOpenAssignProject: (m: StaffMember) => void;
  onChangeStatus: (m: StaffMember, next: StaffStatus) => void;
}) {
  const st = statusStyles[member.status];

  return (
    <Modal
      wide
      title={member.name}
      subtitle={`${member.role} · ${dash(member.location)}`}
      icon={
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-base font-bold text-white shadow-xs">
          {member.name.charAt(0)}
        </span>
      }
      onClose={onClose}
    >
      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-sm">
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700 font-extrabold text-xl">
              {member.name.charAt(0)}
            </span>
            <div>
              <h4 className="text-base font-bold text-slate-900">{member.name}</h4>
              <p className="text-xs text-slate-500">
                {member.role} · {dash(member.location)}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
            {st.label}
          </span>
        </div>

        {/* Account */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col gap-2 text-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Login Account
          </span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-700">
              <Mail className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                Username: <strong className="text-slate-900">{member.email}</strong>
              </span>
            </div>
            {member.status === "Inactive" ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                <X className="h-3 w-3" /> Account Disabled
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                <Check className="h-3 w-3" /> Account Active
              </span>
            )}
          </div>
          {member.mustChangePassword && (
            <p className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded-md border border-amber-200 mt-1">
              <strong>Notice:</strong> Staff has not changed their initial temporary
              password yet.
            </p>
          )}
        </div>

        {/* Contact */}
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
            Contact Details
          </span>
          <div className="rounded-xl border border-slate-100 bg-white p-3.5 flex flex-col gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <Mail className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                Email: <strong className="text-slate-900">{member.email}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <Phone className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                Phone: <strong className="text-slate-900">{dash(member.phone)}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                Location: <strong className="text-slate-900">{dash(member.location)}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <Clock className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                Joined: <strong className="text-slate-900">{member.joinedDate}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Projects */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Assigned Project{member.assignedProjects.length !== 1 ? "s" : ""} (
              {member.assignedProjects.length})
            </span>
            <button
              type="button"
              onClick={() => onOpenAssignProject(member)}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
            >
              Manage Projects
            </button>
          </div>
          {member.assignedProjects.length === 0 ? (
            <p className="text-xs text-slate-400 italic">No projects assigned.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {member.assignedProjects.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-800"
                >
                  <FolderKanban className="h-3.5 w-3.5 text-blue-600" />
                  {p.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Workload */}
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
            Workload & Tasks
          </span>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5 text-center">
              <span className="text-2xl font-extrabold text-blue-700 block">
                {member.activeTasksCount}
              </span>
              <span className="text-xs font-medium text-blue-900 mt-0.5 block">
                Active Tasks
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-center">
              <span className="text-2xl font-extrabold text-slate-700 block">
                {member.completedTasksCount}
              </span>
              <span className="text-xs font-medium text-slate-600 mt-0.5 block">
                Completed Tasks
              </span>
            </div>
          </div>
        </div>

        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
            Assigned Task List
          </span>
          {member.assignedTasks.length > 0 ? (
            <ul className="rounded-xl border border-slate-100 bg-white p-3 flex flex-col gap-2 text-xs">
              {member.assignedTasks.map((t, idx) => (
                <li key={idx} className="flex items-start gap-2 text-slate-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0 mt-1.5" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400 italic">
              No active tasks. Assign activities from the Activities page.
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenEdit(member)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5 text-slate-500" />
              Edit Details
            </button>
            <button
              type="button"
              onClick={() => onOpenAssignProject(member)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <FolderKanban className="h-3.5 w-3.5 text-slate-500" />
              Assign Project
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">Status:</span>
            <select
              value={member.status}
              disabled={statusBusy}
              onChange={(e) => onChangeStatus(member, e.target.value as StaffStatus)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-60"
            >
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      <div className="flex justify-end border-t border-slate-100 p-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Modal 3: Edit Staff Member                                         */
/* ------------------------------------------------------------------ */

function EditStaffModal({
  member,
  onClose,
  onSave,
}: {
  member: StaffMember;
  onClose: () => void;
  onSave: (input: UpdateStaffInput) => Promise<string | null>;
}) {
  const [name, setName] = useState(member.name);
  const [role, setRole] = useState<TeamRole>(member.role);
  const [email, setEmail] = useState(member.email);
  const [phone, setPhone] = useState(member.phone);
  const [location, setLocation] = useState(member.location);
  const [status, setStatus] = useState<StaffStatus>(member.status);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    setSaving(true);
    const err = await onSave({ name, email, phone, location, role, status });
    if (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Edit Staff Member"
      subtitle={`${member.name} (${member.role})`}
      icon={iconBox("bg-blue-50", "text-blue-600", <Edit3 className="h-4 w-4" />)}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-6 flex flex-col gap-4"
      >
        <label className="block">
          <span className={labelCls}>Full Name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>Role</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as TeamRole)}
              className={`${inputCls} cursor-pointer`}
            >
              {TEAM_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>Status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StaffStatus)}
              className={`${inputCls} cursor-pointer`}
            >
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Inactive">Inactive</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setError("");
                setEmail(e.target.value);
              }}
              className={inputCls}
            />
          </label>

          <label className="block">
            <span className={labelCls}>Phone</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        <label className="block">
          <span className={labelCls}>Location</span>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className={inputCls}
          />
        </label>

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
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:opacity-60"
          >
            {saving ? <Spinner /> : <Check className="h-4 w-4" />}
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Modal 4: Assign Projects                                           */
/* ------------------------------------------------------------------ */

function AssignProjectModal({
  member,
  projects,
  onClose,
  onSave,
}: {
  member: StaffMember;
  projects: ProjectOption[];
  onClose: () => void;
  onSave: (projectIds: string[]) => Promise<string | null>;
}) {
  const [selected, setSelected] = useState<string[]>(
    member.assignedProjects.map((p) => p.id)
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleToggle(id: string) {
    if (selected.includes(id)) {
      if (selected.length === 1) {
        return setError("A staff member must be assigned to at least one project.");
      }
      setSelected(selected.filter((p) => p !== id));
    } else {
      setSelected([...selected, id]);
    }
    setError("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (selected.length === 0) {
      return setError("Please select at least one project.");
    }
    setSaving(true);
    const err = await onSave(selected);
    if (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Assign Projects"
      subtitle={`Configure project assignments for ${member.name}`}
      icon={iconBox("bg-blue-50", "text-blue-600", <FolderKanban className="h-4 w-4" />)}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-6 flex flex-col gap-4"
      >
        <p className="text-xs text-slate-500">
          Staff can be assigned to multiple projects. Select all projects where{" "}
          <strong>{member.name}</strong> will contribute:
        </p>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 max-h-56 overflow-y-auto">
          {projects.length === 0 && (
            <p className="text-xs text-slate-500">No projects found.</p>
          )}
          {projects.map((proj) => (
            <label
              key={proj.id}
              className="flex items-center justify-between rounded-lg p-2.5 hover:bg-white transition cursor-pointer border border-transparent hover:border-slate-200"
            >
              <div className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-blue-600 shrink-0" />
                <span className="text-xs font-semibold text-slate-800">{proj.name}</span>
              </div>
              <input
                type="checkbox"
                checked={selected.includes(proj.id)}
                onChange={() => handleToggle(proj.id)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </label>
          ))}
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
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:opacity-60"
          >
            {saving ? <Spinner /> : <Check className="h-4 w-4" />}
            {saving ? "Saving..." : "Save Assignments"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

type Notice = {
  type: "success" | "info" | "error";
  title: string;
  message: string;
};

const noticeStyles: Record<Notice["type"], { box: string; title: string; text: string; icon: string; close: string }> = {
  success: {
    box: "border-emerald-200 bg-emerald-50/80",
    title: "text-emerald-900",
    text: "text-emerald-800",
    icon: "text-emerald-600",
    close: "text-emerald-700 hover:bg-emerald-100",
  },
  info: {
    box: "border-blue-200 bg-blue-50/80",
    title: "text-blue-900",
    text: "text-blue-800",
    icon: "text-blue-600",
    close: "text-blue-700 hover:bg-blue-100",
  },
  error: {
    box: "border-rose-200 bg-rose-50/80",
    title: "text-rose-900",
    text: "text-rose-800",
    icon: "text-rose-600",
    close: "text-rose-700 hover:bg-rose-100",
  },
};

export default function TeamManagementPage() {
  const roleFilterId = useId();
  const projectFilterId = useId();
  const statusFilterId = useId();

  // Data from the database (via server actions)
  const [team, setTeam] = useState<StaffMember[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const loadTeam = useCallback(async () => {
    const res = await getTeamData();
    if (res.ok) {
      setTeam(res.data.members);
      setProjects(res.data.projects);
      setLoadError("");
    } else {
      setLoadError(res.error);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<"All" | TeamRole>("All");
  const [selectedProject, setSelectedProject] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState<"All" | StaffStatus>("All");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  const [notification, setNotification] = useState<Notice | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);

  // Modals — we keep ids and derive the member from fresh data,
  // so modals always show the latest values after a refresh.
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const viewingMember = team.find((m) => m.id === viewingId) ?? null;
  const editingMember = team.find((m) => m.id === editingId) ?? null;
  const assigningMember = team.find((m) => m.id === assigningId) ?? null;

  // KPIs
  const totalMembers = team.length;
  const activeMembers = team.filter((m) => m.status === "Active").length;
  const projectLeads = team.filter((m) => m.role === "Project Lead").length;
  const activeTasks = team.reduce((acc, m) => acc + m.activeTasksCount, 0);

  // Filtering
  const query = searchQuery.trim().toLowerCase();
  const filteredTeam = useMemo(() => {
    return team.filter((m) => {
      const matchesSearch =
        query === "" ||
        m.name.toLowerCase().includes(query) ||
        m.email.toLowerCase().includes(query) ||
        m.location.toLowerCase().includes(query);
      const matchesRole = selectedRole === "All" || m.role === selectedRole;
      const matchesProject =
        selectedProject === "All" ||
        m.assignedProjects.some((p) => p.id === selectedProject);
      const matchesStatus = selectedStatus === "All" || m.status === selectedStatus;
      return matchesSearch && matchesRole && matchesProject && matchesStatus;
    });
  }, [team, query, selectedRole, selectedProject, selectedStatus]);

  /* ---------- Handlers (each returns an error string or null) ---------- */

  async function handleSaveNewStaff(input: NewStaffInput): Promise<string | null> {
    const res = await createTeamMember(input);
    if (!res.ok) return res.error;

    await loadTeam();
    setIsAddModalOpen(false);
    setNotification({
      type: "success",
      title: "Staff Account Created Successfully",
      message: `Account created for ${input.name.trim()} (${input.email.trim().toLowerCase()}). Temporary password: "${input.tempPassword}". Share it securely — they will be asked to change it on first login.`,
    });
    return null;
  }

  async function handleSaveEdit(id: string, input: UpdateStaffInput): Promise<string | null> {
    const res = await updateTeamMember(id, input);
    if (!res.ok) return res.error;

    await loadTeam();
    setEditingId(null);
    setNotification({
      type: "info",
      title: "Staff Details Updated",
      message: `Profile for ${input.name.trim()} has been updated.`,
    });
    return null;
  }

  async function handleSaveAssignedProjects(
    id: string,
    projectIds: string[]
  ): Promise<string | null> {
    const res = await updateTeamMemberProjects(id, projectIds);
    if (!res.ok) return res.error;

    await loadTeam();
    setAssigningId(null);
    setNotification({
      type: "info",
      title: "Project Assignments Updated",
      message: `Assigned to ${projectIds.length} project(s).`,
    });
    return null;
  }

  async function handleQuickChangeStatus(member: StaffMember, next: StaffStatus) {
    setStatusBusy(true);
    const res = await updateTeamMemberStatus(member.id, next);
    if (res.ok) {
      await loadTeam();
    } else {
      setNotification({ type: "error", title: "Could not change status", message: res.error });
    }
    setStatusBusy(false);
  }

  const ns = notification ? noticeStyles[notification.type] : null;

  return (
    <>
      <ManagerTopBar
        title="Team Management"
        subtitle="Manage staff details, accounts, projects, and workloads"
        searchPlaceholder="Search by name or email..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Team Management
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 border border-blue-200">
                <ShieldCheck className="h-3 w-3" /> PM
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 mt-1">
              Manage staff details, accounts, projects, and workloads
            </p>
          </div>
        </div>

        {/* Notification */}
        {notification && ns && (
          <div
            role={notification.type === "error" ? "alert" : "status"}
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-xs ${ns.box}`}
          >
            <div className="flex items-start gap-3">
              {notification.type === "error" ? (
                <AlertCircle className={`h-5 w-5 shrink-0 mt-0.5 ${ns.icon}`} />
              ) : (
                <CheckCircle2 className={`h-5 w-5 shrink-0 mt-0.5 ${ns.icon}`} />
              )}
              <div>
                <h4 className={`text-xs font-bold ${ns.title}`}>{notification.title}</h4>
                <p className={`text-xs mt-0.5 leading-relaxed ${ns.text}`}>
                  {notification.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              aria-label="Dismiss"
              className={`rounded-lg p-1 cursor-pointer ${ns.close}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-800"
          >
            <span className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 text-rose-600" />
              {loadError}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                void loadTeam();
              }}
              className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* KPI cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Members
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {totalMembers}
              </span>
              <span className="text-xs text-slate-400">Staff across all projects</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Users className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                Active Members
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {activeMembers}
              </span>
              <span className="text-xs text-emerald-600 font-medium">
                Field and office staff on duty
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <UserCheck className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-purple-700 uppercase tracking-wide">
                Project Leads
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {projectLeads}
              </span>
              <span className="text-xs text-purple-600 font-medium">
                Managing project portfolios
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
              <Briefcase className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                Active Tasks
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {activeTasks}
              </span>
              <span className="text-xs text-blue-600 font-medium">
                Currently assigned tasks
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <ListTodo className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Filters & actions */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor={roleFilterId} className="text-xs font-semibold text-slate-500">
                Role:
              </label>
              <select
                id={roleFilterId}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as "All" | TeamRole)}
                className={selectCls}
              >
                <option value="All">All Roles</option>
                {TEAM_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor={projectFilterId} className="text-xs font-semibold text-slate-500">
                Project:
              </label>
              <select
                id={projectFilterId}
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className={`${selectCls} max-w-[180px] truncate`}
              >
                <option value="All">All Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor={statusFilterId} className="text-xs font-semibold text-slate-500">
                Status:
              </label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as "All" | StaffStatus)}
                className={selectCls}
              >
                <option value="All">All Status</option>
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            {(searchQuery ||
              selectedRole !== "All" ||
              selectedProject !== "All" ||
              selectedStatus !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedRole("All");
                  setSelectedProject("All");
                  setSelectedStatus("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center rounded-xl border border-slate-200/80 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                title="Card Directory Layout"
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  viewMode === "cards"
                    ? "bg-white text-blue-600 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                title="Table List Layout"
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  viewMode === "table"
                    ? "bg-white text-blue-600 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" />
                Table
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Plus className="h-4 w-4" />
              Add Team Member
            </button>
          </div>
        </div>

        {/* Directory */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">
              Staff Directory ({filteredTeam.length})
            </h3>
            <span className="text-xs text-slate-500">
              — Showing {filteredTeam.length} of {team.length} members
            </span>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-12 text-sm text-slate-500 shadow-xs">
              <Spinner /> Loading team members...
            </div>
          ) : filteredTeam.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-slate-500 shadow-xs">
              <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700">No staff members found</p>
              <p className="text-xs text-slate-400 mt-1">
                {team.length === 0
                  ? "Add your first team member to get started."
                  : "Try adjusting your search by name/email or filters."}
              </p>
            </div>
          ) : viewMode === "cards" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredTeam.map((member) => {
                const rStyle = roleStyles[member.role];
                const sStyle = statusStyles[member.status];

                return (
                  <div
                    key={member.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md hover:border-blue-200 group"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-lg font-extrabold text-white shadow-xs">
                          {member.name.charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setViewingId(member.id)}
                            className="text-left font-bold text-slate-900 text-base group-hover:text-blue-600 transition cursor-pointer"
                          >
                            {member.name}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span
                              className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-semibold border ${rStyle}`}
                            >
                              {member.role}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border ${sStyle.badge}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${sStyle.dot}`} />
                              {sStyle.label}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3.5 flex items-center gap-1.5 text-xs text-slate-600">
                        <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="font-medium text-slate-800 truncate">{member.email}</span>
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-400">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          {dash(member.location)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3 shrink-0" />
                          {dash(member.phone)}
                        </span>
                      </div>

                      <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">
                          Projects:{" "}
                          <strong className="text-slate-900">{member.assignedProjects.length}</strong>
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="font-semibold text-blue-700">
                          Active Tasks:{" "}
                          <strong className="text-blue-900">{member.activeTasksCount}</strong>
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {member.assignedProjects.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 font-medium truncate max-w-[190px]"
                            title={p.name}
                          >
                            <FolderKanban className="h-2.5 w-2.5 text-slate-400 shrink-0" />
                            <span className="truncate">{p.name}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingId(member.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5 text-slate-400" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(member.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-slate-400" />
                          Edit
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setAssigningId(member.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 hover:text-blue-800 transition cursor-pointer"
                      >
                        <FolderKanban className="h-3.5 w-3.5 text-blue-600" />
                        Assign Project
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-left text-sm">
                  <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-3.5">Staff Member</th>
                      <th className="px-6 py-3.5">Role</th>
                      <th className="px-6 py-3.5">Assigned Projects</th>
                      <th className="px-6 py-3.5">Contact</th>
                      <th className="px-6 py-3.5">Active Tasks</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTeam.map((member) => {
                      const rStyle = roleStyles[member.role];
                      const sStyle = statusStyles[member.status];

                      return (
                        <tr key={member.id} className="hover:bg-slate-50/60 transition group">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 font-bold text-sm border border-blue-200/70">
                                {member.name.charAt(0)}
                              </span>
                              <div className="flex flex-col">
                                <button
                                  type="button"
                                  onClick={() => setViewingId(member.id)}
                                  className="text-left font-bold text-slate-900 group-hover:text-blue-600 transition cursor-pointer"
                                >
                                  {member.name}
                                </button>
                                <span className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                                  <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                                  {dash(member.location)}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold border ${rStyle}`}
                            >
                              {member.role}
                            </span>
                          </td>

                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-1.5 max-w-xs">
                              {member.assignedProjects.map((p) => (
                                <span
                                  key={p.id}
                                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700 font-medium"
                                >
                                  <FolderKanban className="h-3 w-3 text-slate-400 shrink-0" />
                                  <span className="truncate max-w-[140px]">{p.name}</span>
                                </span>
                              ))}
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <div className="flex flex-col text-xs text-slate-600 gap-0.5">
                              <span className="flex items-center gap-1 text-slate-800 font-medium">
                                <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                                {member.email}
                              </span>
                              <span className="flex items-center gap-1 text-slate-500">
                                <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                                {dash(member.phone)}
                              </span>
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1.5 font-bold text-xs text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                              <ListTodo className="h-3.5 w-3.5 text-blue-600" />
                              {member.activeTasksCount} active
                            </span>
                          </td>

                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${sStyle.badge}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${sStyle.dot}`} />
                              {sStyle.label}
                            </span>
                          </td>

                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingId(member.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5 text-slate-400" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(member.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5 text-slate-400" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setAssigningId(member.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 hover:text-blue-800 transition cursor-pointer"
                              >
                                <FolderKanban className="h-3.5 w-3.5 text-blue-600" />
                                Assign
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {isAddModalOpen && (
        <AddStaffModal
          projects={projects}
          onClose={() => setIsAddModalOpen(false)}
          onSave={handleSaveNewStaff}
        />
      )}

      {viewingMember && (
        <ViewStaffDetailsModal
          member={viewingMember}
          statusBusy={statusBusy}
          onClose={() => setViewingId(null)}
          onOpenEdit={(m) => {
            setViewingId(null);
            setEditingId(m.id);
          }}
          onOpenAssignProject={(m) => setAssigningId(m.id)}
          onChangeStatus={handleQuickChangeStatus}
        />
      )}

      {editingMember && (
        <EditStaffModal
          member={editingMember}
          onClose={() => setEditingId(null)}
          onSave={(input) => handleSaveEdit(editingMember.id, input)}
        />
      )}

      {assigningMember && (
        <AssignProjectModal
          member={assigningMember}
          projects={projects}
          onClose={() => setAssigningId(null)}
          onSave={(ids) => handleSaveAssignedProjects(assigningMember.id, ids)}
        />
      )}
    </>
  );
}