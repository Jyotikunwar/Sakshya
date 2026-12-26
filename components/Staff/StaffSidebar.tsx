"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ElementType } from "react";
import { logoutAction } from "@/lib/auth-actions";
import { getPortalSidebarState, type PortalSidebarState } from "@/app/actions/topbar";
import { ResponsiveSidebarAside } from "@/components/shared/PortalSidebarContext";
import {
  LayoutDashboard,
  ListTodo,
  FolderKanban,
  CalendarCheck2,
  Files,
  Bell,
  Settings,
  LogOut,
} from "lucide-react";

type NavItem = {
  label: string;
  href: string;
  icon: ElementType;
  badge?: number;
  badgeTone?: "rose" | "amber" | "emerald";
};

type Group = {
  title: string;
  items: NavItem[];
};

export default function StaffSidebar({
  initialState = null,
}: {
  initialState?: PortalSidebarState | null;
}) {
  const pathname = usePathname();
  const [sidebarState, setSidebarState] = useState<PortalSidebarState | null>(initialState);

  useEffect(() => {
    let active = true;
    void getPortalSidebarState().then((res) => {
      if (active && res) setSidebarState(res);
    });
    return () => {
      active = false;
    };
  }, [pathname]);

  const actionNeededCount = sidebarState?.needsCorrection ?? 0;
  const unreadNotifsCount = sidebarState?.unreadNotifications ?? 0;

  function handleLogout() {
    if (!window.confirm("Log out of the Sakshya Staff Portal?")) return;
    void logoutAction();
  }

  const groups: Group[] = [
    {
      title: "Field Operations",
      items: [
        {
          label: "Dashboard",
          href: "/staff/dashboard",
          icon: LayoutDashboard,
        },
        {
          label: "My Activities",
          href: "/staff/activities",
          icon: ListTodo,
          badge: actionNeededCount > 0 ? actionNeededCount : undefined,
          badgeTone: "rose",
        },
        {
          label: "My Projects",
          href: "/staff/projects",
          icon: FolderKanban,
        },
        {
          label: "Attendance",
          href: "/staff/attendance",
          icon: CalendarCheck2,
        },
      ],
    },
    {
      title: "Evidence & Records",
      items: [
        {
          label: "My Documents",
          href: "/staff/documents",
          icon: Files,
        },
      ],
    },
    {
      title: "Communication & Account",
      items: [
        {
          label: "Notifications",
          href: "/staff/notifications",
          icon: Bell,
          badge: unreadNotifsCount > 0 ? unreadNotifsCount : undefined,
          badgeTone: "amber",
        },
        {
          label: "Profile & Settings",
          href: "/staff/settings",
          icon: Settings,
        },
      ],
    },
  ];

  return (
    <ResponsiveSidebarAside className="border-r border-slate-800/80 bg-slate-900 p-6 text-slate-200">
      {/* Brand Header */}
      <div className="mb-6 flex items-center gap-3 pr-8 lg:pr-0">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 font-bold text-base text-white shadow-xs">
          S
        </span>
        <div className="min-w-0">
          <h1 className="text-base font-bold tracking-tight text-white leading-tight">
            SAKSHYA
          </h1>
          <p className="truncate text-[10px] font-semibold tracking-wider text-emerald-400 uppercase">
            {sidebarState?.organizationName || "Field Staff Portal"}
          </p>
        </div>
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto pr-1">
        {groups.map((group) => (
          <div key={group.title} className="mb-5">
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.title}
            </p>
            <nav className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href === "/staff/dashboard" && pathname === "/staff") ||
                  (item.href !== "/staff/dashboard" &&
                    pathname.startsWith(`${item.href}/`));
                const IconComponent = item.icon;
                const badge = item.badge;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-emerald-600 text-white shadow-xs font-semibold"
                        : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                    }`}
                  >
                    <IconComponent className="h-4.5 w-4.5 shrink-0" />
                    <span className="flex-1 truncate">{item.label}</span>
                    {badge !== undefined && badge > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold shadow-xs ${
                          item.badgeTone === "rose"
                            ? "bg-rose-500 text-white animate-pulse"
                            : item.badgeTone === "amber"
                            ? "bg-amber-500 text-white"
                            : "bg-emerald-500 text-white"
                        }`}
                        title={`${badge} item(s) require attention`}
                      >
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      {/* Logout */}
      <div className="border-t border-slate-800/80 pt-4">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
        >
          <LogOut className="h-4.5 w-4.5 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </ResponsiveSidebarAside>
  );
}
