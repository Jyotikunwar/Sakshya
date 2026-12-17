"use client";

import { logoutAction } from "@/lib/auth-actions";
import {
  getMyTopBarState,
  markAllMyNotificationsReadAction,
  markMyNotificationReadAction,
} from "@/app/actions/topbar";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Search, X, Bell, ChevronDown, LogOut, ArrowRight } from "lucide-react";
import { MobileMenuButton } from "@/components/shared/PortalSidebarContext";

export type Notice = {
  id: string;
  text: string;
  time: string;
  read: boolean;
};

export type SearchOrg = {
  id?: string;
  name: string;
  status?: string;
  reg?: string;
  province?: string;
  plan?: string;
  projects?: number;
};

interface AdminTopBarProps {
  title?: string;
  subtitle?: string;
  showSearch?: boolean;
  searchPlaceholder?: string;
  onSearch?: (query: string) => void;
  organizations?: SearchOrg[];
  adminName?: string;
  adminRole?: string;
  adminInitials?: string;
  adminAvatarUrl?: string;
  notices?: Notice[];
  onMarkAllRead?: () => void;
  onLogout?: () => void;
}

const defaultNotices: Notice[] = [
  { id: "n1", text: "Health for All Nepal requested approval", time: "10 min ago", read: false },
  { id: "n2", text: "Education Nepal sent registration documents", time: "1 hour ago", read: false },
  { id: "n3", text: "Rural Health Nepal was suspended", time: "Yesterday", read: true },
];

const defaultOrganizations: SearchOrg[] = [
  { id: "o1", name: "Rural Support", reg: "NGO-0912", province: "Bagmati", status: "approved", plan: "Paid", projects: 6 },
  { id: "o2", name: "Himal Education Trust", reg: "NGO-0934", province: "Gandaki", status: "approved", plan: "Paid", projects: 5 },
  { id: "o3", name: "Women Health Nepal", reg: "NGO-0958", province: "Koshi", status: "approved", plan: "Free", projects: 3 },
  { id: "o4", name: "Rural Health Nepal", reg: "NGO-0971", province: "Lumbini", status: "suspended", plan: "Free", projects: 2 },
  { id: "o5", name: "Health for All Nepal", reg: "NGO-1024", province: "Bagmati", status: "pending", plan: "Free", projects: 0 },
  { id: "o6", name: "Education Nepal", reg: "NGO-1031", province: "Madhesh", status: "pending", plan: "Free", projects: 0 },
  { id: "o7", name: "Karnali Youth Club", reg: "NGO-0990", province: "Karnali", status: "approved", plan: "Free", projects: 2 },
  { id: "o8", name: "Far West Water Trust", reg: "NGO-1003", province: "Sudurpashchim", status: "approved", plan: "Paid", projects: 4 },
];

