"use client";

import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import StatCard from "@/components/StatCard";
import TopBarControls from "@/components/shared/TopBarControls";
import { MobileMenuButton } from "@/components/shared/PortalSidebarContext";

export function PageHeader({
  title,
  subtitle,
  userName,
  organizationName,
  roleLabel = "Donor",
  showSearch = true,
  searchPlaceholder = "Search funded projects, results, or pages...",
  onSearch,
  rightAction,
}: {
  title: string;
  subtitle: string;
  userName?: string;
  organizationName?: string;
  roleLabel?: string;
  showSearch?: boolean;
  searchPlaceholder?: string;
  onSearch?: (query: string) => void;
  rightAction?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 py-3 shadow-xs backdrop-blur-md sm:px-6 lg:px-8 print:hidden">
      <div className="flex min-w-0 items-center gap-3">
        <MobileMenuButton />
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 leading-snug">{title}</h1>
          <p className="max-w-xl truncate text-xs font-normal text-slate-500 sm:whitespace-normal">{subtitle}</p>
        </div>
      </div>
      <TopBarControls
        role="DONOR"
        showSearch={showSearch}
        searchPlaceholder={searchPlaceholder}
        onSearch={onSearch}
        userName={userName || (organizationName && organizationName !== "Donor Portal" ? organizationName : undefined)}
        userRole={roleLabel}
        rightSlot={rightAction}
      />
    </header>
  );
}

export function ViewOnlyBanner({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-blue-200/70 bg-blue-50/70 p-4 text-xs text-blue-900 print:hidden">
      <span className="mt-0.5 rounded-md bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
        View only
      </span>
      <p className="opacity-90">{children}</p>
    </div>
  );
}

export function SummaryCard({
  label,
  value,
  note,
  icon,
  tone,
  tint,
}: {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
  tone: string;
  tint?: "amber";
}) {
  return (
    <StatCard
      label={label}
      value={value}
      note={note}
      icon={icon}
      tone={tone}
      highlight={tint === "amber"}
    />
  );
}

const pillTones = {
  green: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200/80 bg-amber-50 text-amber-700",
  rose: "border-rose-200/80 bg-rose-50 text-rose-700",
  slate: "border-slate-200 bg-slate-100 text-slate-600",
  blue: "border-blue-200 bg-blue-50 text-blue-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
} as const;

export type PillTone = keyof typeof pillTones;

export function Pill({ label, tone }: { label: string; tone: PillTone }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${pillTones[tone]}`}
    >
      {label}
    </span>
  );
}

export function ProgressBar({
  value,
  tone = "blue",
  label,
}: {
  value: number; // 0 to 100
  tone?: "blue" | "green" | "amber";
  label: string;
}) {
  const safe = Math.max(0, Math.min(100, value));
  const fill =
    tone === "green" ? "bg-emerald-500" : tone === "amber" ? "bg-amber-400" : "bg-blue-600";
  return (
    <div
      className="h-2.5 w-full rounded-full bg-slate-100"
      role="progressbar"
      aria-valuenow={Math.round(safe)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={`h-2.5 rounded-full ${fill} transition-all duration-300`} style={{ width: `${safe}%` }} />
    </div>
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-slate-500">
        {label}:
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-[220px] cursor-pointer rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function Modal({
  title,
  subtitle,
  onClose,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus();
  }, []);

  function handleKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => !el.hasAttribute("disabled")
    );
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs print:hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`my-8 flex max-h-[90vh] w-full flex-col rounded-2xl border border-slate-200/90 bg-white shadow-2xl outline-none ${
          wide ? "max-w-2xl" : "max-w-lg"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h3 id={titleId} className="text-base font-bold text-slate-900">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}