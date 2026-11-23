"use client";

import { useId, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";

export type UserRole =
  | "Project Manager"
  | "Finance Officer"
  | "Field Staff"
  | "Donor";
export type UserStatus = "Active" | "Invited" | "Inactive";

export type PlatformUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  status: UserStatus;
  joined: number; // timestamp
  lastLogin: number | null; // timestamp, null = never logged in
  deactivationReason?: string;
};

// ---------------------------------------------------------------
// Sample data (generated, 248 users). Real data will come from the
// database later. A fixed reference date keeps the numbers stable.
// ---------------------------------------------------------------
const DAY = 86_400_000;
const REFERENCE_DATE = Date.UTC(2026, 10, 20); // 20 Nov 2026
const PAGE_SIZE = 10;

const roles: UserRole[] = [
  "Project Manager",
  "Finance Officer",
  "Field Staff",
  "Donor",
];

const roleStyle: Record<UserRole, string> = {
  "Project Manager": "bg-blue-50 text-blue-700 border-blue-200",
  "Finance Officer": "bg-amber-50 text-amber-700 border-amber-200",
  "Field Staff": "bg-teal-50 text-teal-700 border-teal-200",
  Donor: "bg-purple-50 text-purple-700 border-purple-200",
};

const roleBar: Record<UserRole, string> = {
  "Project Manager": "from-blue-600 to-blue-400",
  "Finance Officer": "from-amber-500 to-amber-300",
  "Field Staff": "from-teal-600 to-teal-400",
  Donor: "from-purple-600 to-purple-400",
};

const firstNames = [
  "Aarati", "Ramesh", "Sita", "Hari", "Sunita", "Bikash", "Pratima", "Kishor",
  "Maya", "Anil", "Gita", "Dipendra", "Sabina", "Prakash", "Nirmala", "Rajan",
  "Kabita", "Suresh", "Anita", "Bishal", "Manisha", "Dinesh", "Laxmi",
  "Santosh", "Rekha",
];
const lastNames = [
  "Sharma", "Thapa", "Karki", "Gurung", "Yadav", "Rai", "Shahi", "Tamang",
  "Basnet", "Poudel", "Chaudhary", "Adhikari",
];

const orgs = [
  { name: "Health for All Nepal", domain: "healthforall.org.np" },
  { name: "Education Nepal", domain: "educationnepal.org" },
  { name: "ActionAid Partnership Nepal", domain: "actionaid-partner.org" },
  { name: "Women Rise Foundation", domain: "womenrise.org.np" },
  { name: "WaterAid Himalayan Alliance", domain: "wateraidhimalaya.org" },
  { name: "Karnali Care Community", domain: "karnalicare.org" },
  { name: "Himal Education Trust", domain: "himaledu.org.np" },
  { name: "Rural Support Nepal", domain: "ruralsupport.org.np" },
  { name: "Women Health Nepal", domain: "womenhealth.org.np" },
  { name: "Terai Learning Hub", domain: "terailearning.org" },
  { name: "Far West Water Trust", domain: "fwwater.org.np" },
  { name: "Lumbini Youth Network", domain: "lumbiniyouth.org" },
];

const rolePattern: UserRole[] = [
  "Project Manager",
  "Finance Officer",
  "Field Staff",
  "Field Staff",
  "Field Staff",
  "Donor",
  "Field Staff",
  "Finance Officer",
  "Field Staff",
  "Donor",
];

function buildUsers(): PlatformUser[] {
  return Array.from({ length: 248 }, (_, i) => {
    const org = orgs[i % orgs.length];
    const first = firstNames[i % firstNames.length];
    const last = lastNames[(i * 7) % lastNames.length];

    const inactive = i % 21 === 5;
    const invited = !inactive && i % 9 === 3;
    const status: UserStatus = inactive ? "Inactive" : invited ? "Invited" : "Active";

    const joinedDaysAgo = inactive
      ? 100 + ((i * 11) % 230)
      : invited
      ? ((i * 11) % 20) + 1
      : ((i * 11) % 330) + 5;

    const loginDaysAgo =
      status === "Invited"
        ? null
        : status === "Inactive"
        ? Math.min(40 + ((i * 5) % 60), joinedDaysAgo - 1)
        : Math.min((i * 3) % 30, joinedDaysAgo - 1);

    return {
      id: `u${i + 1}`,
      name: `${first} ${last}`,
      email: `${first}.${last}@${org.domain}`.toLowerCase(),
      role: rolePattern[i % rolePattern.length],
      organization: org.name,
      status,
      joined: REFERENCE_DATE - joinedDaysAgo * DAY,
      lastLogin: loginDaysAgo === null ? null : REFERENCE_DATE - loginDaysAgo * DAY,
    };
  });
}

