"use client";

import {
  getMyTopBarState,
  markAllMyNotificationsReadAction,
  markMyNotificationReadAction,
  type TopBarSearchItem,
  type TopBarUser,
} from "@/app/actions/topbar";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, X, Bell, ChevronDown, LogOut, ArrowRight, Settings } from "lucide-react";
import { logoutAction } from "@/lib/auth-actions";
import { MobileMenuButton } from "@/components/shared/PortalSidebarContext";

export type ManagerNotice = {
  id: string;
  text: string;
  time: string;
  read: boolean;
  link?: string | null;
  type?: "approval" | "activity" | "budget";
};

interface ManagerTopBarProps {
  title?: string;
  subtitle?: string;
  showSearch?: boolean;
  searchPlaceholder?: string;
  onSearch?: (query: string) => void;
  managerName?: string;
  managerRole?: string;
  managerInitials?: string;
  managerAvatarUrl?: string;
  notices?: ManagerNotice[];
  onMarkAllRead?: () => void;
  onLogout?: () => void;
}

export default function ManagerTopBar({
  title = "Dashboard",
  subtitle = "Overview of your organization's projects and activities.",
  showSearch = true,
  searchPlaceholder = "Search projects, activities, expenses...",
  onSearch,
  managerName,
  managerRole,
  managerInitials,
  managerAvatarUrl,
  notices: propNotices,
  onMarkAllRead,
  onLogout,
}: ManagerTopBarProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [internalNotices, setInternalNotices] = useState<ManagerNotice[]>([]);
  const [dbUser, setDbUser] = useState<TopBarUser | null>(null);
  const [dbSearchItems, setDbSearchItems] = useState<TopBarSearchItem[]>([]);
  const [openNotifications, setOpenNotifications] = useState(false);
  const [openUserMenu, setOpenUserMenu] = useState(false);

  const activeName = managerName?.trim() || dbUser?.name || "Project Manager";
  const activeRole = managerRole?.trim() || dbUser?.roleLabel || "Project Manager";
  const activeInitials = managerInitials?.trim() || dbUser?.initials || "PM";
  const activeAvatar =
    managerAvatarUrl !== undefined ? managerAvatarUrl : dbUser?.avatarUrl ?? undefined;

  const notices = propNotices ?? internalNotices;

  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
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

  const [openSearchDropdown, setOpenSearchDropdown] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void getMyTopBarState().then((res) => {
      if (!active || !res) return;
      setDbUser(res.user);
      setDbSearchItems(res.searchItems ?? []);
      if (!propNotices) {
        setInternalNotices(
          res.notices.map((n) => ({
            id: n.id,
            text: n.text,
            time: n.time,
            read: n.read,
            link: n.link,
            type:
              n.type === "budget"
                ? "budget"
                : n.type === "activity"
                  ? "activity"
                  : "approval",
          }))
        );
      }
    });
    return () => {
      active = false;
    };
  }, [propNotices]);

  useEffect(() => {
    function handleSearchOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setOpenSearchDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleSearchOutside);
    return () => document.removeEventListener("mousedown", handleSearchOutside);
  }, []);

  const unreadCount = notices.filter((n) => !n.read).length;

  const managerPages = [
    { label: "Dashboard", sub: "Organization summary", href: "/manager/dashboard" },
    { label: "Projects", sub: "Manage NGO projects", href: "/manager/projects" },
    { label: "Activities", sub: "Tasks & staff assignments", href: "/manager/activities" },
    { label: "Target vs Actual", sub: "Verified impact & goals", href: "/manager/target" },
    { label: "Expenses & Budgets", sub: "Budgets & expense approval", href: "/manager/expenses" },
    { label: "Funding", sub: "Donor contributions", href: "/manager/funding" },
    { label: "Approvals", sub: "Pending staff & finance reviews", href: "/manager/approvals" },
    { label: "Impact & Monitoring", sub: "Cost per result & KPIs", href: "/manager/impact" },
    { label: "Team", sub: "Staff, finance & donor accounts", href: "/manager/team" },
    { label: "Documents", sub: "Evidence & bills", href: "/manager/documents" },
    { label: "Reports", sub: "Project & cost analysis", href: "/manager/reports" },
    { label: "Settings", sub: "Profile & organization settings", href: "/manager/settings" },
  ];

  const q = search.trim().toLowerCase();
  const matchingManagerPages = q
    ? [...dbSearchItems, ...managerPages].filter(
        (p) => p.label.toLowerCase().includes(q) || (p.sub && p.sub.toLowerCase().includes(q))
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

  function handleNoticeClick(n: ManagerNotice) {
    if (!propNotices && !n.read) {
      setInternalNotices((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
      );
      void markMyNotificationReadAction(n.id);
    }
    if (n.link && n.link.startsWith("/")) {
      setOpenNotifications(false);
      router.push(n.link);
    }
  }

  function handleLogout() {
    setOpenUserMenu(false);
    if (onLogout) {
      onLogout();
      return;
    }
    if (!window.confirm("Log out of the project manager portal?")) return;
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

      {/* 2. Search Bar */}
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
              className="w-full rounded-xl border border-slate-200/90 bg-slate-50/80 py-2 pl-9 pr-7 text-xs sm:text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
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

          {openSearchDropdown && matchingManagerPages.length > 0 && (
            <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xl ring-1 ring-black/5">
              <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Quick Navigation
              </div>
              <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
                {matchingManagerPages.map((p) => (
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
        </div>
      )}

      {/* 3. Right: Notification Bell & Manager Profile */}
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
            className={`relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition cursor-pointer ${
              openNotifications
                ? "bg-slate-100 text-slate-900"
                : "hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Bell className="h-4.5 w-4.5" />

            {/* Red count badge */}
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-xs">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {openNotifications && (
            <div className="absolute right-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] sm:w-88 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl ring-1 ring-black/5">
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
                    No new notifications
                  </li>
                ) : (
                  notices.map((n) => (
                    <li
                      key={n.id}
                      onClick={() => handleNoticeClick(n)}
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
                  href="/manager/activities"
                  onClick={() => setOpenNotifications(false)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline py-1"
                >
                  View activities & updates <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* 4. Manager Profile & Dropdown */}
        <div className="relative" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => {
              setOpenUserMenu((prev) => !prev);
              setOpenNotifications(false);
            }}
            className={`flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 transition cursor-pointer ${
              openUserMenu ? "bg-slate-100" : "hover:bg-slate-50"
            }`}
            aria-label="Manager profile menu"
            aria-expanded={openUserMenu}
          >
            {/* Sleek Gradient Avatar matching Admin */}
            <div className="relative flex-shrink-0">
              {activeAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeAvatar}
                  alt={activeName}
                  className="h-8 w-8 rounded-xl object-cover ring-1 ring-slate-200"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-slate-900 text-xs font-bold text-white shadow-xs">
                  {activeInitials}
                </span>
              )}
              {/* Green active dot */}
              <span
                className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white bg-emerald-500"
                title="Active"
              />
            </div>

            {/* Manager Name & Role */}
            <div className="hidden text-left sm:block">
              <p className="text-xs font-semibold text-slate-800 leading-tight">{activeName}</p>
              <p className="text-[10px] text-slate-400">{activeRole}</p>
            </div>

            {/* Chevron Icon */}
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
                openUserMenu ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* User Menu Dropdown with Settings & Logout */}
          {openUserMenu && (
            <div className="absolute right-0 top-12 z-50 w-52 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xl ring-1 ring-black/5">
              <div className="border-b border-slate-100 px-3 py-2">
                <p className="truncate text-xs font-bold text-slate-900">{activeName}</p>
                {dbUser?.email && (
                  <p className="truncate text-[10px] text-slate-500">{dbUser.email}</p>
                )}
                <p className="mt-0.5 text-[10px] text-blue-600 font-medium">
                  {activeRole}
                  {dbUser?.organizationName ? ` · ${dbUser.organizationName}` : ""}
                </p>
              </div>
              <div className="py-1">
                <Link
                  href="/manager/settings"
                  onClick={() => setOpenUserMenu(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-400" />
                  Settings & Preferences
                </Link>
              </div>
              <div className="border-t border-slate-100 pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 text-left cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5 text-rose-500" />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
