"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ElementType } from "react";
import { logoutAction } from "@/lib/auth-actions";
import { ResponsiveSidebarAside } from "@/components/shared/PortalSidebarContext";
import {
  LayoutDashboard,
  FolderKanban,
  Target,
  ListTodo,
  Receipt,
  Coins,
  Users,
  TrendingUp,
  BarChart3,
  Files,
  Settings,
  LogOut,
} from "lucide-react";

type Item = { label: string; href: string; icon: ElementType; badge?: number };
type Group = { title: string; items: Item[] };

const groups: Group[] = [
  {
    title: "Main Menu",
    items: [
      { label: "Dashboard", href: "/manager/dashboard", icon: LayoutDashboard },
      { label: "Projects", href: "/manager/projects", icon: FolderKanban },
      { label: "Target vs Actual", href: "/manager/target", icon: Target },
      { label: "Activities", href: "/manager/activities", icon: ListTodo },
      { label: "Expenses", href: "/manager/expenses", icon: Receipt },
      { label: "Funding", href: "/manager/funding", icon: Coins },
    ],
  },
  {
    title: "Management",
    items: [
      { label: "Team Management", href: "/manager/team", icon: Users },
      { label: "Impact & Monitoring", href: "/manager/impact", icon: TrendingUp },
      { label: "Reports", href: "/manager/reports", icon: BarChart3 },
      { label: "Documents", href: "/manager/documents", icon: Files },
    ],
  },
  {
    title: "Preferences",
    items: [
      { label: "Settings", href: "/manager/settings", icon: Settings },
    ],
  },
];

export default function Sidebar() {
  const pathname = usePathname();

  function handleLogout() {
    if (!window.confirm("Log out of the project manager portal?")) return;
    void logoutAction();
  }

  return (
    <ResponsiveSidebarAside>
      <div className="mb-6 flex items-center gap-3 pr-8 lg:pr-0">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 font-bold text-base text-white shadow-xs">
          S
        </span>
        <div>
          <h1 className="text-base font-bold tracking-tight text-white leading-tight">SAKSHYA</h1>
          <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            Project Manager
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
                const badge = item.badge;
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
                    {badge !== undefined && badge > 0 && (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs">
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
