"use client";

import type { ReactNode } from "react";
import TopBarControls from "@/components/shared/TopBarControls";

export interface FinanceTopBarProps {
  title: string;
  subtitle?: string;
  showSearch?: boolean;
  searchPlaceholder?: string;
  onSearch?: (query: string) => void;
  rightAction?: ReactNode;
}

export default function FinanceTopBar({
  title,
  subtitle,
  showSearch = true,
  searchPlaceholder = "Search expenses, projects, or pages...",
  onSearch,
  rightAction,
}: FinanceTopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-6 py-3.5 shadow-xs backdrop-blur-md sm:px-8 print:hidden">
      <div className="min-w-0">
        <h1 className="text-lg font-bold tracking-tight text-slate-900 leading-snug">{title}</h1>
        {subtitle ? (
          <p className="max-w-2xl text-xs font-normal text-slate-500">{subtitle}</p>
        ) : null}
      </div>

      <TopBarControls
        role="FINANCE_OFFICER"
        showSearch={showSearch}
        searchPlaceholder={searchPlaceholder}
        onSearch={onSearch}
        rightSlot={rightAction}
      />
    </header>
  );
}
