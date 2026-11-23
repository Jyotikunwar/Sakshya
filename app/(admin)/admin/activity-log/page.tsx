"use client";

import { useId, useState } from "react";
import {
  Activity,
  Search,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  X,
  ShieldAlert,
  LogIn,
  Building2,
  Calendar,
  Clock,
  Eye,
  Laptop,
  Check,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";

export type ActivityType =
  | "Organization"
  | "Auth / Login"
  | "User Management"
  | "Security"
  | "Project"
  | "Compliance";

export type ActivityStatus = "Success" | "Failed" | "Warning";

export type LogItem = {
  id: string;
  title: string;
  description: string;
  type: ActivityType;
  actor: string;
  actorRole: string;
  organization: string;
  organizationReg?: string;
  ipAddress: string;
  location: string;
  device: string;
  status: ActivityStatus;
  date: string;
  time: string;
  timestamp: number; // For date range filtering
  metadata?: Record<string, string | number | boolean>;
};

const initialLogs: LogItem[] = [
  {
    id: "act-101",
    title: "Organization Approved",
    description: "Granted platform access and activated Project Manager portal account.",
    type: "Organization",
    actor: "Admin",
    actorRole: "Super Admin",
    organization: "Health for All Nepal",
    organizationReg: "NGO-1024",
    ipAddress: "202.70.76.12",
    location: "Kathmandu, Nepal",
    device: "Chrome / macOS",
    status: "Success",
    date: "18 Nov 2026",
    time: "11:20 AM",
    timestamp: 1763443200000,
    metadata: {
      action: "APPROVE_ORGANIZATION",
      targetEntity: "Health for All Nepal",
      regNo: "NGO-1024",
      authorizedBy: "admin@sakshya.org.np",
      notificationDispatched: true,
    },
  },
  {
    id: "act-102",
    title: "New User Registered",
    description: "New field officer account created under Rural Support NGO.",
    type: "User Management",
    actor: "System",
    actorRole: "Automated Provisioning",
    organization: "Rural Support",
    organizationReg: "NGO-0912",
    ipAddress: "103.111.22.4",
    location: "Lalitpur, Nepal",
    device: "Firefox / Windows",
    status: "Success",
    date: "18 Nov 2026",
    time: "10:45 AM",
    timestamp: 1763441100000,
    metadata: {
      action: "CREATE_USER",
      email: "field.officer@ruralsupport.org.np",
      role: "Field Officer",
      assignedProjects: 2,
    },
  },
  {
    id: "act-103",
    title: "Failed Login Attempt",
    description: "Multiple incorrect passwords entered from an untrusted IP address.",
    type: "Security",
    actor: "Unknown User",
    actorRole: "Guest / Unauthenticated",
    organization: "Sakshya Platform",
    ipAddress: "185.220.101.5",
    location: "Tor Exit Node / Frankfurt",
    device: "Python-Requests / Linux",
    status: "Failed",
    date: "18 Nov 2026",
    time: "09:12 AM",
    timestamp: 1763435520000,
    metadata: {
      action: "AUTH_FAILURE",
      attemptedEmail: "root@sakshya.org.np",
      consecutiveFailures: 5,
      rateLimitTriggered: true,
    },
  },
  {
    id: "act-104",
    title: "Registration Documents Submitted",
    description: "Uploaded DAO registration certificate and SWC affiliation for review.",
    type: "Compliance",
    actor: "Sunita Yadav",
    actorRole: "Representative",
    organization: "Education Nepal",
    organizationReg: "NGO-1031",
    ipAddress: "27.34.45.18",
    location: "Janakpur, Madhesh",
    device: "Chrome / Android",
    status: "Success",
    date: "17 Nov 2026",
    time: "04:30 PM",
    timestamp: 1763375400000,
    metadata: {
      action: "SUBMIT_DOCS",
      documentsUploaded: 3,
      totalSize: "4.4 MB",
    },
  },
  {
    id: "act-105",
    title: "Organization Suspended",
    description: "Temporarily blocked due to expired DAO bylaws and pending audit.",
    type: "Organization",
    actor: "Admin",
    actorRole: "Super Admin",
    organization: "Rural Health Nepal",
    organizationReg: "NGO-0971",
    ipAddress: "202.70.76.12",
    location: "Kathmandu, Nepal",
    device: "Chrome / macOS",
    status: "Warning",
    date: "16 Nov 2026",
    time: "02:15 PM",
    timestamp: 1763280900000,
    metadata: {
      action: "SUSPEND_ORGANIZATION",
      reason: "Expired bylaws and non-submission of annual audit report",
      accessRevoked: true,
    },
  },
  {
    id: "act-106",
    title: "Password Reset Requested",
    description: "OTP reset email dispatched upon user request.",
    type: "Auth / Login",
    actor: "Hari Krishna",
    actorRole: "Project Manager",
    organization: "Himal Education Trust",
    organizationReg: "NGO-0934",
    ipAddress: "110.44.112.9",
    location: "Pokhara, Gandaki",
    device: "Safari / iPhone",
    status: "Success",
    date: "16 Nov 2026",
    time: "01:05 PM",
    timestamp: 1763276700000,
    metadata: {
      action: "PASSWORD_RESET_REQUEST",
      email: "hari@himaltrust.org.np",
      otpGenerated: true,
    },
  },
  {
    id: "act-107",
    title: "Multiple Failed PIN Verifications",
    description: "Transaction approval PIN failed 3 consecutive times.",
    type: "Security",
    actor: "Finance Staff",
    actorRole: "Accountant",
    organization: "Clean Water Trust",
    organizationReg: "NGO-1047",
    ipAddress: "194.26.29.112",
    location: "Butwal, Lumbini",
    device: "Edge / Windows",
    status: "Failed",
    date: "15 Nov 2026",
    time: "11:50 PM",
    timestamp: 1763229000000,
    metadata: {
      action: "PIN_VERIFY_FAILURE",
      lockoutDurationMinutes: 15,
      alertIssued: true,
    },
  },
  {
    id: "act-108",
    title: "Project Budget Modified",
    description: "Reallocated NPR 50,000 from Equipment to Training line item.",
    type: "Project",
    actor: "Sita Thapa",
    actorRole: "Project Manager",
    organization: "Rural Support",
    organizationReg: "NGO-0912",
    ipAddress: "103.111.22.4",
    location: "Lalitpur, Nepal",
    device: "Chrome / Windows",
    status: "Success",
    date: "15 Nov 2026",
    time: "03:20 PM",
    timestamp: 1763198400000,
    metadata: {
      action: "BUDGET_REALLOCATION",
      projectId: "p-01",
      amountNPR: 50000,
      approvedByBoard: true,
    },
  },
  {
    id: "act-109",
    title: "Admin Login Successful",
    description: "Session authenticated via Two-Factor Authentication (2FA).",
    type: "Auth / Login",
    actor: "Platform Admin",
    actorRole: "Super Admin",
    organization: "Sakshya Platform",
    ipAddress: "202.70.76.12",
    location: "Kathmandu, Nepal",
    device: "Chrome / macOS",
    status: "Success",
    date: "18 Nov 2026",
    time: "08:30 AM",
    timestamp: 1763433000000,
    metadata: {
      action: "ADMIN_LOGIN",
      twoFactorMethod: "TOTP_AUTHENTICATOR",
      sessionTtlHours: 12,
    },
  },
  {
    id: "act-110",
    title: "Security Policy Updated",
    description: "Mandatory 2FA enabled for all Project Manager accounts.",
    type: "Security",
    actor: "Super Admin",
    actorRole: "Platform Owner",
    organization: "Sakshya Platform",
    ipAddress: "202.70.76.12",
    location: "Kathmandu, Nepal",
    device: "Chrome / macOS",
    status: "Success",
    date: "14 Nov 2026",
    time: "05:00 PM",
    timestamp: 1763118000000,
    metadata: {
      action: "POLICY_UPDATE",
      policyKey: "ENFORCE_2FA_MANAGERS",
      previousValue: false,
      newValue: true,
    },
  },
];

const activityTypes: ("All" | ActivityType)[] = [
  "All",
  "Organization",
  "Auth / Login",
  "User Management",
  "Security",
  "Project",
  "Compliance",
];

const statusStyles: Record<ActivityStatus, string> = {
  Success: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
  Failed: "bg-rose-50 text-rose-700 border-rose-200/60",
  Warning: "bg-amber-50 text-amber-700 border-amber-200/60",
};

export default function ActivityLogPage() {
  const typeFilterId = useId();
  const statusFilterId = useId();
  const dateRangeFilterId = useId();

  const [logs] = useState<LogItem[]>(initialLogs);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<"All" | ActivityType>("All");
  const [selectedStatus, setSelectedStatus] = useState<"All" | ActivityStatus>("All");
  const [selectedDateRange, setSelectedDateRange] = useState<"All" | "today" | "7days" | "30days">("All");

  const [selectedLog, setSelectedLog] = useState<LogItem | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Filter calculation
  const q = searchQuery.trim().toLowerCase();
  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      !q ||
      log.title.toLowerCase().includes(q) ||
      log.description.toLowerCase().includes(q) ||
      log.actor.toLowerCase().includes(q) ||
      log.organization.toLowerCase().includes(q) ||
      log.ipAddress.toLowerCase().includes(q) ||
      log.location.toLowerCase().includes(q);

    const matchesType = selectedType === "All" || log.type === selectedType;
    const matchesStatus = selectedStatus === "All" || log.status === selectedStatus;

    let matchesDate = true;
    if (selectedDateRange === "today") {
      matchesDate = log.date === "18 Nov 2026";
    } else if (selectedDateRange === "7days") {
      matchesDate = log.timestamp >= 1762800000000;
    }

    return matchesSearch && matchesType && matchesStatus && matchesDate;
  });

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedType !== "All" ||
    selectedStatus !== "All" ||
    selectedDateRange !== "All";

  function clearAllFilters() {
    setSearchQuery("");
    setSelectedType("All");
    setSelectedStatus("All");
    setSelectedDateRange("All");
  }

  // Export to CSV Function
  function handleExportCSV() {
    const headers = [
      "Activity ID",
      "Title",
      "Type",
      "User / Actor",
      "Actor Role",
      "Organization",
      "Date",
      "Time",
      "Status",
      "IP Address",
      "Location",
      "Description",
    ];

    const rows = filteredLogs.map((l) => [
      `"${l.id}"`,
      `"${l.title.replace(/"/g, '""')}"`,
      `"${l.type}"`,
      `"${l.actor.replace(/"/g, '""')}"`,
      `"${l.actorRole}"`,
      `"${l.organization.replace(/"/g, '""')}"`,
      `"${l.date}"`,
      `"${l.time}"`,
      `"${l.status}"`,
      `"${l.ipAddress}"`,
      `"${l.location.replace(/"/g, '""')}"`,
      `"${l.description.replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Sakshya_Activity_Log_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handleCopyPayload(metadata: object) {
    navigator.clipboard.writeText(JSON.stringify(metadata, null, 2));
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  }

  return (
    <>
      <AdminTopBar
        title="Activity Log"
        subtitle="Track all important activities across Sakshya"
        showSearch={true}
        searchPlaceholder="Search activities, users, IP, or organizations..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Metrics Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Activities */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Activities
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                1,248
              </span>
              <span className="text-xs text-slate-400">Recorded across Sakshya</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Activity className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Today's Activities */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Today&apos;s Activities
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                86
              </span>
              <span className="text-xs text-slate-400">+12% vs yesterday</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <Calendar className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Login Activities */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Login Activities
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                54
              </span>
              <span className="text-xs text-slate-400">Admin & Manager sessions</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
              <LogIn className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Security Alerts */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50/40 ring-1 ring-rose-200/70 p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-rose-600 uppercase tracking-wide">
                Security Alerts
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-rose-900 tracking-tight">
                3
              </span>
              <span className="text-xs text-rose-500">Requires attention</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 border border-rose-200">
              <ShieldAlert className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Filter Controls & Export Actions Bar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Search Input */}
            <div className="relative w-full max-w-md">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-3.5 w-3.5" />
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search activities, users, IP, or organizations..."
                className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* Export CSV Button */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV ({filteredLogs.length})
              </button>
            </div>
          </div>

          {/* Secondary Filters: Activity Type, Status, Date Range */}
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 text-xs">
            {/* 1. Activity Type */}
            <div className="flex items-center gap-1.5">
              <label htmlFor={typeFilterId} className="font-semibold text-slate-500">Activity Type:</label>
              <select
                id={typeFilterId}
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as "All" | ActivityType)}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white cursor-pointer"
              >
                {activityTypes.map((t) => (
                  <option key={t} value={t}>
                    {t === "All" ? "All Activity Types" : t}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Status */}
            <div className="flex items-center gap-1.5">
              <label htmlFor={statusFilterId} className="font-semibold text-slate-500">Status:</label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as "All" | ActivityStatus)}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Success">Success Only</option>
                <option value="Failed">Failed Only</option>
                <option value="Warning">Warning Only</option>
              </select>
            </div>

            {/* 3. Date Range */}
            <div className="flex items-center gap-1.5">
              <label htmlFor={dateRangeFilterId} className="font-semibold text-slate-500">Date Range:</label>
              <select
                id={dateRangeFilterId}
                value={selectedDateRange}
                onChange={(e) => setSelectedDateRange(e.target.value as "All" | "today" | "7days" | "30days")}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white cursor-pointer"
              >
                <option value="All">All Time</option>
                <option value="today">Today (18 Nov)</option>
                <option value="7days">Last 7 Days</option>
              </select>
            </div>

            {/* Clear filters */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Recent Activities Section Table */}
        <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Recent Activities</h3>
              <p className="text-xs text-slate-400">
                Detailed chronological log of user interactions, authentication, and platform events.
              </p>
            </div>
            <span className="text-xs text-slate-500 font-medium">
              Showing <strong className="text-slate-900">{filteredLogs.length}</strong> activities
            </span>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              <Activity className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              <p className="font-bold text-slate-800">No activities match your filters</p>
              <p className="text-xs text-slate-400 mt-1">Try resetting the search keyword or filter options.</p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-3.5 inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-6 pr-4">Activity</th>
                    <th className="py-3.5 pr-4">User / Actor</th>
                    <th className="py-3.5 pr-4">Organization</th>
                    <th className="py-3.5 pr-4">Date & Time</th>
                    <th className="py-3.5 pr-4">Status</th>
                    <th className="py-3.5 pr-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="transition-colors hover:bg-slate-50/70">
                      {/* 1. Activity Title & Category */}
                      <td className="py-3.5 pl-6 pr-4">
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              log.status === "Success"
                                ? "bg-emerald-50 text-emerald-600"
                                : log.status === "Failed"
                                ? "bg-rose-50 text-rose-600"
                                : "bg-amber-50 text-amber-600"
                            }`}
                          >
                            {log.type === "Auth / Login" ? (
                              <LogIn className="h-4 w-4" />
                            ) : log.type === "Security" ? (
                              <ShieldAlert className="h-4 w-4" />
                            ) : log.type === "Organization" ? (
                              <Building2 className="h-4 w-4" />
                            ) : (
                              <Activity className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-slate-900 text-xs sm:text-sm">
                                {log.title}
                              </p>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                {log.type}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                              {log.description}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* 2. User / Actor */}
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700 text-xs font-bold">
                            {log.actor.charAt(0)}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900 text-xs leading-tight">
                              {log.actor}
                            </p>
                            <p className="text-[11px] text-slate-400">{log.actorRole}</p>
                          </div>
                        </div>
                      </td>

                      {/* 3. Organization */}
                      <td className="py-3.5 pr-4 text-xs font-medium text-slate-700">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[160px]" title={log.organization}>
                            {log.organization}
                          </span>
                        </div>
                      </td>

                      {/* 4. Date & Time */}
                      <td className="py-3.5 pr-4 text-xs text-slate-500 whitespace-nowrap">
                        <p className="font-medium text-slate-800">{log.date}</p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {log.time}
                        </p>
                      </td>

                      {/* 5. Status Badge */}
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border capitalize ${
                            statusStyles[log.status]
                          }`}
                        >
                          {log.status === "Success" ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : log.status === "Failed" ? (
                            <X className="h-3 w-3" />
                          ) : (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {log.status}
                        </span>
                      </td>

                      {/* 6. Action Button */}
                      <td className="py-3.5 pr-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer shadow-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ============================================================
            ACTIVITY INSPECTOR MODAL
            ============================================================ */}
        {selectedLog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="w-full max-w-xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 my-8">
              {/* Modal Header */}
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      selectedLog.status === "Success"
                        ? "bg-emerald-100 text-emerald-700"
                        : selectedLog.status === "Failed"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    <Activity className="h-6 w-6" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{selectedLog.title}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                          statusStyles[selectedLog.status]
                        }`}
                      >
                        {selectedLog.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Event ID: <code className="text-slate-700 font-mono">{selectedLog.id}</code> · {selectedLog.date} at {selectedLog.time}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="mt-5 space-y-4 text-xs">
                {/* Description */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <span className="text-slate-400 block text-[10px] font-semibold uppercase tracking-wider mb-1">
                    Event Summary
                  </span>
                  <p className="text-slate-800 text-xs leading-relaxed font-medium">
                    {selectedLog.description}
                  </p>
                </div>

                {/* Audit Attributes Grid */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-slate-400 block text-[10px] font-semibold uppercase">Actor / Initiator</span>
                    <span className="font-bold text-slate-900 text-xs block mt-0.5">{selectedLog.actor}</span>
                    <span className="text-[11px] text-slate-500">{selectedLog.actorRole}</span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-slate-400 block text-[10px] font-semibold uppercase">Organization</span>
                    <span className="font-bold text-slate-900 text-xs block mt-0.5">{selectedLog.organization}</span>
                    {selectedLog.organizationReg && (
                      <span className="text-[11px] text-slate-500">{selectedLog.organizationReg}</span>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-slate-400 block text-[10px] font-semibold uppercase">Network IP</span>
                    <span className="font-mono text-slate-900 text-xs block mt-0.5">{selectedLog.ipAddress}</span>
                    <span className="text-[11px] text-slate-500">{selectedLog.location}</span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-slate-400 block text-[10px] font-semibold uppercase">Device & Browser</span>
                    <span className="font-medium text-slate-900 text-xs block mt-0.5 flex items-center gap-1">
                      <Laptop className="h-3 w-3 text-slate-400" />
                      {selectedLog.device}
                    </span>
                    <span className="text-[11px] text-slate-500">Category: {selectedLog.type}</span>
                  </div>
                </div>

                {/* Technical Payload / Metadata */}
                {selectedLog.metadata && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-slate-400 text-[10px] font-semibold uppercase tracking-wider">
                        JSON Audit Payload
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyPayload(selectedLog.metadata || {})}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                      >
                        {copiedPayload ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            Copied!
                          </>
                        ) : (
                          "Copy JSON"
                        )}
                      </button>
                    </div>

                    <pre className="rounded-xl border border-slate-200 bg-slate-900 p-3.5 text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-48 leading-relaxed">
                      {JSON.stringify(selectedLog.metadata, null, 2)}
                    </pre>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="mt-6 flex items-center justify-end border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  Close Inspector
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
