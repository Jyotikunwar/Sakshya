"use client";

import { logoutAction } from "@/lib/auth-actions";
import { MobileMenuButton } from "@/components/shared/PortalSidebarContext";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  X,
  Bell,
  ChevronDown,
  LogOut,
  User,
  Settings,
  CheckCheck,
  AlertCircle,
  Clock,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import {
  getStaffNotifications,
  getStaffProfile,
  subscribeStaffSync,
  type StaffNotification,
  type StaffProfile,
} from "@/lib/staff-data";
import {
  fetchStaffNotificationsFromBackend,
  markAllStaffNotificationsRead,
  toggleNotificationReadStatus,
} from "@/lib/staff-notifications-client";

interface StaffTopBarProps {
  title?: string;
  subtitle?: string;
  showSearch?: boolean;
  searchPlaceholder?: string;
  onSearch?: (query: string) => void;
}

export default function StaffTopBar({
  title = "Staff Dashboard",
  subtitle = "Field activities, evidence uploads, and progress tracking.",
  showSearch = true,
  searchPlaceholder = "Search activities, projects, evidence...",
  onSearch,
}: StaffTopBarProps) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [notices, setNotices] = useState<StaffNotification[]>([]);
  const [profile, setProfile] = useState<StaffProfile | null>(null);

  const [openNotifications, setOpenNotifications] = useState(false);
  const [openUserMenu, setOpenUserMenu] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const syncFromLocal = () => {
      try {
        setNotices(getStaffNotifications());
        setProfile(getStaffProfile());
      } catch (e) {
        console.error(e);
      }
    };

    void fetchStaffNotificationsFromBackend("all").then((res) => {
      if (!active) return;
      setNotices(res.allNotifications || res.notifications);
      setProfile(getStaffProfile());
    });

    const unsubscribe = subscribeStaffSync(syncFromLocal);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Close menus on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setOpenNotifications(false);
      }
      if (userRef.current && !userRef.current.contains(event.target as Node)) {
        setOpenUserMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [openSearchDropdown, setOpenSearchDropdown] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleSearchOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setOpenSearchDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleSearchOutside);
    return () => document.removeEventListener("mousedown", handleSearchOutside);
  }, []);

  const staffPages = [
    { label: "Dashboard", sub: "Field work overview", href: "/staff/dashboard" },
    { label: "My Projects", sub: "Assigned projects", href: "/staff/projects" },
    { label: "My Activities", sub: "Progress & evidence uploads", href: "/staff/activities" },
    { label: "Attendance", sub: "Daily check-in & check-out", href: "/staff/attendance" },
    { label: "Documents", sub: "Uploaded field files", href: "/staff/documents" },
    { label: "Notifications", sub: "PM feedback & reminders", href: "/staff/notifications" },
    { label: "Settings", sub: "Profile & password", href: "/staff/settings" },
  ];

  const q = search.trim().toLowerCase();
  const matchingStaffPages = q
    ? staffPages.filter(
        (p) => p.label.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)
      )
    : [];

  const unreadCount = notices.filter((n) => !n.read).length;

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setSearch(val);
    onSearch?.(val);
    setOpenSearchDropdown(Boolean(val.trim()));
  }

  function clearSearch() {
    setSearch("");
    onSearch?.("");
    setOpenSearchDropdown(false);
  }

  async function handleMarkAllRead() {
    const updated = await markAllStaffNotificationsRead();
    setNotices(updated);
  }

  async function handleNotificationClick(notif: StaffNotification) {
    if (!notif.read) {
      const updated = await toggleNotificationReadStatus(notif.id, true);
      setNotices(updated);
    }
    setOpenNotifications(false);
    const targetUrl =
      notif.actionUrl ||
      (notif.activityCode
        ? notif.type === "correction"
          ? `/staff/activities?code=${notif.activityCode}&submit=true`
          : `/staff/activities?code=${notif.activityCode}`
        : "/staff/notifications");
    router.push(targetUrl);
  }

  function handleLogout() {
    setOpenUserMenu(false);
    if (!window.confirm("Log out of the Sakshya Staff Portal?")) return;
    void logoutAction();
  }

  return (
    <header className="sticky top-0 z-30 flex min-h-16 w-full flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 py-3 shadow-xs backdrop-blur-md sm:px-6 lg:px-8 print:hidden">
      {/* Title & Subtitle */}
      <div className="flex min-w-0 items-center gap-3">
        <MobileMenuButton />
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 leading-snug">
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-xs text-slate-500 font-normal sm:whitespace-normal">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Right Section: Search + Notifications + Profile */}
      <div className="flex items-center gap-3">
        {/* Search Bar */}
        {showSearch && (
          <div className="relative hidden w-72 md:block" ref={searchBoxRef}>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onFocus={() => {
                if (search.trim()) setOpenSearchDropdown(true);
              }}
              onChange={handleSearchChange}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpenSearchDropdown(false);
              }}
              placeholder={searchPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs font-medium text-slate-800 placeholder-slate-400 transition focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
            {search && (
              <button
                type="button"
                onClick={clearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {openSearchDropdown && matchingStaffPages.length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-black/5">
                <div className="border-b border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Quick Navigation
                </div>
                <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
                  {matchingStaffPages.map((p) => (
                    <li key={p.href}>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenSearchDropdown(false);
                          router.push(p.href);
                        }}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs transition hover:bg-slate-50 cursor-pointer"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{p.label}</p>
                          <p className="text-[11px] text-slate-500">{p.sub}</p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Notifications Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setOpenNotifications(!openNotifications)}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 cursor-pointer shadow-2xs"
            aria-label="Notifications"
          >
            <Bell className="h-4.5 w-4.5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-xs">
                {unreadCount}
              </span>
            )}
          </button>

          {openNotifications && (
            <div className="absolute right-0 mt-2 w-88 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-50">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 px-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Staff Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      {unreadCount} unread
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 hover:text-emerald-700 cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 my-1">
                {notices.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No notifications right now.
                  </div>
                ) : (
                  notices.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleNotificationClick(n)}
                      className={`flex w-full items-start gap-2.5 p-2.5 text-left transition rounded-xl cursor-pointer ${
                        n.read
                          ? "hover:bg-slate-50 opacity-80"
                          : "bg-emerald-50/40 hover:bg-emerald-50/70"
                      }`}
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white">
                        {n.type === "correction" ? (
                          <span className="bg-rose-500 rounded-lg p-1.5 text-white">
                            <AlertCircle className="h-3.5 w-3.5" />
                          </span>
                        ) : n.type === "deadline" ? (
                          <span className="bg-amber-500 rounded-lg p-1.5 text-white">
                            <Clock className="h-3.5 w-3.5" />
                          </span>
                        ) : n.type === "approval" ? (
                          <span className="bg-emerald-600 rounded-lg p-1.5 text-white">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <span className="bg-blue-600 rounded-lg p-1.5 text-white">
                            <Bell className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-800 leading-snug">
                          {n.title}
                        </p>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                          {n.message}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-1 font-medium">
                          {n.timestamp}
                        </p>
                      </div>
                      {!n.read && (
                        <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0 mt-1" />
                      )}
                    </button>
                  ))
                )}
              </div>

              <div className="border-t border-slate-100 pt-2 text-center">
                <Link
                  href="/staff/notifications"
                  onClick={() => setOpenNotifications(false)}
                  className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                >
                  View all notifications
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div className="relative" ref={userRef}>
          <button
            type="button"
            onClick={() => setOpenUserMenu(!openUserMenu)}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-1.5 pr-3 transition hover:bg-slate-50 cursor-pointer shadow-2xs"
          >
            <div className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-emerald-600 font-semibold text-xs text-white">
              {profile?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                "RT"
              )}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-xs font-bold text-slate-800 leading-tight">
                {profile?.name || "Ramesh Thapa"}
              </p>
              <p className="text-[10px] font-medium text-emerald-600 leading-tight">
                {profile?.designation || "Field Officer"}
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {openUserMenu && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50">
              <div className="border-b border-slate-100 px-3 py-2">
                <p className="text-xs font-bold text-slate-800">
                  {profile?.name || "Ramesh Thapa"}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {profile?.email || "ramesh.thapa@sakshya.org.np"}
                </p>
                <span className="inline-block mt-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700">
                  {profile?.district || "Bidur, Nuwakot"}
                </span>
              </div>

              <div className="py-1">
                <Link
                  href="/staff/settings"
                  onClick={() => setOpenUserMenu(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  Profile & Settings
                </Link>
                <Link
                  href="/manager/dashboard"
                  onClick={() => setOpenUserMenu(false)}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
                >
                  <div className="flex items-center gap-2.5">
                    <User className="h-4 w-4 text-slate-400" />
                    Manager Portal
                  </div>
                  <ExternalLink className="h-3 w-3 text-slate-400" />
                </Link>
              </div>

              <div className="border-t border-slate-100 pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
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
