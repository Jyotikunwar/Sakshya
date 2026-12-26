"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Bell,
  ChevronDown,
  LogOut,
  Search,
  Settings,
  X,
} from "lucide-react";
import { logoutAction } from "@/lib/auth-actions";
import type { AppUserRole } from "@/lib/auth-routes";
import {
  getMyTopBarState,
  markAllMyNotificationsReadAction,
  markMyNotificationReadAction,
  type TopBarNotice,
  type TopBarUser,
} from "@/app/actions/topbar";

export type QuickSearchItem = {
  label: string;
  sub?: string;
  href: string;
};

const PORTAL_SEARCH_LINKS: Record<AppUserRole, QuickSearchItem[]> = {
  SUPER_ADMIN: [
    { label: "Platform Dashboard", sub: "Overview & metrics", href: "/admin/dashboard" },
    { label: "Organizations", sub: "Approved & suspended NGOs", href: "/admin/organizations" },
    { label: "Pending Requests", sub: "Review org applications", href: "/admin/pending" },
    { label: "User Management", sub: "Platform users & admins", href: "/admin/users" },
    { label: "Activity Log", sub: "Audit trail", href: "/admin/activity-log" },
    { label: "Reports & Analytics", sub: "Platform summary", href: "/admin/reports" },
  ],
  PROJECT_MANAGER: [
    { label: "Dashboard", sub: "Projects, funding & approvals", href: "/manager/dashboard" },
    { label: "Projects", sub: "Manage projects", href: "/manager/projects" },
    { label: "Target vs Actual", sub: "Indicators & verification", href: "/manager/target" },
    { label: "Activities", sub: "Activities & staff assignments", href: "/manager/activities" },
    { label: "Expenses & Budgets", sub: "Budgets, approvals & closures", href: "/manager/expenses" },
    { label: "Funding", sub: "Record & track donor tranches", href: "/manager/funding" },
    { label: "Team Management", sub: "Finance, staff & donor accounts", href: "/manager/team" },
    { label: "Impact & Monitoring", sub: "Verified impact & cost/unit", href: "/manager/impact" },
    { label: "Reports", sub: "Generate & export reports", href: "/manager/reports" },
    { label: "Documents", sub: "Bills & field evidence vault", href: "/manager/documents" },
    { label: "Settings", sub: "Profile, organization & 2FA", href: "/manager/settings" },
  ],
  FINANCE_MANAGER: [
    { label: "Finance Dashboard", sub: "Expense status & overview", href: "/finance/dashboard" },
    { label: "Expenses", sub: "Record & resubmit bills", href: "/finance/expenses" },
    { label: "Budget vs Expense", sub: "Project & activity utilization", href: "/finance/budget-vs-expense" },
    { label: "Shared Costs", sub: "Allocate multi-project costs", href: "/finance/shared-costs" },
    { label: "Funding", sub: "View recorded & confirmed funds", href: "/finance/funding" },
    { label: "Expense Reports", sub: "Financial reports & CSV", href: "/finance/reports" },
    { label: "Settings", sub: "Profile & notifications", href: "/finance/settings" },
  ],
  FINANCE_OFFICER: [
    { label: "Finance Dashboard", sub: "Expense status & overview", href: "/finance/dashboard" },
    { label: "Expenses", sub: "Record & resubmit bills", href: "/finance/expenses" },
    { label: "Budget vs Expense", sub: "Project & activity utilization", href: "/finance/budget-vs-expense" },
    { label: "Shared Costs", sub: "Allocate multi-project costs", href: "/finance/shared-costs" },
    { label: "Funding", sub: "View recorded & confirmed funds", href: "/finance/funding" },
    { label: "Expense Reports", sub: "Financial reports & CSV", href: "/finance/reports" },
    { label: "Settings", sub: "Profile & notifications", href: "/finance/settings" },
  ],
  STAFF: [
    { label: "Staff Dashboard", sub: "Assigned tasks & updates", href: "/staff/dashboard" },
    { label: "My Activities", sub: "Submit progress & evidence", href: "/staff/activities" },
    { label: "My Projects", sub: "Assigned projects", href: "/staff/projects" },
    { label: "Attendance", sub: "Daily check-in & check-out", href: "/staff/attendance" },
    { label: "Documents", sub: "Photos & field files", href: "/staff/documents" },
    { label: "Notifications", sub: "Updates & review feedback", href: "/staff/notifications" },
    { label: "Settings", sub: "Profile & preferences", href: "/staff/settings" },
  ],
  DONOR: [
    { label: "Donor Dashboard", sub: "Funded projects & spending", href: "/donor/dashboard" },
    { label: "Confirmations", sub: "Confirm or dispute funding", href: "/donor/confirmations" },
    { label: "My Projects", sub: "Supported & explore projects", href: "/donor/projects" },
    { label: "Results", sub: "Verified targets & photos", href: "/donor/results" },
    { label: "Activity Reviews", sub: "Review completed activities", href: "/donor/activity" },
    { label: "Reports", sub: "Financial & impact reports", href: "/donor/reports" },
    { label: "Settings", sub: "Profile & preferences", href: "/donor/settings" },
  ],
};

