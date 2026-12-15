import type { ReactNode } from "react";

export type StatTone =
  | "blue"
  | "emerald"
  | "green"
  | "purple"
  | "violet"
  | "amber"
  | "rose"
  | "red"
  | "teal"
  | "indigo"
  | "sky"
  | "slate";

export interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  note?: string;
  icon?: ReactNode;
  tone?: StatTone | string;
  highlight?: boolean;
  danger?: boolean;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

const toneMap: Record<StatTone, string> = {
  blue: "bg-blue-50 text-blue-600 border border-blue-100",
  emerald: "bg-emerald-50 text-emerald-600 border border-emerald-100",
  green: "bg-emerald-50 text-emerald-600 border border-emerald-100",
  purple: "bg-purple-50 text-purple-600 border border-purple-100",
  violet: "bg-violet-50 text-violet-600 border border-violet-100",
  amber: "bg-amber-50 text-amber-600 border border-amber-100",
  rose: "bg-rose-50 text-rose-600 border border-rose-100",
  red: "bg-rose-50 text-rose-600 border border-rose-100",
  teal: "bg-teal-50 text-teal-600 border border-teal-100",
  indigo: "bg-indigo-50 text-indigo-600 border border-indigo-100",
  sky: "bg-sky-50 text-sky-600 border border-sky-100",
  slate: "bg-slate-100 text-slate-600 border border-slate-200",
};

export default function StatCard({
  label,
  value,
  subtitle,
  note,
  icon,
  tone = "blue",
  highlight = false,
  danger = false,
  active = false,
  onClick,
  className = "",
}: StatCardProps) {
  const textNote = subtitle ?? note;
  const isNamedTone = (t: string): t is StatTone => t in toneMap;
  const iconCls = isNamedTone(tone)
    ? toneMap[tone]
    : typeof tone === "string" && tone
    ? tone
    : toneMap.blue;

  const boxCls = `flex items-start justify-between gap-3 rounded-2xl border p-5 text-left shadow-xs transition hover:shadow-md ${
    active
      ? "border-blue-400 bg-white ring-2 ring-blue-100"
      : danger
      ? "border-rose-300 bg-rose-50/60"
      : highlight
      ? "border-amber-300 bg-amber-50/60"
      : "border-slate-200/80 bg-white"
  } ${className}`;

  const content = (
    <>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </p>
        <p className="mt-1 truncate text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
          {value}
        </p>
        {textNote && (
          <p className="mt-1 truncate text-xs text-slate-500">{textNote}</p>
        )}
      </div>
      {icon && (
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconCls}`}
        >
          {icon}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`${boxCls} cursor-pointer`}
      >
        {content}
      </button>
    );
  }

  return <div className={boxCls}>{content}</div>;
}