const deactivationPresets = [
  "Staff member has left the organization.",
  "Account is shared between several people.",
  "Suspicious login activity reported.",
  "Requested by the organization's Project Manager.",
];

const fmtDate = (ts: number) =>
  new Date(ts).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function lastLoginText(ts: number | null) {
  if (ts === null) return "Never";
  const days = Math.round((REFERENCE_DATE - ts) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return fmtDate(ts);
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

// ---------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------
function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-slate-900 text-sm font-bold text-white shadow-xs">
      {name.charAt(0)}
    </span>
  );
}

function StatusPill({ status }: { status: UserStatus }) {
  const style: Record<UserStatus, string> = {
    Active: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
    Invited: "border-amber-200/80 bg-amber-50 text-amber-700",
    Inactive: "border-slate-200 bg-slate-100 text-slate-600",
  };
  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style[status]}`}
    >
      {status}
    </span>
  );
}

function RolePill({ role }: { role: UserRole }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-bold ${roleStyle[role]}`}
    >
      {role}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  note,
  icon,
  tone,
}: {
  label: string;
  value: number;
  note: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
          {value}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">{note}</p>
      </div>
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}
      >
        {icon}
      </span>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-slate-500">
        {label}:
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function Modal({
  title,
  subtitle,
  icon,
  iconTone,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconTone: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="my-8 w-full max-w-lg rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconTone}`}
            >
              {icon}
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function RowActions({
  user,
  onDeactivate,
  onReactivate,
  onResend,
  onCancelInvite,
}: {
  user: PlatformUser;
  onDeactivate: (u: PlatformUser) => void;
  onReactivate: (u: PlatformUser) => void;
  onResend: (u: PlatformUser) => void;
  onCancelInvite: (u: PlatformUser) => void;
}) {
  const outline =
    "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border bg-white px-3 py-1.5 text-xs font-semibold transition";

  if (user.status === "Active") {
    return (
      <button
        type="button"
        onClick={() => onDeactivate(user)}
        className={`${outline} border-rose-200 text-rose-600 hover:bg-rose-50`}
      >
        <UserX className="h-3.5 w-3.5" />
        Deactivate
      </button>
    );
  }

  if (user.status === "Inactive") {
    return (
      <button
        type="button"
        onClick={() => onReactivate(user)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
      >
        <UserCheck className="h-3.5 w-3.5" />
        Reactivate
      </button>
    );
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => onResend(user)}
        className={`${outline} border-blue-200 text-blue-700 hover:bg-blue-50`}
      >
        <Send className="h-3.5 w-3.5" />
        Resend invite
      </button>
      <button
        type="button"
        onClick={() => onCancelInvite(user)}
        className={`${outline} border-slate-200 text-slate-600 hover:bg-slate-50`}
      >
        Cancel
      </button>
    </div>
  );
}

// ---------------------------------------------------------------
// Page
// ---------------------------------------------------------------
export default function UserManagementPage() {
  const orgListId = useId();
  const searchId = useId();
  const orgInputId = useId();

  const [users, setUsers] = useState<PlatformUser[]>(buildUsers);
  const [page, setPage] = useState(1);

  // Search and filters
  const [searchQuery, setSearchQuery] = useState("");
  const [orgQuery, setOrgQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"All" | UserRole>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | UserStatus>("All");
  const [joinedRange, setJoinedRange] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  // Modals
  const [deactivateUser, setDeactivateUser] = useState<PlatformUser | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [reactivateUser, setReactivateUser] = useState<PlatformUser | null>(null);
  const [cancelInviteUser, setCancelInviteUser] = useState<PlatformUser | null>(null);
  const [notifyUser, setNotifyUser] = useState(true);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState("");

  const [toast, setToast] = useState<{
    type: "success" | "warn";
    title: string;
    message: string;
    email: string;
  } | null>(null);

  // Summary numbers
  const total = users.length;
  const active = users.filter((u) => u.status === "Active").length;
  const invited = users.filter((u) => u.status === "Invited").length;
  const inactive = users.filter((u) => u.status === "Inactive").length;

  const roleCounts = roles.map((r) => ({
    role: r,
    count: users.filter((u) => u.role === r).length,
  }));
  const maxRole = Math.max(1, ...roleCounts.map((r) => r.count));

  // Filter, sort, paginate
  const q = searchQuery.trim().toLowerCase();
  const orgQ = orgQuery.trim().toLowerCase();
  const joinedCutoff =
    joinedRange === "all" ? 0 : REFERENCE_DATE - Number(joinedRange) * DAY;

  const filtered = users
    .filter(
      (u) =>
        (!q ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.organization.toLowerCase().includes(q)) &&
        (!orgQ || u.organization.toLowerCase().includes(orgQ)) &&
        (roleFilter === "All" || u.role === roleFilter) &&
        (statusFilter === "All" || u.status === statusFilter) &&
        u.joined >= joinedCutoff
    )
    .sort((a, b) => {
      if (sortBy === "oldest") return a.joined - b.joined;
      if (sortBy === "active") return (b.lastLogin ?? 0) - (a.lastLogin ?? 0);
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return b.joined - a.joined;
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageUsers = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );
  const firstShown = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastShown = Math.min(currentPage * PAGE_SIZE, filtered.length);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    orgQuery.trim() !== "" ||
    roleFilter !== "All" ||
    statusFilter !== "All" ||
    joinedRange !== "all" ||
    sortBy !== "newest";

  function clearAllFilters() {
    setSearchQuery("");
    setOrgQuery("");
    setRoleFilter("All");
    setStatusFilter("All");
    setJoinedRange("all");
    setSortBy("newest");
    setPage(1);
  }

  // Actions
  function openDeactivate(user: PlatformUser) {
    setDeactivateUser(user);
    setReason("");
    setReasonError("");
    setNotifyUser(true);
  }

  function confirmDeactivate() {
    if (!deactivateUser) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonError("A reason is required. Please explain why this account is being deactivated.");
      return;
    }
    const user = deactivateUser;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === user.id
          ? { ...u, status: "Inactive", deactivationReason: trimmed }
          : u
      )
    );
    setToast({
      type: "warn",
      title: `${user.name}'s account deactivated`,
      message:
        "The user is signed out and can no longer log in. Their organization's data is not affected.",
      email: notifyUser ? user.email : "Email notification bypassed",
    });
    setDeactivateUser(null);
  }

  function openReactivate(user: PlatformUser) {
    setReactivateUser(user);
    setNotifyUser(true);
  }

  function confirmReactivate() {
    if (!reactivateUser) return;
    const user = reactivateUser;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === user.id
          ? { ...u, status: "Active", deactivationReason: undefined }
          : u
      )
    );
    setToast({
      type: "success",
      title: `${user.name}'s account reactivated`,
      message: "The user can log in again with their existing credentials.",
      email: notifyUser ? user.email : "Email notification bypassed",
    });
    setReactivateUser(null);
  }

  function resendInvite(user: PlatformUser) {
    setToast({
      type: "success",
      title: "Invitation resent",
      message: `A new invitation link was sent to ${user.name}.`,
      email: user.email,
    });
  }

  function confirmCancelInvite() {
    if (!cancelInviteUser) return;
    const user = cancelInviteUser;
    setUsers((prev) => prev.filter((u) => u.id !== user.id));
    setToast({
      type: "warn",
      title: "Invitation cancelled",
      message: `${user.name}'s invitation link no longer works.`,
      email: user.email,
    });
    setCancelInviteUser(null);
  }

  function openInvite() {
    setInviteOpen(true);
    setInviteName("");
    setInviteEmail("");
    setInviteError("");
  }

  function confirmInvite() {
    const name = inviteName.trim();
    const email = inviteEmail.trim();
    if (!name) {
      setInviteError("Please enter the full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setInviteError("Please enter a valid email address.");
      return;
    }
    setToast({
      type: "success",
      title: "Platform admin invited",
      message: `${name} will receive a link to set up their admin account.`,
      email,
    });
    setInviteOpen(false);
  }

  const field =
    "rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100";

  return (
    <>
      <AdminTopBar
        title="User Management"
        subtitle="Manage all platform users and their access"
        showSearch={false}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Feedback toast */}
        {toast && (
          <div
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-sm animate-in fade-in slide-in-from-top-2 ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${
                  toast.type === "success" ? "bg-emerald-600" : "bg-rose-600"
                }`}
              >
                {toast.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
              </span>
              <div>
                <h4 className="text-sm font-bold">{toast.title}</h4>
                <p className="mt-0.5 text-xs opacity-90">{toast.message}</p>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium opacity-80">
                  <Send className="h-3 w-3" />
                  Notification sent to:{" "}
                  <span className="font-semibold underline">{toast.email}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="cursor-pointer rounded-lg p-1 hover:bg-black/5"
              aria-label="Dismiss toast"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Page header with action */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              Platform Users
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Accounts of NGO and INGO teams. Admins see account details only, never project data.
            </p>
          </div>
          <button
            type="button"
            onClick={openInvite}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
          >
            <UserPlus className="h-4 w-4" />
            Invite Platform Admin
          </button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Total users"
            value={total}
            note="Across all organizations"
            icon={<Users className="h-5 w-5" />}
            tone="bg-indigo-100 text-indigo-700"
          />
          <SummaryCard
            label="Active"
            value={active}
            note="Can log in"
            icon={<UserCheck className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            label="Invited"
            value={invited}
            note="Invite sent, not signed in yet"
            icon={<Clock className="h-5 w-5" />}
            tone="bg-amber-100 text-amber-700"
          />
          <SummaryCard
            label="Inactive"
            value={inactive}
            note="Blocked from logging in"
            icon={<UserX className="h-5 w-5" />}
            tone="bg-rose-100 text-rose-700"
          />
        </div>

        {/* Users by role */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Users by role</h3>
              <p className="text-xs text-slate-400">
                {total} users in total. Click a bar to filter the list below.
              </p>
            </div>
            {roleFilter !== "All" && (
              <button
                type="button"
                onClick={() => {
                  setRoleFilter("All");
                  setPage(1);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                Show all roles
              </button>
            )}
          </div>

          <ul className="flex flex-col gap-3">
            {roleCounts.map((r) => (
              <li key={r.role}>
                <button
                  type="button"
                  onClick={() => {
                    setRoleFilter(roleFilter === r.role ? "All" : r.role);
                    setPage(1);
                  }}
                  className={`block w-full cursor-pointer rounded-lg p-2 text-left transition hover:bg-slate-50 ${
                    roleFilter === r.role ? "bg-slate-50 ring-1 ring-slate-200" : ""
                  }`}
                >
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{r.role}</span>
                    <span className="font-bold text-slate-900">
                      {r.count}{" "}
                      <span className="font-medium text-slate-400">
                        ({pct(r.count, total)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-2.5 rounded-full bg-gradient-to-r ${roleBar[r.role]}`}
                      style={{ width: `${(r.count / maxRole) * 100}%` }}
                    />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Search and filters */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">Search & Filters</h3>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full max-w-xs">
              <label htmlFor={searchId} className="sr-only">
                Search users
              </label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id={searchId}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search users..."
                className={`${field} w-full pl-9`}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor={orgInputId} className="text-xs font-medium text-slate-500">
                Organization:
              </label>
              <input
                id={orgInputId}
                list={orgListId}
                value={orgQuery}
                onChange={(e) => {
                  setOrgQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="All organizations"
                className={`${field} w-48`}
              />
              <datalist id={orgListId}>
                {orgs.map((o) => (
                  <option key={o.name} value={o.name} />
                ))}
              </datalist>
            </div>

            <FilterSelect
              label="Role"
              value={roleFilter}
              onChange={(v) => {
                setRoleFilter(v as "All" | UserRole);
                setPage(1);
              }}
              options={[
                { value: "All", label: "All Roles" },
                ...roles.map((r) => ({ value: r, label: r })),
              ]}
            />

            <FilterSelect
              label="Status"
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v as "All" | UserStatus);
                setPage(1);
              }}
              options={[
                { value: "All", label: "All Statuses" },
                { value: "Active", label: "Active" },
                { value: "Invited", label: "Invited" },
                { value: "Inactive", label: "Inactive" },
              ]}
            />

            <FilterSelect
              label="Joined"
              value={joinedRange}
              onChange={(v) => {
                setJoinedRange(v);
                setPage(1);
              }}
              options={[
                { value: "all", label: "Any time" },
                { value: "30", label: "Last 30 days" },
                { value: "90", label: "Last 90 days" },
                { value: "365", label: "Last 12 months" },
              ]}
            />

            <FilterSelect
              label="Sort"
              value={sortBy}
              onChange={(v) => {
                setSortBy(v);
                setPage(1);
              }}
              options={[
                { value: "newest", label: "Newest joined" },
                { value: "oldest", label: "Oldest joined" },
                { value: "active", label: "Recently active" },
                { value: "name", label: "Name (A to Z)" },
              ]}
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Filters
              </button>
            )}
          </div>
        </section>

        {/* Users table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3.5">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">All Users</h3>
              <span className="rounded-full border border-indigo-200/70 bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                {filtered.length}
              </span>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <AlertCircle className="h-6 w-6" />
              </div>
              <p className="text-base font-bold text-slate-900">No matching users</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
                No users match your current search and filter settings. Try adjusting or resetting them.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-6 pr-4">User / Email</th>
                    <th className="py-3.5 pr-4">Organization</th>
                    <th className="py-3.5 pr-4">Role</th>
                    <th className="py-3.5 pr-4">Status</th>
                    <th className="py-3.5 pr-4">Last login</th>
                    <th className="py-3.5 pr-4">Joined</th>
                    <th className="py-3.5 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageUsers.map((u) => (
                    <tr key={u.id} className="transition-colors hover:bg-slate-50/60">
                      <td className="py-3.5 pl-6 pr-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.name} />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">{u.name}</p>
                            <p className="text-xs text-slate-400">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          {u.organization}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <RolePill role={u.role} />
                      </td>
                      <td className="py-3.5 pr-4" title={u.deactivationReason}>
                        <StatusPill status={u.status} />
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4 text-xs text-slate-500">
                        {lastLoginText(u.lastLogin)}
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4 text-xs text-slate-500">
                        {fmtDate(u.joined)}
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-6 text-right">
                        <div className="flex justify-end">
                          <RowActions
                            user={u}
                            onDeactivate={openDeactivate}
                            onReactivate={openReactivate}
                            onResend={resendInvite}
                            onCancelInvite={setCancelInviteUser}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 text-xs text-slate-600">
              <span>
                Showing <strong className="text-slate-900">{firstShown}</strong> to{" "}
                <strong className="text-slate-900">{lastShown}</strong> of{" "}
                <strong className="text-slate-900">{filtered.length}</strong> users
              </span>
              <div className="flex items-center gap-2">
                <span className="text-slate-500">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        <p className="text-xs text-slate-400">
          Team accounts (Finance Officer, Field Staff, Donor) are created by each organization's Project Manager. Platform admin accounts are managed separately and do not appear in this list. Passwords are never shown. Numbers here are sample data.
        </p>

        {/* MODAL: Deactivate (reason is mandatory) */}
        {deactivateUser && (
          <Modal
            title="Deactivate User Account"
            subtitle={`Provide a mandatory reason for ${deactivateUser.name}`}
            icon={<ShieldAlert className="h-5 w-5" />}
            iconTone="bg-rose-100 text-rose-700"
            onClose={() => setDeactivateUser(null)}
          >
            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{deactivateUser.name}</p>
                  <p className="text-[11px] text-slate-400">
                    {deactivateUser.role} · {deactivateUser.organization}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-slate-600">
                  {deactivateUser.email}
                </span>
              </div>

              <div className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-[11px] text-amber-900">
                The user will be signed out and will not be able to log in. Their organization's projects and records stay as they are.
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="deactivate-reason" className="text-xs font-bold text-slate-800">
                    Reason <span className="font-bold text-rose-600">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400">Mandatory</span>
                </div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {deactivationPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setReason(preset);
                        setReasonError("");
                      }}
                      className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-left text-[11px] text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  id="deactivate-reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (e.target.value.trim()) setReasonError("");
                  }}
                  placeholder="Describe why this account is being deactivated..."
                  className={`w-full rounded-xl border p-3 text-xs text-slate-800 placeholder-slate-400 outline-none transition focus:bg-white focus:ring-2 ${
                    reasonError
                      ? "border-rose-400 bg-rose-50/30 focus:ring-rose-100"
                      : "border-slate-300 bg-slate-50/50 focus:border-rose-600 focus:ring-rose-100"
                  }`}
                />
                {reasonError && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-rose-600">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {reasonError}
                  </p>
                )}
              </div>

              <label className="flex cursor-pointer select-none items-start gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={notifyUser}
                  onChange={(e) => setNotifyUser(e.target.checked)}
                  className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span>
                  Email <strong>{deactivateUser.email}</strong> to tell them their account was deactivated.
                </span>
              </label>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setDeactivateUser(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeactivate}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700"
              >
                <UserX className="h-4 w-4" />
                Confirm Deactivation
              </button>
            </div>
          </Modal>
        )}

        {/* MODAL: Reactivate */}
        {reactivateUser && (
          <Modal
            title="Reactivate User Account"
            subtitle={`Restore login access for ${reactivateUser.name}`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            iconTone="bg-emerald-100 text-emerald-700"
            onClose={() => setReactivateUser(null)}
          >
            <div className="mt-4 space-y-3.5">
              <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase text-slate-400">User</span>
                  <span className="text-sm font-bold text-slate-900">{reactivateUser.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase text-slate-400">Role</span>
                  <span className="font-semibold text-slate-800">{reactivateUser.role}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase text-slate-400">Organization</span>
                  <span className="font-semibold text-slate-800">{reactivateUser.organization}</span>
                </div>
                {reactivateUser.deactivationReason && (
                  <div className="border-t border-slate-200/50 pt-2">
                    <span className="block text-[10px] font-semibold uppercase text-slate-400">
                      Deactivated because
                    </span>
                    <span className="font-medium text-rose-700">
                      {reactivateUser.deactivationReason}
                    </span>
                  </div>
                )}
              </div>

              <label className="flex cursor-pointer select-none items-start gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={notifyUser}
                  onChange={(e) => setNotifyUser(e.target.checked)}
                  className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>
                  Email <strong>{reactivateUser.email}</strong> to tell them they can log in again.
                </span>
              </label>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setReactivateUser(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmReactivate}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
              >
                <Check className="h-4 w-4" />
                Confirm & Reactivate
              </button>
            </div>
          </Modal>
        )}

        {/* MODAL: Cancel invitation */}
        {cancelInviteUser && (
          <Modal
            title="Cancel Invitation"
            subtitle={`Remove the pending invite for ${cancelInviteUser.name}`}
            icon={<AlertTriangle className="h-5 w-5" />}
            iconTone="bg-amber-100 text-amber-700"
            onClose={() => setCancelInviteUser(null)}
          >
            <div className="mt-4 space-y-3 text-xs text-slate-700">
              <div className="space-y-1 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <p className="text-sm font-bold text-slate-900">{cancelInviteUser.name}</p>
                <p className="text-slate-500">{cancelInviteUser.email}</p>
                <p className="text-slate-500">
                  {cancelInviteUser.role} · {cancelInviteUser.organization}
                </p>
              </div>
              <p>
                The invitation link will stop working and this user will be removed from the list. The organization's Project Manager can invite them again later.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setCancelInviteUser(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Keep invitation
              </button>
              <button
                type="button"
                onClick={confirmCancelInvite}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-700"
              >
                <X className="h-4 w-4" />
                Cancel Invitation
              </button>
            </div>
          </Modal>
        )}

        {/* MODAL: Invite platform admin */}
        {inviteOpen && (
          <Modal
            title="Invite Platform Admin"
            subtitle="Platform admins manage organizations on Sakshya"
            icon={<UserPlus className="h-5 w-5" />}
            iconTone="bg-slate-900 text-white"
            onClose={() => setInviteOpen(false)}
          >
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-blue-200/60 bg-blue-50/70 p-3 text-[11px] text-blue-900">
                NGO team members are not added here. Each organization's Project Manager creates their own team accounts.
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="invite-name" className="text-xs font-bold text-slate-800">
                  Full name <span className="text-rose-600">*</span>
                </label>
                <input
                  id="invite-name"
                  value={inviteName}
                  onChange={(e) => {
                    setInviteName(e.target.value);
                    setInviteError("");
                  }}
                  placeholder="For example, Aarati Sharma"
                  className={`${field} w-full`}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="invite-email" className="text-xs font-bold text-slate-800">
                  Email address <span className="text-rose-600">*</span>
                </label>
                <input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => {
                    setInviteEmail(e.target.value);
                    setInviteError("");
                  }}
                  placeholder="name@sakshya.org"
                  className={`${field} w-full`}
                />
              </div>

              {inviteError && (
                <p className="flex items-center gap-1 text-xs font-semibold text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {inviteError}
                </p>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmInvite}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
              >
                <Send className="h-4 w-4" />
                Send Invitation
              </button>
            </div>
          </Modal>
        )}
      </main>
    </>
  );
}