const FALLBACK_USER_META: Record<
  AppUserRole,
  { name: string; roleLabel: string; initials: string; settingsHref: string; notificationsHref: string }
> = {
  SUPER_ADMIN: {
    name: "Platform Admin",
    roleLabel: "Super Admin",
    initials: "PA",
    settingsHref: "/admin/users",
    notificationsHref: "/admin/activity-log",
  },
  PROJECT_MANAGER: {
    name: "Project Manager",
    roleLabel: "Project Manager",
    initials: "PM",
    settingsHref: "/manager/settings",
    notificationsHref: "/manager/approvals",
  },
  FINANCE_MANAGER: {
    name: "Finance Manager",
    roleLabel: "Finance Manager",
    initials: "FM",
    settingsHref: "/finance/settings",
    notificationsHref: "/finance/expenses",
  },
  FINANCE_OFFICER: {
    name: "Finance Officer",
    roleLabel: "Finance Officer",
    initials: "FO",
    settingsHref: "/finance/settings",
    notificationsHref: "/finance/expenses",
  },
  STAFF: {
    name: "Field Staff",
    roleLabel: "Field Staff",
    initials: "FS",
    settingsHref: "/staff/settings",
    notificationsHref: "/staff/notifications",
  },
  DONOR: {
    name: "Donor",
    roleLabel: "Donor",
    initials: "DN",
    settingsHref: "/donor/settings",
    notificationsHref: "/donor/confirmations",
  },
};

export interface TopBarControlsProps {
  role: AppUserRole;
  showSearch?: boolean;
  searchPlaceholder?: string;
  onSearch?: (query: string) => void;
  extraSearchItems?: QuickSearchItem[];
  userName?: string;
  userRole?: string;
  userEmail?: string;
  userInitials?: string;
  userAvatarUrl?: string;
  notices?: TopBarNotice[];
  onMarkAllRead?: () => void;
  onLogout?: () => void;
  rightSlot?: ReactNode;
}

