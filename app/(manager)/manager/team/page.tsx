"use client";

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
  Calendar,
  Building,
  User,
  CheckCircle2,
  AlertCircle,
  Clock,
  UserX,
  Lock,
  Key,
  ShieldCheck,
  ArrowRight,
  EyeOff,
  Sparkles,
  LayoutGrid,
  Table as TableIcon,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

/* ------------------------------------------------------------------ */
/* Types & Constants                                                   */
/* ------------------------------------------------------------------ */

export type TeamRole =
  | "Project Lead"
  | "Field Officer"
  | "Finance Officer"
  | "Health Specialist"
  | "Regional Engineer"
  | "Agronomist"
  | "M&E Specialist";

export type StaffStatus = "Active" | "On Leave" | "Inactive";

export type StaffMember = {
  id: string;
  name: string;
  role: TeamRole;
  email: string;
  phone: string;
  location: string;
  assignedProjects: string[]; // Supports multiple projects
  activeTasksCount: number;
  completedTasksCount: number;
  assignedTasks: string[]; // List of specific active tasks
  status: StaffStatus;
  joinedDate: string;
  bio?: string;
  tempPassword?: string;
  mustChangePassword?: boolean;
};

export const AVAILABLE_PROJECTS = [
  "Rural Student Digital Literacy",
  "Community Health & Nutrition Camp",
  "Karnali Safe Drinking Water Initiative",
  "Community Climate Resilient Farming",
  "Youth Skills Training",
];

export const AVAILABLE_ROLES: TeamRole[] = [
  "Project Lead",
  "Field Officer",
  "Finance Officer",
  "Health Specialist",
  "Regional Engineer",
  "Agronomist",
  "M&E Specialist",
];