export default function AdminTopBar({
  title = "Platform Dashboard",
  subtitle = "Welcome back, Admin",
  showSearch = true,
  searchPlaceholder = "Search organizations, NGOs...",
  onSearch,
  organizations: propOrganizations,
  adminName = "Platform Admin",
  adminRole = "Super Admin",
  adminInitials = "AD",
  adminAvatarUrl,
  notices: propNotices,
  onMarkAllRead,
  onLogout,
}: AdminTopBarProps) {

  const [search, setSearch] = useState("");
  const [openSearchDropdown, setOpenSearchDropdown] = useState(false);
  const [internalNotices, setInternalNotices] = useState<Notice[]>(defaultNotices);
  const [openNotifications, setOpenNotifications] = useState(false);
  const [openUserMenu, setOpenUserMenu] = useState(false);

  const notices = propNotices ?? internalNotices;
  const orgList = propOrganizations ?? defaultOrganizations;

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setOpenSearchDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setOpenNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setOpenUserMenu(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [dbAdminUser, setDbAdminUser] = useState<{
    name: string;
    email: string;
    initials: string;
    avatarUrl: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void getMyTopBarState().then((res) => {
      if (!active || !res) return;
      setDbAdminUser({
        name: res.user.name,
        email: res.user.email,
        initials: res.user.initials,
        avatarUrl: res.user.avatarUrl,
      });
      if (!propNotices && res.notices.length > 0) {
        setInternalNotices(res.notices.map((n) => ({ id: n.id, text: n.text, time: n.time, read: n.read })));
      }
    });
    return () => {
      active = false;
    };
  }, [propNotices]);

  const effectiveAdminName = adminName !== "System Admin" ? adminName : dbAdminUser?.name || adminName;
  const effectiveAdminInitials =
    adminInitials !== "SA" ? adminInitials : dbAdminUser?.initials || adminInitials;
  const effectiveAdminAvatar = adminAvatarUrl ?? dbAdminUser?.avatarUrl ?? undefined;

  const unreadCount = notices.filter((n) => !n.read).length;

  const q = search.trim().toLowerCase();
  const matchingOrgs = q
    ? orgList.filter(
        (o) =>
          o.name.toLowerCase().includes(q) ||
          (o.reg && o.reg.toLowerCase().includes(q)) ||
          (o.province && o.province.toLowerCase().includes(q))
      )
    : [];

  const adminPages = [
    { label: "Dashboard", sub: "Platform health & overview", href: "/admin/dashboard" },
    { label: "Organizations", sub: "Registered NGOs & status", href: "/admin/organizations" },
    { label: "Pending Approvals", sub: "Review NGO registrations", href: "/admin/pending" },
    { label: "Users", sub: "Platform accounts & roles", href: "/admin/users" },
    { label: "Activity Log", sub: "Audit trail across organizations", href: "/admin/activity-log" },
    { label: "Reports", sub: "System reports & analytics", href: "/admin/reports" },
  ];
  const matchingPages = q
    ? adminPages.filter(
        (p) => p.label.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)
      )
    : [];

  function handleSearchChange(val: string) {
    setSearch(val);
    onSearch?.(val);
    setOpenSearchDropdown(Boolean(val.trim()));
  }

  function handleMarkAllRead() {
    if (onMarkAllRead) {
      onMarkAllRead();
    } else {
      setInternalNotices((prev) => prev.map((n) => ({ ...n, read: true })));
      void markAllMyNotificationsReadAction();
    }
  }

  function handleNoticeClick(id: string, read: boolean) {
    if (propNotices || read) return;
    setInternalNotices((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    void markMyNotificationReadAction(id);
  }

  function handleLogout() {
    setOpenUserMenu(false);
    if (onLogout) {
      onLogout();
      return;
    }
    if (!window.confirm("Log out of the admin panel?")) return;
    void logoutAction();
  }

  return (
    <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 py-3 shadow-xs backdrop-blur-md sm:px-6 lg:px-8 print:hidden">
      {/* 1. Page Title */}
      <div className="flex min-w-0 items-center gap-3">
        <MobileMenuButton />
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate text-lg font-bold text-slate-900 tracking-tight leading-snug">
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-xs text-slate-500 font-normal sm:whitespace-normal">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* 2. Search Bar with Live Organizations & Quick Navigation Dropdown */}
      {showSearch && (
        <div className="relative hidden md:block w-72 lg:w-96 mx-4" ref={searchBoxRef}>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="search"
              value={search}
              onFocus={() => {
                if (search.trim()) setOpenSearchDropdown(true);
              }}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpenSearchDropdown(false);
              }}
              placeholder={searchPlaceholder}
              className="w-full rounded-lg border border-slate-200/90 bg-slate-50/80 py-1.5 pl-9 pr-7 text-xs sm:text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Live Search Results Dropdown */}
          {openSearchDropdown && search.trim() && (
            <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xl ring-1 ring-black/5">
              {matchingPages.length > 0 && (
                <div className="border-b border-slate-100">
                  <div className="bg-slate-50/70 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Admin Pages
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {matchingPages.map((p) => (
                      <li key={p.href}>
                        <Link
                          href={p.href}
                          onClick={() => setOpenSearchDropdown(false)}
                          className="flex items-center justify-between px-3.5 py-2 text-xs transition-colors hover:bg-slate-50"
                        >
                          <div>
                            <p className="font-medium text-slate-900">{p.label}</p>
                            <p className="text-[11px] text-slate-500">{p.sub}</p>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <span>Matching Organizations</span>
                <span className="font-semibold text-blue-600">
                  {matchingOrgs.length} found
                </span>
              </div>

              {matchingOrgs.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  No organizations found matching &quot;{search}&quot;
                </div>
              ) : (
                <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
                  {matchingOrgs.map((org) => (
                    <li key={org.name}>
                      <Link
                        href="/admin/organizations"
                        onClick={() => setOpenSearchDropdown(false)}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-slate-50 text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-50 text-xs font-bold text-blue-700">
                            {org.name.charAt(0)}
                          </span>
                          <div className="truncate">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              {org.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {org.reg ? `${org.reg} · ` : ""}
                              {org.province ? `${org.province} · ` : ""}
                              {org.plan ? `${org.plan} Plan` : ""}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize border ${
                            org.status === "approved"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                              : org.status === "pending"
                              ? "bg-amber-50 text-amber-700 border-amber-200/60"
                              : "bg-rose-50 text-rose-700 border-rose-200/60"
                          }`}
                        >
                          {org.status || "approved"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <div className="border-t border-slate-100 bg-slate-50/50 p-2 text-center">
                <Link
                  href="/admin/organizations"
                  onClick={() => setOpenSearchDropdown(false)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline py-1"
                >
                  View all organizations in Organizations page <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Right: Notification Bell & Admin Avatar/Name */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Notification Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            aria-label="View notifications"
            onClick={() => {
              setOpenNotifications((prev) => !prev);
              setOpenUserMenu(false);
            }}
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors cursor-pointer ${
              openNotifications
                ? "bg-slate-100 text-slate-900"
                : "hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Bell className="h-4 w-4" />

            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-xs">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {openNotifications && (
            <div className="absolute right-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] sm:w-88 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xl ring-1 ring-black/5">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                <span className="text-xs font-semibold text-slate-800">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {notices.length === 0 ? (
                  <li className="p-5 text-center text-xs text-slate-400">
                    No notifications
                  </li>
                ) : (
                  notices.map((n) => (
                    <li
                      key={n.id}
                      onClick={() => handleNoticeClick(n.id, n.read)}
                      className={`flex cursor-pointer gap-3 px-4 py-3 text-xs transition-colors hover:bg-slate-50 ${
                        n.read ? "bg-white text-slate-600" : "bg-blue-50/40 text-slate-900 font-medium"
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                          n.read ? "bg-slate-300" : "bg-blue-600"
                        }`}
                      />
                      <div className="flex-1">
                        <p>{n.text}</p>
                        <p className="mt-1 text-[11px] text-slate-400 font-normal">{n.time}</p>
                      </div>
                    </li>
                  ))
                )}
              </ul>

              <div className="border-t border-slate-100 p-2 text-center bg-slate-50/40">
                <Link
                  href="/admin/pending"
                  onClick={() => setOpenNotifications(false)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline py-1"
                >
                  View pending requests <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* 4. Admin Profile / Avatar + Name + Dropdown */}
        <div className="relative" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => {
              setOpenUserMenu((prev) => !prev);
              setOpenNotifications(false);
            }}
            className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors cursor-pointer ${
              openUserMenu ? "bg-slate-100" : "hover:bg-slate-50"
            }`}
            aria-label="Admin profile menu"
            aria-expanded={openUserMenu}
          >
            {/* Sleek Avatar */}
            <div className="relative flex-shrink-0">
              {effectiveAdminAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={effectiveAdminAvatar}
                  alt={effectiveAdminName}
                  className="h-8 w-8 rounded-full object-cover ring-1 ring-slate-200"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white tracking-wide">
                  {effectiveAdminInitials}
                </span>
              )}
              <span
                className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white bg-emerald-500"
                title="Active"
              />
            </div>

            {/* Admin Name & Subtitle */}
            <div className="hidden text-left sm:block">
              <p className="text-xs font-semibold text-slate-800 leading-tight">{effectiveAdminName}</p>
              <p className="text-[10px] text-slate-400">{adminRole}</p>
            </div>

            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
                openUserMenu ? "rotate-180" : ""
              }`}
            />
          </button>

          {openUserMenu && (
            <div className="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-lg ring-1 ring-black/5">
              <div className="border-b border-slate-100 px-3 py-2">
                <p className="truncate text-xs font-semibold text-slate-900">{effectiveAdminName}</p>
                <p className="truncate text-[11px] text-slate-500">{dbAdminUser?.email || adminRole}</p>
              </div>
              <Link
                href="/admin/activity-log"
                onClick={() => setOpenUserMenu(false)}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Activity Log
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 text-left cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 text-rose-500" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