export default function TopBarControls({
  role,
  showSearch = true,
  searchPlaceholder = "Search pages, projects, records...",
  onSearch,
  extraSearchItems,
  userName,
  userRole,
  userEmail,
  userInitials,
  userAvatarUrl,
  notices: propNotices,
  onMarkAllRead,
  onLogout,
  rightSlot,
}: TopBarControlsProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [openSearch, setOpenSearch] = useState(false);
  const [openNotifications, setOpenNotifications] = useState(false);
  const [openUserMenu, setOpenUserMenu] = useState(false);

  const [fetchedUser, setFetchedUser] = useState<TopBarUser | null>(null);
  const [fetchedNotices, setFetchedNotices] = useState<TopBarNotice[] | null>(
    null
  );
  const [fetchedSearchItems, setFetchedSearchItems] = useState<QuickSearchItem[]>([]);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getMyTopBarState()
      .then((res) => {
        if (!active || !res) return;
        setFetchedUser(res.user);
        setFetchedNotices(res.notices);
        setFetchedSearchItems(res.searchItems ?? []);
      })
      .catch(() => {
        // Ignore transient hydration failures; fallback display remains intact.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setOpenSearch(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setOpenNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setOpenUserMenu(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const fallback = FALLBACK_USER_META[role];
  const resolvedName = userName?.trim() || fetchedUser?.name || fallback.name;
  const resolvedRole = userRole?.trim() || fetchedUser?.roleLabel || fallback.roleLabel;
  const resolvedEmail = userEmail?.trim() || fetchedUser?.email || "";
  const derivedInitials = (() => {
    const parts = resolvedName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return fallback.initials;
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  })();
  const resolvedInitials =
    userInitials?.trim() ||
    (userName?.trim() ? derivedInitials : fetchedUser?.initials || derivedInitials);
  const resolvedAvatar = userAvatarUrl || fetchedUser?.avatarUrl || null;
  const settingsHref = fetchedUser?.settingsHref || fallback.settingsHref;
  const notificationsHref =
    fetchedUser?.notificationsHref || fallback.notificationsHref;

  const notices = propNotices ?? fetchedNotices ?? [];
  const unreadCount = notices.filter((n) => !n.read).length;

  const searchCatalog: QuickSearchItem[] = [
    ...(extraSearchItems ?? []),
    ...fetchedSearchItems,
    ...PORTAL_SEARCH_LINKS[role],
  ];

  const q = search.trim().toLowerCase();
  const matchedSearch = q
    ? searchCatalog
        .filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            (item.sub && item.sub.toLowerCase().includes(q))
        )
        .slice(0, 6)
    : [];

  function handleSearchChange(val: string) {
    setSearch(val);
    onSearch?.(val);
    setOpenSearch(val.trim().length > 0);
  }

  function handleMarkAllRead() {
    if (onMarkAllRead) {
      onMarkAllRead();
    }
    setFetchedNotices((prev) =>
      prev ? prev.map((n) => ({ ...n, read: true })) : prev
    );
    void markAllMyNotificationsReadAction();
  }

  function handleNoticeClick(n: TopBarNotice) {
    if (!n.read) {
      setFetchedNotices((prev) =>
        prev
          ? prev.map((item) =>
              item.id === n.id ? { ...item, read: true } : item
            )
          : prev
      );
      void markMyNotificationReadAction(n.id);
    }
    setOpenNotifications(false);
    if (n.link && n.link.startsWith("/")) {
      router.push(n.link);
    }
  }

  function handleLogoutClick() {
    if (onLogout) {
      onLogout();
      return;
    }
    setOpenUserMenu(false);
    void logoutAction();
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
      {rightSlot}

      {/* 1. Search Bar */}
      {showSearch && (
        <div className="relative" ref={searchRef}>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onFocus={() => {
              if (search.trim()) setOpenSearch(true);
            }}
            onChange={(e) => handleSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matchedSearch.length > 0 && !onSearch) {
                e.preventDefault();
                setOpenSearch(false);
                router.push(matchedSearch[0].href);
              } else if (e.key === "Escape") {
                setOpenSearch(false);
              }
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-36 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-700 placeholder:text-slate-400 transition-all focus:w-48 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-56 sm:focus:w-72"
          />
          {search && (
            <button
              type="button"
              onClick={() => handleSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Quick-Jump Search Dropdown */}
          {openSearch && matchedSearch.length > 0 && (
            <div className="absolute right-0 top-11 z-50 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl ring-1 ring-black/5">
              <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Quick Navigation
              </p>
              <div className="max-h-60 overflow-y-auto">
                {matchedSearch.map((item) => (
                  <Link
                    key={`${item.href}-${item.label}`}
                    href={item.href}
                    onClick={() => setOpenSearch(false)}
                    className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-800">
                        {item.label}
                      </p>
                      {item.sub && (
                        <p className="truncate text-[10px] text-slate-400">
                          {item.sub}
                        </p>
                      )}
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Notifications Bell */}
      <div className="relative" ref={notifRef}>
        <button
          type="button"
          onClick={() => {
            setOpenNotifications((prev) => !prev);
            setOpenUserMenu(false);
            setOpenSearch(false);
          }}
          className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
            openNotifications
              ? "border-blue-500 bg-blue-50 text-blue-600"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
          aria-label="Notifications"
          aria-expanded={openNotifications}
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {openNotifications && (
          <div className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl ring-1 ring-black/5">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Notifications
                </h4>
                <p className="text-[11px] text-slate-400">
                  {unreadCount > 0
                    ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}`
                    : "You are all caught up"}
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-64 divide-y divide-slate-50 overflow-y-auto">
              {notices.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500">
                  No notifications right now.
                </p>
              ) : (
                notices.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleNoticeClick(n)}
                    className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition hover:bg-slate-50 cursor-pointer ${
                      !n.read ? "bg-blue-50/35" : ""
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        n.read
                          ? "bg-slate-300"
                          : n.type === "budget"
                            ? "bg-amber-500"
                            : "bg-blue-600"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs leading-snug ${
                          n.read
                            ? "text-slate-600"
                            : "font-semibold text-slate-800"
                        }`}
                      >
                        {n.text}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {n.time}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="border-t border-slate-100 bg-slate-50/70 p-2 text-center">
              <Link
                href={notificationsHref}
                onClick={() => setOpenNotifications(false)}
                className="inline-flex items-center gap-1 py-1 text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
              >
                Open workspace alerts <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* 3. Profile Dropdown */}
      <div className="relative" ref={userMenuRef}>
        <button
          type="button"
          onClick={() => {
            setOpenUserMenu((prev) => !prev);
            setOpenNotifications(false);
            setOpenSearch(false);
          }}
          className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition cursor-pointer ${
            openUserMenu ? "bg-slate-100" : "hover:bg-slate-50"
          }`}
          aria-label="User profile menu"
          aria-expanded={openUserMenu}
        >
          <div className="relative flex-shrink-0">
            {resolvedAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={resolvedAvatar}
                alt={resolvedName}
                className="h-8 w-8 rounded-xl object-cover ring-1 ring-slate-200"
              />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-slate-900 text-xs font-bold text-white shadow-xs">
                {resolvedInitials}
              </span>
            )}
            <span
              className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white bg-emerald-500"
              title="Active"
            />
          </div>

          <div className="hidden text-left sm:block">
            <p className="text-xs font-semibold leading-tight text-slate-800">
              {resolvedName}
            </p>
            <p className="text-[10px] text-slate-400">{resolvedRole}</p>
          </div>

          <ChevronDown
            className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
              openUserMenu ? "rotate-180" : ""
            }`}
          />
        </button>

        {openUserMenu && (
          <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xl ring-1 ring-black/5">
            <div className="border-b border-slate-100 px-3 py-2">
              <p className="truncate text-xs font-bold text-slate-900">
                {resolvedName}
              </p>
              {resolvedEmail ? (
                <p className="truncate text-[10px] text-slate-500">
                  {resolvedEmail}
                </p>
              ) : null}
              <p className="mt-0.5 text-[10px] font-medium text-blue-600">
                {resolvedRole}
                {fetchedUser?.organizationName ? ` · ${fetchedUser.organizationName}` : ""}
              </p>
            </div>
            <div className="py-1">
              <Link
                href={settingsHref}
                onClick={() => setOpenUserMenu(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Settings className="h-3.5 w-3.5 text-slate-400" />
                Profile &amp; Settings
              </Link>
            </div>
            <div className="border-t border-slate-100 pt-1">
              <button
                type="button"
                onClick={handleLogoutClick}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 text-rose-500" />
                Logout
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
