"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Target,
  CheckCircle2,
  TrendingUp,
  ShieldCheck,
  FileText,
  RotateCcw,
  Eye,
  X,
  Award,
  Coins,
  Check,
  AlertCircle,
  ExternalLink,
  Loader2,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import { getImpactData } from "@/app/actions/manager/impact";
import type {
  ImpactData,
  ImpactIndicatorRow,
  IndicatorStatus,
  Sector,
} from "@/app/actions/manager/impact";

/* ------------------------------------------------------------------ */
/* Styles & helpers                                                    */
/* ------------------------------------------------------------------ */

const STATUSES: ("All Status" | IndicatorStatus)[] = [
  "All Status",
  "Verified",
  "Achieved",
  "Pending Verification",
  "Not Started",
];

const sectorStyles: Record<Sector, { badge: string; dot: string }> = {
  Education: { badge: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-600" },
  Health: { badge: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-600" },
  "Water & Sanitation": {
    badge: "bg-teal-50 text-teal-700 border-teal-200",
    dot: "bg-teal-600",
  },
  Agriculture: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-600",
  },
  Environment: {
    badge: "bg-green-50 text-green-700 border-green-200",
    dot: "bg-green-600",
  },
  Livelihood: { badge: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-600" },
  "Gender Equality": {
    badge: "bg-purple-50 text-purple-700 border-purple-200",
    dot: "bg-purple-600",
  },
  Other: { badge: "bg-slate-100 text-slate-700 border-slate-200", dot: "bg-slate-500" },
};

const statusStyles: Record<
  IndicatorStatus,
  { badge: string; dot: string; label: string }
> = {
  Achieved: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    label: "Achieved (100%+)",
  },
  Verified: {
    badge: "bg-blue-50 text-blue-700 border-blue-200",
    dot: "bg-blue-500",
    label: "Verified",
  },
  "Pending Verification": {
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
    label: "Pending in Activities",
  },
  "Not Started": {
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
    label: "Not Started",
  },
};

const num = (n: number) => n.toLocaleString("en-US");
const npr = (n: number | null) => (n === null ? "—" : `NPR ${num(n)}`);
const pct = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 1000) / 10 : 0;

/* ------------------------------------------------------------------ */
/* Read-only details modal                                             */
/* ------------------------------------------------------------------ */