// Initial dataset strictly matching the 4 KPI figures:
// Total Members: 7 | Active Members: 6 | Project Leads: 1 | Active Tasks: 16
const initialTeam: StaffMember[] = [
  {
    id: "tm-1",
    name: "Sita Sharma",
    role: "Project Lead",
    email: "sita.sharma@sakshya.org.np",
    phone: "+977 9851023456",
    location: "Kathmandu / Nuwakot",
    assignedProjects: [
      "Rural Student Digital Literacy",
      "Youth Skills Training",
    ],
    activeTasksCount: 4,
    completedTasksCount: 18,
    assignedTasks: [
      "Conduct quarterly stakeholder review with district education officers",
      "Approve training curriculum and budget reconciliations",
      "Coordinate with donor representatives on milestone deliverables",
      "Review field monitoring and evaluation reports",
    ],
    status: "Active",
    joinedDate: "15 Jan 2024",
    bio: "Senior development practitioner with 8+ years experience managing education and community capacity building programs.",
    mustChangePassword: false,
  },
  {
    id: "tm-2",
    name: "Ramesh Thapa",
    role: "Field Officer",
    email: "ramesh.thapa@sakshya.org.np",
    phone: "+977 9841234567",
    location: "Nuwakot",
    assignedProjects: ["Rural Student Digital Literacy"],
    activeTasksCount: 2,
    completedTasksCount: 12,
    assignedTasks: [
      "Visit schools and collect student details",
      "Submit weekly field progress report",
    ],
    status: "Active",
    joinedDate: "01 Mar 2025",
    bio: "Lead trainer specializing in teacher curriculum development and rural youth skill acquisition.",
    mustChangePassword: false,
  },
  {
    id: "tm-3",
    name: "Dr. Bishal Adhikari",
    role: "Health Specialist",
    email: "dr.bishal@sakshya.org.np",
    phone: "+977 9861345678",
    location: "Kaski / Pokhara",
    assignedProjects: ["Community Health & Nutrition Camp"],
    activeTasksCount: 3,
    completedTasksCount: 14,
    assignedTasks: [
      "Supervise maternal screening diagnostics at rural health posts",
      "Conduct training for local female community health volunteers (FCHVs)",
      "Reconcile medical inventory and cold chain vaccine storage",
    ],
    status: "Active",
    joinedDate: "10 Feb 2025",
    bio: "Public health physician supervising rural maternal care camps, diagnostics, and preventative health outreach.",
    mustChangePassword: false,
  },
  {
    id: "tm-4",
    name: "Pooja Gurung",
    role: "Finance Officer",
    email: "pooja.gurung@sakshya.org.np",
    phone: "+977 9801456789",
    location: "Pokhara",
    assignedProjects: [
      "Community Health & Nutrition Camp",
      "Rural Student Digital Literacy",
    ],
    activeTasksCount: 2,
    completedTasksCount: 9,
    assignedTasks: [
      "Verify field allowance receipts and hotel accommodations",
      "Prepare monthly expense disbursement summary for management approval",
    ],
    status: "Active",
    joinedDate: "01 Aug 2025",
    bio: "Oversees local vendor procurement, payment proof verifications, and project accounting reconciliation.",
    mustChangePassword: false,
  },
  {
    id: "tm-5",
    name: "Dipendra Shahi",
    role: "Regional Engineer",
    email: "dipendra.shahi@sakshya.org.np",
    phone: "+977 9871567890",
    location: "Jumla / Karnali",
    assignedProjects: ["Karnali Safe Drinking Water Initiative"],
    activeTasksCount: 1,
    completedTasksCount: 22,
    assignedTasks: [
      "Inspect intake pipeline construction and test water pressure valves",
    ],
    status: "Active",
    joinedDate: "15 Jun 2024",
    bio: "Civil and water sanitation engineer coordinating gravity-flow supply schemes and community water committees.",
    mustChangePassword: false,
  },
  {
    id: "tm-6",
    name: "Sunita Chaudhary",
    role: "Agronomist",
    email: "sunita.chaudhary@sakshya.org.np",
    phone: "+977 9812678901",
    location: "Lumbini / Nawalparasi",
    assignedProjects: ["Community Climate Resilient Farming"],
    activeTasksCount: 3,
    completedTasksCount: 8,
    assignedTasks: [
      "Distribute flood-resilient paddy seed kits to registered cooperatives",
      "Establish 3 solar drip irrigation test beds with local farmers",
      "Conduct soil PH analysis workshops for community groups",
    ],
    status: "Active",
    joinedDate: "05 Nov 2025",
    bio: "Expert in agroforestry, climate-resilient crop varieties, and community seedling nurseries.",
    mustChangePassword: false,
  },
  {
    id: "tm-7",
    name: "Karan KC",
    role: "Field Officer",
    email: "karan.kc@sakshya.org.np",
    phone: "+977 9841789012",
    location: "Nawalparasi",
    assignedProjects: ["Community Climate Resilient Farming"],
    activeTasksCount: 1,
    completedTasksCount: 6,
    assignedTasks: [
      "Follow up with farmer group leaders on germination progress",
    ],
    status: "On Leave",
    joinedDate: "10 Dec 2025",
    bio: "Field mobilizer organizing farmer self-help groups and demonstration plots.",
    mustChangePassword: false,
  },
];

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

const TEAM_STORAGE_KEY = "sakshya_team_members_v2";

