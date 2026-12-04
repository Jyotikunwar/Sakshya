import type { ReactNode } from "react";

export type StatTone =
  | "blue"
  | "emerald"
  | "purple"
  | "amber"
  | "rose"
  | "teal"
  | "indigo"
  | "slate";

interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  note?: string; // backwards compatibility
  icon?: ReactNode;
  tone?: StatTone | string;
  className?: string;
}

const toneMap: Record<StatTone, { iconBox: string; label?: string }> = {
  blue: {
    iconBox: "bg-blue-50 text-blue-600 border border-blue-100",
    label: "text-slate-500",
  },
  emerald: {
    iconBox: "bg-emerald-50 text-emerald-600 border border-emerald-100",
    label: "text-emerald-700",
  },
  purple: {
    iconBox: "bg-purple-50 text-purple-600 border border-purple-100",
    label: "text-purple-700",
  },
  amber: {
    iconBox: "bg-amber-50 text-amber-600 border border-amber-100",
    label: "text-amber-700",
  },
  rose: {
    iconBox: "bg-rose-50 text-rose-600 border border-rose-100",
    label: "text-rose-700",
  },
  teal: {
    iconBox: "bg-teal-50 text-teal-600 border border-teal-100",
    label: "text-teal-700",
  },
  indigo: {
    iconBox: "bg-indigo-50 text-indigo-600 border border-indigo-100",
    label: "text-indigo-700",
  },
  slate: {
    iconBox: "bg-slate-50 text-slate-600 border border-slate-200",
    label: "text-slate-500",
  },
};

export default function StatCard({
  label,
  value,
  subtitle,
  note,
  icon,
  tone = "blue",
  className = "",
}: StatCardProps) {
  const textNote = subtitle || note;
  const isNamedTone = (t: string): t is StatTone => t in toneMap;
  const toneStyle = isNamedTone(tone) ? toneMap[tone] : null;
  const iconCls = toneStyle
    ? toneStyle.iconBox
    : typeof tone === "string" && tone
    ? tone
    : "bg-blue-50 text-blue-600 border border-blue-100";

  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm ${className}`}
    >
      <div className="flex flex-col gap-1 min-w-0">
        <span
          className={`text-xs font-semibold uppercase tracking-wide ${
            toneStyle?.label || "text-slate-500"
          }`}
        >
          {label}
        </span>
        <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          {value}
        </span>
        {textNote && (
          <span className="text-xs text-slate-400 truncate">{textNote}</span>
        )}
      </div>

      {icon && (
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconCls}`}
        >
          {icon}
        </span>
      )}
    </div>
  );
}