function ReadOnlyIndicatorModal({
  indicator,
  onClose,
}: {
  indicator: ImpactIndicatorRow;
  onClose: () => void;
}) {
  const sStyle = sectorStyles[indicator.sector];
  const st = statusStyles[indicator.status];

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={indicator.title}
        className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  {indicator.code}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${sStyle.badge}`}
                >
                  {indicator.sector}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                {indicator.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-sm">
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Verified Achievement
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-extrabold text-slate-900">
                  {indicator.achievementPercent}%
                </span>
                <span className="text-xs text-slate-500">
                  ({num(indicator.verifiedActual)} / {num(indicator.target)}{" "}
                  {indicator.unit})
                </span>
              </div>
              {indicator.pendingSubmission > 0 && (
                <span className="text-[11px] font-semibold text-amber-700 block mt-1">
                  Pending Field Submission in Activities: +
                  {num(indicator.pendingSubmission)} {indicator.unit}
                </span>
              )}
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${st.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
              {st.label}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                indicator.achievementPercent >= 100 ? "bg-emerald-500" : "bg-blue-600"
              }`}
              style={{ width: `${Math.min(indicator.achievementPercent, 100)}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-100 p-3 bg-white">
              <span className="text-slate-400 block">Project</span>
              <span className="font-bold text-slate-800 mt-0.5 block truncate">
                {indicator.projectName}
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 p-3 bg-white">
              <span className="text-slate-400 block">Cost Per Result</span>
              <span className="font-bold text-slate-800 mt-0.5 block">
                {indicator.costPerResult === null
                  ? "Not available"
                  : `${npr(indicator.costPerResult)} / ${indicator.unit}`}
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 p-3 bg-white">
              <span className="text-slate-400 block">Verified By</span>
              <span className="font-bold text-slate-800 mt-0.5 block">
                {indicator.verifiedBy ?? "Pending review in Activities"}
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 p-3 bg-white">
              <span className="text-slate-400 block">Last Recorded</span>
              <span className="font-bold text-slate-800 mt-0.5 block">
                {indicator.lastUpdated}
              </span>
            </div>
          </div>

          {indicator.description && (
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Description
              </span>
              <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                {indicator.description}
              </p>
            </div>
          )}

          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
              Attached Field Evidence ({indicator.evidence.length})
            </span>
            {indicator.evidence.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                No verified evidence attached yet.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {indicator.evidence.map((doc) => (
                  <a
                    key={doc.id}
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-xs hover:border-blue-300 hover:bg-blue-50/40 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{doc.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">{doc.caption}</p>
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 p-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ImpactMonitoringPage() {
  const [data, setData] = useState<ImpactData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    const res = await getImpactData();
    if (res.ok) {
      setData(res.data);
      setLoadError("");
    } else {
      setLoadError(res.error);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const [selectedProject, setSelectedProject] = useState("All Projects");
  const [selectedSector, setSelectedSector] = useState("All Sectors");
  const [selectedStatus, setSelectedStatus] = useState<"All Status" | IndicatorStatus>(
    "All Status"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [viewingId, setViewingId] = useState<string | null>(null);

  const indicators = useMemo(() => data?.indicators ?? [], [data]);
  const viewingIndicator = indicators.find((i) => i.id === viewingId) ?? null;

  const sectorOptions = useMemo(
    () => Array.from(new Set(indicators.map((i) => i.sector))),
    [indicators]
  );

  const filteredIndicators = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return indicators.filter((item) => {
      const matchProject =
        selectedProject === "All Projects" || item.projectId === selectedProject;
      const matchSector = selectedSector === "All Sectors" || item.sector === selectedSector;
      const matchStatus = selectedStatus === "All Status" || item.status === selectedStatus;
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.projectName.toLowerCase().includes(q) ||
        item.sector.toLowerCase().includes(q);
      return matchProject && matchSector && matchStatus && matchSearch;
    });
  }, [indicators, selectedProject, selectedSector, selectedStatus, searchQuery]);

  // "Project Outcomes": best verified results, derived from real data
  const outcomes = useMemo(
    () =>
      indicators
        .filter((i) => i.verifiedActual > 0)
        .sort((a, b) => b.achievementPercent - a.achievementPercent)
        .slice(0, 4),
    [indicators]
  );

  const summary = data?.summary;
  const b = data?.beneficiaries;
  const genderTotal = b ? b.female + b.male : 0;
  const ageTotal = b ? b.children + b.youth + b.adult : 0;
  const dashIfLoading = (v: string) => (isLoading ? "—" : v);

  const managerName = data?.managerName ?? "";

  return (
    <>
      <ManagerTopBar
        title="Impact & Monitoring"
        subtitle="Track verified project results, beneficiaries, and impact."
        searchPlaceholder="Search indicators, projects, sectors..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Impact & Monitoring
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 border border-blue-200">
                <ShieldCheck className="h-3 w-3" /> PM
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 mt-1">
              Track verified project results, beneficiaries, and impact.
            </p>
          </div>

          {managerName && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 shadow-xs">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">
                {managerName.charAt(0).toUpperCase()}
              </span>
              <div className="text-left text-xs">
                <p className="font-bold text-slate-900 leading-tight">{managerName}</p>
                <p className="text-[10px] text-slate-400">Project Manager</p>
              </div>
            </div>
          )}
        </div>

        {loadError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-800"
          >
            <span className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 text-rose-600" />
              {loadError}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                void load();
              }}
              className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* KPI cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Tracked Indicators
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {dashIfLoading(String(summary?.trackedIndicators ?? 0))}
              </span>
              <span className="text-xs text-slate-400 truncate">Active project indicators</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Target className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                Targets Achieved
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {dashIfLoading(String(summary?.targetsAchieved ?? 0))}
              </span>
              <span className="text-xs text-emerald-600 font-medium truncate">
                Met or exceeded
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <Award className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-purple-700 uppercase tracking-wide">
                Verified Achievement
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {dashIfLoading(
                  summary?.verifiedAchievementPercent == null
                    ? "—"
                    : `${summary.verifiedAchievementPercent}%`
                )}
              </span>
              <span
                className="text-xs text-purple-600 font-medium truncate"
                title="Average of indicators that have verified results (pending ones excluded)"
              >
                Average of verified indicators (excl. pending)
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
              <TrendingUp className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-amber-700 uppercase tracking-wide">
                Cost per Beneficiary
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {dashIfLoading(npr(summary?.costPerBeneficiary ?? null))}
              </span>
              <span
                className="text-xs text-amber-600 font-medium truncate"
                title="Approved expenses ÷ verified beneficiaries"
              >
                Approved Expenses ÷ Verified Beneficiaries
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <Coins className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Beneficiary overview */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="border-b border-slate-100 pb-4 mb-5">
            <h3 className="text-base font-bold text-slate-900">Beneficiary Overview</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified beneficiaries reached across projects
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="flex flex-col justify-between rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50/60 to-indigo-50/40 p-5">
              <div>
                <span className="text-xs font-bold text-blue-900 uppercase tracking-wide">
                  Total Beneficiaries Reached
                </span>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    {dashIfLoading(num(b?.total ?? 0))}
                  </span>
                  <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Verified
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-600 mt-2">
                  Participants from activity updates approved by the Project Manager
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-blue-200/60 text-[11px] text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                Counts only verified activity updates. Pending updates are excluded.
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-5 flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wide block mb-3">
                  Gender Distribution
                </span>

                {genderTotal === 0 ? (
                  <p className="text-xs text-slate-400 italic">
                    {isLoading ? "Loading..." : "No verified gender data yet."}
                  </p>
                ) : (
                  <>
                    <div className="h-3.5 w-full rounded-full bg-slate-200 overflow-hidden flex shadow-inner">
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{ width: `${pct(b!.female, genderTotal)}%` }}
                        title={`Women & Girls: ${pct(b!.female, genderTotal)}%`}
                      />
                      <div
                        className="h-full bg-blue-600 transition-all"
                        style={{ width: `${pct(b!.male, genderTotal)}%` }}
                        title={`Men & Boys: ${pct(b!.male, genderTotal)}%`}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-4">
                      <div className="rounded-lg bg-white p-2.5 border border-slate-100">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                          <span className="h-2 w-2 rounded-full bg-rose-500" />
                          Women & Girls
                        </div>
                        <span className="text-lg font-extrabold text-slate-900 block mt-1">
                          {pct(b!.female, genderTotal)}%
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {num(b!.female)} reached
                        </span>
                      </div>

                      <div className="rounded-lg bg-white p-2.5 border border-slate-100">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                          <span className="h-2 w-2 rounded-full bg-blue-600" />
                          Men & Boys
                        </div>
                        <span className="text-lg font-extrabold text-slate-900 block mt-1">
                          {pct(b!.male, genderTotal)}%
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {num(b!.male)} reached
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-5 flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wide block mb-3">
                  Age Groups
                </span>

                {ageTotal === 0 ? (
                  <p className="text-xs text-slate-400 italic">
                    {isLoading ? "Loading..." : "No verified age data yet."}
                  </p>
                ) : (
                  <>
                    <div className="h-3.5 w-full rounded-full bg-slate-200 overflow-hidden flex shadow-inner">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${pct(b!.children, ageTotal)}%` }}
                        title={`Children: ${pct(b!.children, ageTotal)}%`}
                      />
                      <div
                        className="h-full bg-indigo-500 transition-all"
                        style={{ width: `${pct(b!.youth, ageTotal)}%` }}
                        title={`Youth: ${pct(b!.youth, ageTotal)}%`}
                      />
                      <div
                        className="h-full bg-amber-500 transition-all"
                        style={{ width: `${pct(b!.adult, ageTotal)}%` }}
                        title={`Adults: ${pct(b!.adult, ageTotal)}%`}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                      <div className="rounded-lg bg-white p-2 border border-slate-100">
                        <span className="text-[10px] font-bold text-emerald-700 block truncate">
                          Children
                        </span>
                        <span className="text-base font-extrabold text-slate-900 block mt-0.5">
                          {pct(b!.children, ageTotal)}%
                        </span>
                      </div>
                      <div className="rounded-lg bg-white p-2 border border-slate-100">
                        <span className="text-[10px] font-bold text-indigo-700 block truncate">
                          Youth
                        </span>
                        <span className="text-base font-extrabold text-slate-900 block mt-0.5">
                          {pct(b!.youth, ageTotal)}%
                        </span>
                      </div>
                      <div className="rounded-lg bg-white p-2 border border-slate-100">
                        <span className="text-[10px] font-bold text-amber-700 block truncate">
                          Adults
                        </span>
                        <span className="text-base font-extrabold text-slate-900 block mt-0.5">
                          {pct(b!.adult, ageTotal)}%
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Indicators table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Impact Indicators & Progress ({filteredIndicators.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Target vs Actual verified achievements across project activities
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Project:</span>
                <select
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                >
                  <option value="All Projects">All Projects</option>
                  {(data?.projects ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Sector:</span>
                <select
                  value={selectedSector}
                  onChange={(e) => setSelectedSector(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                >
                  <option value="All Sectors">All Sectors</option>
                  {sectorOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Status:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) =>
                    setSelectedStatus(e.target.value as "All Status" | IndicatorStatus)
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st === "Pending Verification" ? "Pending in Activities" : st}
                    </option>
                  ))}
                </select>
              </div>

              {(selectedProject !== "All Projects" ||
                selectedSector !== "All Sectors" ||
                selectedStatus !== "All Status" ||
                searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProject("All Projects");
                    setSelectedSector("All Sectors");
                    setSelectedStatus("All Status");
                    setSearchQuery("");
                  }}
                  className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading indicators...
            </div>
          ) : filteredIndicators.length === 0 ? (
            <div className="p-12 text-center text-slate-500">
              <Target className="mx-auto h-8 w-8 text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700">No indicators found</p>
              <p className="text-xs text-slate-400 mt-1">
                {indicators.length === 0
                  ? "Create targets in your projects and they will appear here."
                  : "Try changing your search or filters."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3.5">Indicator</th>
                    <th className="px-6 py-3.5">Project & Sector</th>
                    <th className="px-6 py-3.5">Target</th>
                    <th className="px-6 py-3.5">Verified Actual</th>
                    <th className="px-6 py-3.5">Achievement</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredIndicators.map((ind) => {
                    const sStyle = sectorStyles[ind.sector];
                    const st = statusStyles[ind.status];

                    return (
                      <tr key={ind.id} className="hover:bg-slate-50/60 transition group">
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900 group-hover:text-blue-600 transition">
                              {ind.title}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400 mt-0.5">
                              {ind.code}
                            </span>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1 max-w-xs">
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              {ind.projectName}
                            </span>
                            <span
                              className={`inline-flex items-center w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold border ${sStyle.badge}`}
                            >
                              {ind.sector}
                            </span>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span className="font-bold text-slate-900 text-xs">
                            {num(ind.target)} {ind.unit}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span
                              className={`font-bold text-xs ${
                                ind.verifiedActual > 0 ? "text-emerald-700" : "text-slate-400"
                              }`}
                            >
                              {num(ind.verifiedActual)} {ind.unit}
                            </span>
                            {ind.pendingSubmission > 0 && (
                              <span className="text-[10px] text-amber-600 font-medium mt-0.5">
                                (+{num(ind.pendingSubmission)} pending in Activities)
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5 min-w-[120px]">
                            <div className="h-2 w-20 rounded-full bg-slate-100 overflow-hidden shrink-0">
                              <div
                                className={`h-full rounded-full ${
                                  ind.achievementPercent >= 100
                                    ? "bg-emerald-500"
                                    : ind.achievementPercent === 0
                                    ? "bg-slate-300"
                                    : "bg-blue-600"
                                }`}
                                style={{ width: `${Math.min(ind.achievementPercent, 100)}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold text-slate-900">
                              {ind.achievementPercent}%
                            </span>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${st.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => setViewingId(ind.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5 text-slate-400" />
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Project outcomes (from real verified results) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="border-b border-slate-100 pb-3 mb-4">
            <h3 className="text-base font-bold text-slate-900">Project Outcomes</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Key results achieved through verified project activities
            </p>
          </div>

          {outcomes.length === 0 ? (
            <p className="text-xs text-slate-400 italic">
              {isLoading ? "Loading..." : "No verified results yet."}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {outcomes.map((o) => (
                <div
                  key={o.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                      sectorStyles[o.sector].badge
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-900">{o.title}</h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {num(o.verifiedActual)} of {num(o.target)} {o.unit} verified (
                      {o.achievementPercent}%) · {o.projectName}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {viewingIndicator && (
        <ReadOnlyIndicatorModal
          indicator={viewingIndicator}
          onClose={() => setViewingId(null)}
        />
      )}
    </>
  );
}