/* ------------------------------------------------------------------ */
/* Accessible Modal Shell                                             */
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
        className={`flex max-h-[92vh] w-full ${
          wide ? "max-w-2xl" : "max-w-lg"
        } flex-col rounded-2xl bg-white shadow-2xl outline-none`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon}
            <div className="min-w-0">
              {eyebrow && (
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 block">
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
/* Modal 1: Add Team Member Form                                      */
/* (Personal Details + Work Details + Login Account)                  */
/* ------------------------------------------------------------------ */

function AddStaffModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (newStaff: StaffMember) => void;
}) {
  // Personal Details
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");

  // Work Details
  const [role, setRole] = useState<TeamRole>("Field Officer");
  const [selectedProjects, setSelectedProjects] = useState<string[]>([
    AVAILABLE_PROJECTS[0],
  ]);

  // Login Account Details
  const [tempPassword, setTempPassword] = useState("Sakshya@2026");
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");

  function handleToggleProject(project: string) {
    if (selectedProjects.includes(project)) {
      if (selectedProjects.length === 1) return; // Keep at least one
      setSelectedProjects(selectedProjects.filter((p) => p !== project));
    } else {
      setSelectedProjects([...selectedProjects, project]);
    }
  }

  function handleGeneratePassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$";
    let pwd = "";
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setTempPassword(pwd);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return setError("Full name is required.");
    if (!email.trim()) return setError("Email address is required.");
    if (selectedProjects.length === 0)
      return setError("Please assign at least one project.");
    if (!tempPassword.trim())
      return setError("Temporary password is required for staff login.");

    const staff: StaffMember = {
      id: `tm-${Date.now()}`,
      name: fullName.trim(),
      role,
      email: email.trim().toLowerCase(),
      phone: phone.trim() || "+977 9800000000",
      location: location.trim() || "Field Base",
      assignedProjects: selectedProjects,
      activeTasksCount: 0,
      completedTasksCount: 0,
      assignedTasks: ["Onboarding and project orientation"],
      status: "Active",
      joinedDate: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      bio: `Assigned as ${role} for ${selectedProjects.join(", ")}.`,
      tempPassword: tempPassword.trim(),
      mustChangePassword: true,
    };

    onSave(staff);
  }

  return (
    <Modal
      wide
      title="Add Team Member"
      subtitle="Create a staff account and assign projects."
      icon={iconBox("bg-blue-50", "text-blue-600", <Plus className="h-4 w-4" />)}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-6 text-sm">
        {/* Banner: Form Info */}
        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="text-xs text-blue-900 leading-relaxed">
            <span className="font-bold">Unified Staff Profile & Login Account:</span>{" "}
            This form creates both the staff member&apos;s project directory profile and their login account. The staff member can log in using their email and temporary password, and will be prompted to change their password upon first login.
          </div>
        </div>

        {/* 1. PERSONAL DETAILS */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <User className="h-4 w-4 text-slate-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Personal Details
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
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
            </div>

            <div>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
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
            </div>

            <div>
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
        </div>

        {/* 2. WORK DETAILS */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Briefcase className="h-4 w-4 text-slate-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Work Details
            </h4>
          </div>

          <div>
            <label className="block">
              <span className={labelCls}>
                Role <span className="text-rose-500">*</span>
              </span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as TeamRole)}
                className={`${inputCls} cursor-pointer`}
              >
                {AVAILABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <label className="block mb-1.5">
              <span className={labelCls}>
                Assign Project(s) <span className="text-rose-500">*</span>
              </span>
              <span className="text-xs text-slate-400 block mt-0.5">
                Staff can be assigned to multiple projects simultaneously.
              </span>
            </label>
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 max-h-36 overflow-y-auto">
              {AVAILABLE_PROJECTS.map((proj) => {
                const isChecked = selectedProjects.includes(proj);
                return (
                  <label
                    key={proj}
                    className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer hover:text-blue-600 transition"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleProject(proj)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span>{proj}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. LOGIN ACCOUNT */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Key className="h-4 w-4 text-slate-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Login Account
            </h4>
          </div>

          <div>
            <label className="block">
              <div className="flex items-center justify-between">
                <span className={labelCls}>
                  Temporary Password <span className="text-rose-500">*</span>
                </span>
                <button
                  type="button"
                  onClick={handleGeneratePassword}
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
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </label>
            <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              Staff must change their password after first login.
            </p>
          </div>
        </div>

        {/* Footer Warning & Actions */}
        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-100 pt-4 mt-1">
          <span className="text-[11px] font-medium text-slate-400 italic">
            UI preview only — not connected to your app.
          </span>

          <div className="flex items-center gap-2.5 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer"
            >
              <Key className="h-4 w-4" />
              Create Staff Account
            </button>
          </div>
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
  onClose,
  onOpenEdit,
  onOpenAssignProject,
  onToggleStatus,
}: {
  member: StaffMember;
  onClose: () => void;
  onOpenEdit: (m: StaffMember) => void;
  onOpenAssignProject: (m: StaffMember) => void;
  onToggleStatus: (m: StaffMember, nextStatus: StaffStatus) => void;
}) {
  const st = statusStyles[member.status];
  const rStyle = roleStyles[member.role];

  return (
    <Modal
      wide
      title={member.name}
      subtitle={`${member.role} · ${member.location}`}
      icon={
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-base font-bold text-white shadow-xs">
          {member.name.charAt(0)}
        </span>
      }
      onClose={onClose}
    >
      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-sm">
        {/* Header Profile Info & Status */}
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700 font-extrabold text-xl">
              {member.name.charAt(0)}
            </span>
            <div>
              <h4 className="text-base font-bold text-slate-900">{member.name}</h4>
              <p className="text-xs text-slate-500">
                {member.role} · {member.location}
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

        {/* Account & Login Status */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col gap-2 text-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Login Account Credentials
          </span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-700">
              <Mail className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                Username: <strong className="text-slate-900">{member.email}</strong>
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              <Check className="h-3 w-3" /> Account Active
            </span>
          </div>
          {member.mustChangePassword && (
            <p className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded-md border border-amber-200 mt-1">
              <strong>Notice:</strong> Staff has not changed their initial temporary password yet.
            </p>
          )}
        </div>

        {/* Contact Information */}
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
                Phone: <strong className="text-slate-900">{member.phone}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                Location: <strong className="text-slate-900">{member.location}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Assigned Projects */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Assigned Project{member.assignedProjects.length > 1 ? "s" : ""} ({member.assignedProjects.length})
            </span>
            <button
              type="button"
              onClick={() => onOpenAssignProject(member)}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
            >
              Manage Projects
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {member.assignedProjects.map((p) => (
              <span
                key={p}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-800"
              >
                <FolderKanban className="h-3.5 w-3.5 text-blue-600" />
                {p}
              </span>
            ))}
          </div>
        </div>

        {/* Task Summary (Active vs Completed) */}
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

        {/* Assigned Tasks List */}
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
            Assigned Task List
          </span>
          {member.assignedTasks && member.assignedTasks.length > 0 ? (
            <ul className="rounded-xl border border-slate-100 bg-white p-3 flex flex-col gap-2 text-xs">
              {member.assignedTasks.map((t, idx) => (
                <li key={idx} className="flex items-start gap-2 text-slate-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0 mt-1.5" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400 italic">No specific tasks assigned yet. PM can assign activities from the Activities page.</p>
          )}
        </div>

        {/* Actions Bar */}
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

          {/* Quick Change Status Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">Status:</span>
            <select
              value={member.status}
              onChange={(e) =>
                onToggleStatus(member, e.target.value as StaffStatus)
              }
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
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
  onSave: (updated: StaffMember) => void;
}) {
  const [name, setName] = useState(member.name);
  const [role, setRole] = useState<TeamRole>(member.role);
  const [email, setEmail] = useState(member.email);
  const [phone, setPhone] = useState(member.phone);
  const [location, setLocation] = useState(member.location);
  const [status, setStatus] = useState<StaffStatus>(member.status);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    onSave({
      ...member,
      name: name.trim(),
      role,
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      location: location.trim(),
      status,
    });
  }

  return (
    <Modal
      title="Edit Staff Member"
      subtitle={`${member.name} (${member.role})`}
      icon={iconBox("bg-blue-50", "text-blue-600", <Edit3 className="h-4 w-4" />)}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
        <div>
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
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block">
              <span className={labelCls}>Role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as TeamRole)}
                className={`${inputCls} cursor-pointer`}
              >
                {AVAILABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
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
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block">
              <span className={labelCls}>Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>

          <div>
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
        </div>

        <div>
          <label className="block">
            <span className={labelCls}>Location</span>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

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
/* Modal 4: Assign Projects Modal                                     */
/* ------------------------------------------------------------------ */

function AssignProjectModal({
  member,
  onClose,
  onSave,
}: {
  member: StaffMember;
  onClose: () => void;
  onSave: (updatedProjects: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>(member.assignedProjects);
  const [error, setError] = useState("");

  function handleToggle(project: string) {
    if (selected.includes(project)) {
      if (selected.length === 1) {
        return setError("A staff member must be assigned to at least one project.");
      }
      setSelected(selected.filter((p) => p !== project));
      setError("");
    } else {
      setSelected([...selected, project]);
      setError("");
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (selected.length === 0) {
      return setError("Please select at least one project.");
    }
    onSave(selected);
  }

  return (
    <Modal
      title="Assign Projects"
      subtitle={`Configure project assignments for ${member.name}`}
      icon={iconBox("bg-blue-50", "text-blue-600", <FolderKanban className="h-4 w-4" />)}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
        <p className="text-xs text-slate-500">
          Staff can be assigned to multiple projects. Select all projects where <strong>{member.name}</strong> will contribute:
        </p>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 max-h-56 overflow-y-auto">
          {AVAILABLE_PROJECTS.map((proj) => {
            const isChecked = selected.includes(proj);
            return (
              <label
                key={proj}
                className="flex items-center justify-between rounded-lg p-2.5 hover:bg-white transition cursor-pointer border border-transparent hover:border-slate-200"
              >
                <div className="flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-blue-600 shrink-0" />
                  <span className="text-xs font-semibold text-slate-800">{proj}</span>
                </div>
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => handleToggle(proj)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
              </label>
            );
          })}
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
            Save Assignments
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Page Main Component                                                */
/* ------------------------------------------------------------------ */

export default function TeamManagementPage() {
  const roleFilterId = useId();
  const projectFilterId = useId();
  const statusFilterId = useId();

  // Load from localStorage or default
  const [team, setTeam] = useState<StaffMember[]>(initialTeam);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(TEAM_STORAGE_KEY);
      if (stored) {
        setTeam(JSON.parse(stored));
      }
    } catch {
      // ignore
    }
    setIsLoaded(true);
  }, []);

  function saveTeam(updated: StaffMember[]) {
    setTeam(updated);
    try {
      localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  }

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<"All" | TeamRole>("All");
  const [selectedProject, setSelectedProject] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState<"All" | StaffStatus>("All");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  // Notification Banner
  const [notification, setNotification] = useState<{
    type: "success" | "info";
    title: string;
    message: string;
  } | null>(null);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingMember, setViewingMember] = useState<StaffMember | null>(null);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [assigningProjectsMember, setAssigningProjectsMember] =
    useState<StaffMember | null>(null);

  // 4 Top Cards KPI matching user prompt:
  // Total Members: 7 | Active Members: 6 | Project Leads: 1 | Active Tasks: 16
  const totalMembers = team.length;
  const activeMembers = team.filter((m) => m.status === "Active").length;
  const projectLeads = team.filter((m) => m.role === "Project Lead").length;
  const activeTasks = team.reduce((acc, curr) => acc + curr.activeTasksCount, 0);

  // Dynamic projects list for filters
  const projectList = useMemo(() => {
    return Array.from(
      new Set([...AVAILABLE_PROJECTS, ...team.flatMap((m) => m.assignedProjects)])
    );
  }, [team]);

  // Filtered rows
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
        selectedProject === "All" || m.assignedProjects.includes(selectedProject);
      const matchesStatus =
        selectedStatus === "All" || m.status === selectedStatus;

      return matchesSearch && matchesRole && matchesProject && matchesStatus;
    });
  }, [team, query, selectedRole, selectedProject, selectedStatus]);

  function handleSaveNewStaff(newStaff: StaffMember) {
    const updated = [newStaff, ...team];
    saveTeam(updated);
    setIsAddModalOpen(false);

    setNotification({
      type: "success",
      title: "Staff Account Created Successfully",
      message: `Account created for ${newStaff.name} (${newStaff.email}). Temporary password: "${newStaff.tempPassword}". Staff can now log in and will be asked to change password upon first login.`,
    });
  }

  function handleSaveEdit(updatedMember: StaffMember) {
    const updated = team.map((m) => (m.id === updatedMember.id ? updatedMember : m));
    saveTeam(updated);
    if (viewingMember && viewingMember.id === updatedMember.id) {
      setViewingMember(updatedMember);
    }
    setEditingMember(null);
    setNotification({
      type: "info",
      title: "Staff Details Updated",
      message: `Profile and operational assignments for ${updatedMember.name} have been updated.`,
    });
  }

  function handleSaveAssignedProjects(updatedProjects: string[]) {
    if (!assigningProjectsMember) return;
    const updatedMember = {
      ...assigningProjectsMember,
      assignedProjects: updatedProjects,
    };
    const updated = team.map((m) =>
      m.id === assigningProjectsMember.id ? updatedMember : m
    );
    saveTeam(updated);
    if (viewingMember && viewingMember.id === assigningProjectsMember.id) {
      setViewingMember(updatedMember);
    }
    setAssigningProjectsMember(null);
    setNotification({
      type: "info",
      title: "Project Assignments Updated",
      message: `${updatedMember.name} is now assigned to ${updatedProjects.length} project(s).`,
    });
  }

  function handleQuickChangeStatus(member: StaffMember, nextStatus: StaffStatus) {
    const updatedMember = { ...member, status: nextStatus };
    const updated = team.map((m) => (m.id === member.id ? updatedMember : m));
    saveTeam(updated);
    if (viewingMember && viewingMember.id === member.id) {
      setViewingMember(updatedMember);
    }
  }

  return (
    <>
      {/* 1. Header with TopBar */}
      <ManagerTopBar
        title="Team Management"
        subtitle="Manage staff details, accounts, projects, and workloads"
        searchPlaceholder="Search by name or email..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Title Row with PM Badge */}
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

        {/* Success / Info Toast Notification */}
        {notification && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-900 shadow-xs">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-emerald-900">{notification.title}</h4>
                <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">{notification.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 1. Four KPI Summary Cards matching user requirements */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Members */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Members
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {totalMembers}
              </span>
              <span className="text-xs text-slate-400">
                Staff across all projects
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Users className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Active Members */}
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

          {/* Card 3: Project Leads */}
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

          {/* Card 4: Active Tasks */}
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

        {/* 2. Filters & Actions Toolbar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {/* Single Search Box */}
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

            {/* Role Filter */}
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
                {AVAILABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {/* Project Filter */}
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
                {projectList.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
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

            {/* Reset */}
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

          {/* View Toggle & Add Team Member Button */}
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
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add Team Member
            </button>
          </div>
        </div>

        {/* 3. Staff Directory Header & List */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Staff Directory ({filteredTeam.length})
              </h3>
              <span className="text-xs text-slate-500">
                — Showing {filteredTeam.length} of {team.length} members
              </span>
            </div>
          </div>

          {filteredTeam.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-slate-500 shadow-xs">
              <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700">No staff members found</p>
              <p className="text-xs text-slate-400 mt-1">
                Try adjusting your search by name/email or filters.
              </p>
            </div>
          ) : viewMode === "cards" ? (
            /* Cards Directory matching the user's exact specification */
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
                      {/* Top Row: Avatar Circle, Name, Role Badge, Status Badge */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {/* Avatar Circle */}
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-lg font-extrabold text-white shadow-xs">
                            {member.name.charAt(0)}
                          </span>

                          <div>
                            <button
                              type="button"
                              onClick={() => setViewingMember(member)}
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
                      </div>

                      {/* Email */}
                      <div className="mt-3.5 flex items-center gap-1.5 text-xs text-slate-600">
                        <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="font-medium text-slate-800 truncate">{member.email}</span>
                      </div>

                      {/* Location & Phone if available */}
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          {member.location}
                        </span>
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3 shrink-0" />
                          {member.phone}
                        </span>
                      </div>

                      {/* Projects & Active Tasks */}
                      <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">
                          Projects: <strong className="text-slate-900">{member.assignedProjects.length}</strong>
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="font-semibold text-blue-700">
                          Active Tasks: <strong className="text-blue-900">{member.activeTasksCount}</strong>
                        </span>
                      </div>

                      {/* Assigned Projects Preview tags */}
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {member.assignedProjects.map((p) => (
                          <span
                            key={p}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 font-medium truncate max-w-[190px]"
                            title={p}
                          >
                            <FolderKanban className="h-2.5 w-2.5 text-slate-400 shrink-0" />
                            <span className="truncate">{p}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Action Buttons: View, Edit, Assign Project */}
                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingMember(member)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5 text-slate-400" />
                          View
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingMember(member)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-slate-400" />
                          Edit
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setAssigningProjectsMember(member)}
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
            /* Table View Layout */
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
                        <tr
                          key={member.id}
                          className="hover:bg-slate-50/60 transition group"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 font-bold text-sm border border-blue-200/70">
                                {member.name.charAt(0)}
                              </span>
                              <div className="flex flex-col">
                                <button
                                  type="button"
                                  onClick={() => setViewingMember(member)}
                                  className="text-left font-bold text-slate-900 group-hover:text-blue-600 transition cursor-pointer"
                                >
                                  {member.name}
                                </button>
                                <span className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                                  <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                                  {member.location}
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
                                  key={p}
                                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700 font-medium"
                                >
                                  <FolderKanban className="h-3 w-3 text-slate-400 shrink-0" />
                                  <span className="truncate max-w-[140px]">{p}</span>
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
                                {member.phone}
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
                                onClick={() => setViewingMember(member)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5 text-slate-400" />
                                View
                              </button>

                              <button
                                type="button"
                                onClick={() => setEditingMember(member)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5 text-slate-400" />
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => setAssigningProjectsMember(member)}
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

      {/* MODAL 1: Add Team Member (Personal Details + Work Details + Login Account) */}
      {isAddModalOpen && (
        <AddStaffModal
          onClose={() => setIsAddModalOpen(false)}
          onSave={handleSaveNewStaff}
        />
      )}

      {/* MODAL 2: View Staff Details */}
      {viewingMember && (
        <ViewStaffDetailsModal
          member={viewingMember}
          onClose={() => setViewingMember(null)}
          onOpenEdit={(m) => {
            setViewingMember(null);
            setEditingMember(m);
          }}
          onOpenAssignProject={(m) => {
            setAssigningProjectsMember(m);
          }}
          onToggleStatus={handleQuickChangeStatus}
        />
      )}

      {/* MODAL 3: Edit Staff Member */}
      {editingMember && (
        <EditStaffModal
          member={editingMember}
          onClose={() => setEditingMember(null)}
          onSave={handleSaveEdit}
        />
      )}

      {/* MODAL 4: Assign Projects */}
      {assigningProjectsMember && (
        <AssignProjectModal
          member={assigningProjectsMember}
          onClose={() => setAssigningProjectsMember(null)}
          onSave={handleSaveAssignedProjects}
        />
      )}
    </>
  );
}
