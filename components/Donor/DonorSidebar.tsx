
"use client";

// Donor sidebar.
// Donors can view their supported projects, confirm their own funding,
// review verified activities, view results and access reports.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ElementType } from "react";
import { logoutAction } from "@/lib/auth-actions";
import { getPortalSidebarState, type PortalSidebarState } from "@/app/actions/topbar";
import { ResponsiveSidebarAside } from "@/components/shared/PortalSidebarContext";

import {
  LayoutDashboard,
  BadgeCheck,
  FolderKanban,
  Target,
  MessageSquare,
  FileBarChart,
  Settings,
  LogOut,
} from "lucide-react";

type MenuItem = {
  label: string;
  href: string;
  icon: ElementType;
  badge?: boolean;
  tag?: string;
};

type MenuGroup = {
  title: string;
  items: MenuItem[];
};

const menuGroups: MenuGroup[] = [
  {
    title: "MAIN MENU",
    items: [
      {
        label: "Dashboard",
        href: "/donor/dashboard",
        icon: LayoutDashboard,
      },
      {
        label: "Funding Confirmations",
        href: "/donor/confirmations",
        icon: BadgeCheck,
        badge: true,
      },
      {
        label: "My Projects",
        href: "/donor/projects",
        icon: FolderKanban,
        tag: "View only",
      },
      {
        label: "Activity Reviews",
        href: "/donor/activity",
        icon: MessageSquare,
      },
      {
        label: "Results",
        href: "/donor/results",
        icon: Target,
        tag: "View only",
      },
    ],
  },
  {
    title: "REPORTS",
    items: [
      {
        label: "Project Reports",
        href: "/donor/reports",
        icon: FileBarChart,
      },
    ],
  },
  {
    title: "OTHERS",
    items: [
      {
        label: "Settings",
        href: "/donor/settings",
        icon: Settings,
      },
    ],
  },
];

export default function DonorSidebar({
  pendingCount: propPendingCount,
  initialState = null,
}: {
  pendingCount?: number;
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

  const pendingCount = propPendingCount ?? sidebarState?.pendingConfirmations ?? 0;

  const waitingText = `${pendingCount} funding ${
    pendingCount === 1 ? "entry" : "entries"
  } waiting for your confirmation`;

  function handleLogout() {
    if (!window.confirm("Log out of the donor portal?")) return;
    void logoutAction();
  }

  return (
    <ResponsiveSidebarAside>
      {/* Brand */}
      <div className="mb-6 flex items-center gap-3 pr-8 lg:pr-0">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-base font-bold text-white shadow-xs">
          S
        </span>

        <div className="min-w-0">
          <h1 className="text-base font-bold leading-tight tracking-tight text-white">
            SAKSHYA
          </h1>

          <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {sidebarState?.organizationName || "Donor"}
          </p>
        </div>
      </div>

      {/* Menu */}
      <nav
        aria-label="Donor menu"
        className="flex-1 overflow-y-auto pr-1"
      >
        {menuGroups.map((group) => (
          <div key={group.title} className="mb-5">
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.title}
            </p>

            <div className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />

                    <span className="flex-1 truncate">
                      {item.label}
                    </span>

                    {item.badge && pendingCount > 0 && (
                      <>
                        <span
                          aria-hidden="true"
                          className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs"
                          title={waitingText}
                        >
                          {pendingCount}
                        </span>

                        <span className="sr-only">
                          {waitingText}
                        </span>
                      </>
                    )}

                    {item.tag && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          active
                            ? "bg-blue-500/60 text-white"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {item.tag}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Logout */}
      <div className="border-t border-slate-800/80 pt-4">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          Logout
        </button>
      </div>
    </ResponsiveSidebarAside>
  );
}
