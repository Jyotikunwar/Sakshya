"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ElementType } from "react";
import { logoutAction } from "@/lib/auth-actions";
import { getPortalSidebarState, type PortalSidebarState } from "@/app/actions/topbar";
import { ResponsiveSidebarAside } from "@/components/shared/PortalSidebarContext";
import {
  LayoutDashboard,
  Building2,
  Clock,
  Users,
  Activity,
  BarChart3,
  LogOut,
} from "lucide-react";

type Item = {
  label: string;
  href: string;
  icon: ElementType;
  badgeKey?: "pendingOrganizations";
};
type Group = { title: string; items: Item[] };

const groups: Group[] = [
  {
    title: "Platform",
    items: [
      { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
      { label: "Organizations", href: "/admin/organizations", icon: Building2 },
      {
        label: "Pending Requests",
        href: "/admin/pending",
        icon: Clock,
        badgeKey: "pendingOrganizations",
      },
      { label: "User Management", href: "/admin/users", icon: Users },
    ],
  },
  {
    title: "Monitoring",
    items: [
      { label: "Activity Log", href: "/admin/activity-log", icon: Activity },
      { label: "Reports & Analytics", href: "/admin/reports", icon: BarChart3 },
    ],
  },
];

export default function AdminSidebar({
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

  function handleLogout() {
    if (!window.confirm("Log out of the admin panel?")) return;
    void logoutAction();
  }

  const pendingCount = sidebarState?.pendingOrganizations ?? 0;

  return (
    <ResponsiveSidebarAside>
      <div className="mb-6 flex items-center gap-3 pr-8 lg:pr-0">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 font-bold text-base text-white shadow-xs">
          S
        </span>
        <div>
          <h1 className="text-base font-bold tracking-tight text-white leading-tight">SAKSHYA</h1>
          <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            Admin Panel
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.title} className="mb-5">
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.title}
            </p>
            <nav className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                const IconComponent = item.icon;
                const badge =
                  item.badgeKey === "pendingOrganizations" ? pendingCount : 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                    }`}
                  >
                    <IconComponent className="h-4.5 w-4.5 shrink-0" />
                    <span className="flex-1">{item.label}</span>
                    {badge > 0 && (
                      <span
                        className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs"
                        title={`${badge} organization request${badge === 1 ? "" : "s"} pending approval`}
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

      <div className="border-t border-slate-800/80 pt-4">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
        >
          <LogOut className="h-4.5 w-4.5 shrink-0" />
          Logout
        </button>
      </div>
    </ResponsiveSidebarAside>
  );
}
