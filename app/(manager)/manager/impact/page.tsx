"use client";

import { useState, useMemo, useId, type ReactNode } from "react";
import {
  Target,
  CheckCircle2,
  Users,
  TrendingUp,
  ShieldCheck,
  FolderKanban,
  FileText,
  Download,
  Search,
  RotateCcw,
  Eye,
  X,
  PieChart,
  BarChart3,
  Award,
  Sparkles,
  Coins,
  Check,
  Clock,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

/* ------------------------------------------------------------------ */
/* Types & Indicators Dataset                                         */
/* ------------------------------------------------------------------ */

export type Sector =
  | "Education"
  | "Health"
  | "Water & Sanitation"
  | "Climate & Agriculture";

export type IndicatorStatus = "Verified" | "Achieved" | "Pending Verification";

export type ImpactIndicatorRow = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  sector: Sector;
  target: number;
  verifiedActual: number; // Only verified results count
  pendingSubmission?: number; // 160 submitted by field staff but awaiting PM confirmation
  unit: string;
  achievementPercent: number; // calculated only from verifiedActual
  status: IndicatorStatus;
  lastUpdated: string;
  verifiedBy?: string;
  verifiedDate?: string;
  costPerResult: string;
  description: string;
  evidenceFiles: {
    name: string;
    type: string;
    size: string;
  }[];
};

export const PROJECTS = [
  "All Projects",
  "Rural Student Digital Literacy",
  "Community Health & Nutrition Camp",
  "Karnali Safe Drinking Water Initiative",
  "Community Climate Resilient Farming",
];

export const SECTORS: ("All Sectors" | Sector)[] = [
  "All Sectors",
  "Education",
  "Health",
  "Water & Sanitation",
  "Climate & Agriculture",
];

export const STATUSES: ("All Status" | IndicatorStatus)[] = [
  "All Status",
  "Verified",
  "Achieved",
  "Pending Verification",
];

// Initial 6 Tracked Indicators strictly matching user specifications:
// 1. Students trained: 500 target, 442 verified (88%)
// 2. Computer labs equipped: 12 target, 12 verified (100% - Achieved)
// 3. Mothers screened: 1,200 target, 1,040 verified (87%)
// 4. Households with clean water: 350 target, 362 verified (103% - Achieved)
// 5. Saplings planted: 15,000 target, 9,000 verified (60%)
// 6. Farmers trained: 300 target, 0 verified (0%), 160 pending in Activities
const initialIndicators: ImpactIndicatorRow[] = [
  {
    id: "ind-1",
    code: "IND-EDU-01",
    title: "Students trained",
    projectName: "Rural Student Digital Literacy",
    sector: "Education",
    target: 500,
    verifiedActual: 442,
    unit: "students",
    achievementPercent: 88,
    status: "Verified",
    lastUpdated: "28 Feb 2026",
    verifiedBy: "Sita Sharma (Project Manager)",
    verifiedDate: "28 Feb 2026",
    costPerResult: "NPR 1,923 / student",
    description:
      "Rural secondary students completing 40 hours of digital pedagogy, typing, spreadsheets, and basic programming.",
    evidenceFiles: [
      {
        name: "Training Attendance Ledger.pdf",
        type: "Attendance record",
        size: "1.4 MB",
      },
      {
        name: "Classroom Lab Activity Photos.zip",
        type: "Field verification photos",
        size: "4.8 MB",
      },
    ],
  },
  {
    id: "ind-2",
    code: "IND-EDU-02",
    title: "Computer labs equipped",
    projectName: "Rural Student Digital Literacy",
    sector: "Education",
    target: 12,
    verifiedActual: 12,
    unit: "labs",
    achievementPercent: 100,
    status: "Achieved",
    lastUpdated: "20 Feb 2026",
    verifiedBy: "Sita Sharma (Project Manager)",
    verifiedDate: "20 Feb 2026",
    costPerResult: "NPR 26,666 / lab",
    description:
      "Fully functional desktop workstations, local servers, and educational software packages deployed in 12 public schools.",
    evidenceFiles: [
      {
        name: "Signed Lab Handover Agreements.pdf",
        type: "Handover vouchers",
        size: "2.1 MB",
      },
      {
        name: "Equipment Inventory Asset Register.xlsx",
        type: "Hardware inventory",
        size: "640 KB",
      },
    ],
  },
  {
    id: "ind-3",
    code: "IND-HLT-01",
    title: "Mothers screened",
    projectName: "Community Health & Nutrition Camp",
    sector: "Health",
    target: 1200,
    verifiedActual: 1040,
    unit: "mothers",
    achievementPercent: 87,
    status: "Verified",
    lastUpdated: "12 Mar 2026",
    verifiedBy: "Sita Sharma (Project Manager)",
    verifiedDate: "12 Mar 2026",
    costPerResult: "NPR 432 / mother",
    description:
      "Expectant and new mothers receiving clinical health screenings, counseling, and vital nutritional supplement packs.",
    evidenceFiles: [
      {
        name: "Maternal Health Clinic Patient Register.pdf",
        type: "Clinical diagnostic register",
        size: "3.2 MB",
      },
      {
        name: "FCHV Verification Signatures.pdf",
        type: "Volunteer endorsement",
        size: "850 KB",
      },
    ],
  },
  {
    id: "ind-4",
    code: "IND-WTR-01",
    title: "Households with clean water",
    projectName: "Karnali Safe Drinking Water Initiative",
    sector: "Water & Sanitation",
    target: 350,
    verifiedActual: 362,
    unit: "households",
    achievementPercent: 103,
    status: "Achieved",
    lastUpdated: "15 Jan 2026",
    verifiedBy: "Sita Sharma (Project Manager)",
    verifiedDate: "15 Jan 2026",
    costPerResult: "NPR 4,088 / household",
    description:
      "Rural mountain households connected to community gravity-feed water points with 24/7 safe, tested drinking water.",
    evidenceFiles: [
      {
        name: "Tapstand Household Roster.pdf",
        type: "Household tapstand roster",
        size: "1.9 MB",
      },
      {
        name: "WHO Potability Lab Test Report.pdf",
        type: "Potability certificate",
        size: "1.1 MB",
      },
    ],
  },
  {
    id: "ind-5",
    code: "IND-CLM-01",
    title: "Saplings planted",
    projectName: "Community Climate Resilient Farming",
    sector: "Climate & Agriculture",
    target: 15000,
    verifiedActual: 9000,
    unit: "saplings",
    achievementPercent: 60,
    status: "Verified",
    lastUpdated: "05 Apr 2026",
    verifiedBy: "Sita Sharma (Project Manager)",
    verifiedDate: "05 Apr 2026",
    costPerResult: "NPR 86 / sapling",
    description:
      "Flood-resilient bamboo and fruit saplings planted along riverbanks and community demonstration plots.",
    evidenceFiles: [
      {
        name: "Nursery Seedling Dispatch Vouchers.pdf",
        type: "Distribution receipts",
        size: "1.5 MB",
      },
      {
        name: "GPS Geotagged Plantation Plot Map.pdf",
        type: "Riverbank geotagged survey",
        size: "2.7 MB",
      },
    ],
  },
  {
    id: "ind-6",
    code: "IND-CLM-02",
    title: "Farmers trained",
    projectName: "Community Climate Resilient Farming",
    sector: "Climate & Agriculture",
    target: 300,
    verifiedActual: 0, // 0 verified actual until confirmed by PM in Activities
    pendingSubmission: 160, // 160 submitted by field staff, pending review in Activities
    unit: "farmers",
    achievementPercent: 0, // 0% counted in verified totals
    status: "Pending Verification",
    lastUpdated: "18 Apr 2026",
    costPerResult: "Pending verification",
    description:
      "Smallholder farmers completing interactive workshop sessions on bio-fertilizer and climate-resilient farming techniques.",
    evidenceFiles: [
      {
        name: "Farmer Training Attendance Sheet (Unconfirmed).pdf",
        type: "Signed participant roster",
        size: "1.2 MB",
      },
      {
        name: "Workshop Demonstration Photos.zip",
        type: "Field photos",
        size: "3.6 MB",
      },
    ],
  },
];

const sectorStyles: Record<
  Sector,
  { badge: string; dot: string }
> = {
  Education: {
    badge: "bg-blue-50 text-blue-700 border-blue-200",
    dot: "bg-blue-600",
  },
  Health: {
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-600",
  },
  "Water & Sanitation": {
    badge: "bg-teal-50 text-teal-700 border-teal-200",
    dot: "bg-teal-600",
  },
  "Climate & Agriculture": {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-600",
  },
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
};

/* ------------------------------------------------------------------ */
/* Read-Only Impact Details Modal                                      */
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl outline-none">
        {/* Header */}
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-sm">
          {/* Key Metric Banner */}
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
                  ({indicator.verifiedActual.toLocaleString()} /{" "}
                  {indicator.target.toLocaleString()} {indicator.unit})
                </span>
              </div>
              {indicator.pendingSubmission !== undefined &&
                indicator.pendingSubmission > 0 && (
                  <span className="text-[11px] font-semibold text-amber-700 block mt-1">
                    Pending Field Submission in Activities: +
                    {indicator.pendingSubmission} {indicator.unit}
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

          {/* Progress bar */}
          <div className="flex flex-col gap-1">
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  indicator.achievementPercent >= 100
                    ? "bg-emerald-500"
                    : "bg-blue-600"
                }`}
                style={{
                  width: `${Math.min(indicator.achievementPercent, 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Details Grid */}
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
                {indicator.costPerResult}
              </span>
            </div>

            <div className="rounded-xl border border-slate-100 p-3 bg-white">
              <span className="text-slate-400 block">Verification Status</span>
              <span className="font-bold text-slate-800 mt-0.5 block">
                {indicator.verifiedBy || "Pending Review in Activities"}
              </span>
            </div>

            <div className="rounded-xl border border-slate-100 p-3 bg-white">
              <span className="text-slate-400 block">Last Recorded</span>
              <span className="font-bold text-slate-800 mt-0.5 block">
                {indicator.lastUpdated}
              </span>
            </div>
          </div>

          {/* Description */}
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Methodology & Measurement Scope
            </span>
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              {indicator.description}
            </p>
          </div>

          {/* Linked Verification Evidence */}
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
              Attached Field Evidence ({indicator.evidenceFiles.length})
            </span>
            <div className="flex flex-col gap-2">
              {indicator.evidenceFiles.map((doc, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {doc.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {doc.type} · {doc.size}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 shrink-0">
                    Document
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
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
/* Main Page Component                                                */
/* ------------------------------------------------------------------ */

export default function ImpactMonitoringPage() {
  const [selectedProject, setSelectedProject] = useState("All Projects");
  const [selectedSector, setSelectedSector] = useState<"All Sectors" | Sector>(
    "All Sectors"
  );
  const [selectedStatus, setSelectedStatus] = useState<
    "All Status" | IndicatorStatus
  >("All Status");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewingIndicator, setViewingIndicator] =
    useState<ImpactIndicatorRow | null>(null);

  // Filtered indicators
  const filteredIndicators = useMemo(() => {
    return initialIndicators.filter((item) => {
      const matchProject =
        selectedProject === "All Projects" ||
        item.projectName === selectedProject;
      const matchSector =
        selectedSector === "All Sectors" || item.sector === selectedSector;
      const matchStatus =
        selectedStatus === "All Status" || item.status === selectedStatus;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.projectName.toLowerCase().includes(q);

      return matchProject && matchSector && matchStatus && matchSearch;
    });
  }, [selectedProject, selectedSector, selectedStatus, searchQuery]);

  return (
    <>
      {/* 1. Header with ManagerTopBar */}
      <ManagerTopBar
        title="Impact & Monitoring"
        subtitle="Track verified project results, beneficiaries, and impact."
        searchPlaceholder="Search indicators, projects, sectors..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Title Row with PM Badge */}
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

          <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 shadow-xs">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">
              S
            </span>
            <div className="text-left text-xs">
              <p className="font-bold text-slate-900 leading-tight">
                Sita Sharma
              </p>
              <p className="text-[10px] text-slate-400">Project Manager</p>
            </div>
          </div>
        </div>

        {/* 1. Four Summary Cards (Aligned with unified StatCard structure) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Tracked Indicators – 6 */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Tracked Indicators
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                6
              </span>
              <span className="text-xs text-slate-400 truncate">
                Active project indicators
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Target className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Targets Achieved – 2 */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                Targets Achieved
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                2
              </span>
              <span className="text-xs text-emerald-600 font-medium truncate">
                Met or exceeded
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <Award className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Verified Achievement – 88% */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-purple-700 uppercase tracking-wide">
                Verified Achievement
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                88%
              </span>
              <span className="text-xs text-purple-600 font-medium truncate" title="Average of 5 verified indicators (excluding pending)">
                Average of verified indicators (excl. pending)
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
              <TrendingUp className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Cost per Beneficiary – NPR 2,000 */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-amber-700 uppercase tracking-wide">
                Cost per Beneficiary
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                NPR 2,000
              </span>
              <span className="text-xs text-amber-600 font-medium truncate" title="Formula: Approved Expenses ÷ Unique Verified Beneficiaries">
                Approved Expenses ÷ Unique Beneficiaries
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <Coins className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* 2. Beneficiary Overview Section (Kept as in existing UI) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="border-b border-slate-100 pb-4 mb-5">
            <h3 className="text-base font-bold text-slate-900">
              Beneficiary Overview
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified beneficiaries reached across projects
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Total Beneficiaries Reached – 15,420 */}
            <div className="flex flex-col justify-between rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50/60 to-indigo-50/40 p-5">
              <div>
                <span className="text-xs font-bold text-blue-900 uppercase tracking-wide">
                  Total Beneficiaries Reached
                </span>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    15,420
                  </span>
                  <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Verified
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-600 mt-2">
                  Unique verified beneficiaries (deduplicated across activities)
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-blue-200/60 text-[11px] text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                Deduplicated from signed attendance rosters and clinic registers to prevent double-counting.
              </div>
            </div>

            {/* Gender Distribution */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-5 flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wide block mb-3">
                  Gender Distribution
                </span>

                <div className="h-3.5 w-full rounded-full bg-slate-200 overflow-hidden flex shadow-inner">
                  <div
                    className="h-full bg-rose-500 transition-all"
                    style={{ width: "58.4%" }}
                    title="Women & Girls: 58.4%"
                  />
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: "41.6%" }}
                    title="Men & Boys: 41.6%"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="rounded-lg bg-white p-2.5 border border-slate-100">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                      Women & Girls
                    </div>
                    <span className="text-lg font-extrabold text-slate-900 block mt-1">
                      58.4%
                    </span>
                    <span className="text-[11px] text-slate-400">
                      9,005 reached
                    </span>
                  </div>

                  <div className="rounded-lg bg-white p-2.5 border border-slate-100">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                      <span className="h-2 w-2 rounded-full bg-blue-600" />
                      Men & Boys
                    </div>
                    <span className="text-lg font-extrabold text-slate-900 block mt-1">
                      41.6%
                    </span>
                    <span className="text-[11px] text-slate-400">
                      6,415 reached
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Age Distribution */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-5 flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wide block mb-3">
                  Age Groups
                </span>

                <div className="h-3.5 w-full rounded-full bg-slate-200 overflow-hidden flex shadow-inner">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: "35%" }}
                    title="Children (0–14): 35%"
                  />
                  <div
                    className="h-full bg-indigo-500 transition-all"
                    style={{ width: "42%" }}
                    title="Youth (15–24): 42%"
                  />
                  <div
                    className="h-full bg-amber-500 transition-all"
                    style={{ width: "23%" }}
                    title="Adults (25+): 23%"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  <div className="rounded-lg bg-white p-2 border border-slate-100">
                    <span className="text-[10px] font-bold text-emerald-700 block truncate">
                      Children (0–14)
                    </span>
                    <span className="text-base font-extrabold text-slate-900 block mt-0.5">
                      35%
                    </span>
                  </div>

                  <div className="rounded-lg bg-white p-2 border border-slate-100">
                    <span className="text-[10px] font-bold text-indigo-700 block truncate">
                      Youth (15–24)
                    </span>
                    <span className="text-base font-extrabold text-slate-900 block mt-0.5">
                      42%
                    </span>
                  </div>

                  <div className="rounded-lg bg-white p-2 border border-slate-100">
                    <span className="text-[10px] font-bold text-amber-700 block truncate">
                      Adults (25+)
                    </span>
                    <span className="text-base font-extrabold text-slate-900 block mt-0.5">
                      23%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Impact Indicators & Progress Table (From Target vs Actual verified data) */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          {/* Table Header & Filters */}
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
              {/* Project Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Project:
                </span>
                <select
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                >
                  {PROJECTS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sector Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Sector:
                </span>
                <select
                  value={selectedSector}
                  onChange={(e) =>
                    setSelectedSector(e.target.value as "All Sectors" | Sector)
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                >
                  {SECTORS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Status:
                </span>
                <select
                  value={selectedStatus}
                  onChange={(e) =>
                    setSelectedStatus(
                      e.target.value as "All Status" | IndicatorStatus
                    )
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st === "Pending Verification"
                        ? "Pending in Activities"
                        : st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Reset */}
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

          {/* Table */}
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
                    <tr
                      key={ind.id}
                      className="hover:bg-slate-50/60 transition group"
                    >
                      {/* 1. Indicator */}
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

                      {/* 2. Project & Sector */}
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

                      {/* 3. Target */}
                      <td className="px-6 py-4">
                        <span className="font-bold text-slate-900 text-xs">
                          {ind.target.toLocaleString()} {ind.unit}
                        </span>
                      </td>

                      {/* 4. Verified Actual */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span
                            className={`font-bold text-xs ${
                              ind.verifiedActual > 0
                                ? "text-emerald-700"
                                : "text-slate-400"
                            }`}
                          >
                            {ind.verifiedActual.toLocaleString()} {ind.unit}
                          </span>
                          {ind.pendingSubmission !== undefined &&
                            ind.pendingSubmission > 0 && (
                              <span className="text-[10px] text-amber-600 font-medium mt-0.5">
                                (+{ind.pendingSubmission} pending in
                                Activities)
                              </span>
                            )}
                        </div>
                      </td>

                      {/* 5. Achievement % */}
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
                              style={{
                                width: `${Math.min(
                                  ind.achievementPercent,
                                  100
                                )}%`,
                              }}
                            />
                          </div>
                          <span className="text-xs font-bold text-slate-900">
                            {ind.achievementPercent}%
                          </span>
                        </div>
                      </td>

                      {/* 6. Status */}
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${st.badge}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${st.dot}`}
                          />
                          {st.label}
                        </span>
                      </td>

                      {/* 7. Action: View Details (Read-only modal) */}
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setViewingIndicator(ind)}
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
        </div>

        {/* 4. Project Outcomes Summary Section */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="border-b border-slate-100 pb-3 mb-4">
            <h3 className="text-base font-bold text-slate-900">
              Project Outcomes
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Key results achieved through verified project activities
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                <Check className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Digital Pedagogy & Skills
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Students improved digital skills across 12 participating rural
                  public secondary schools.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
                <Check className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Clean Drinking Water Access
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Households gained access to clean drinking water through
                  gravity-flow schemes.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
                <Check className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Maternal Health Screenings
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Mothers received health screening and vital nutritional
                  supplement support in remote ward camps.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <Check className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Climate Resilient Agriculture
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Farmers received climate-resilient farming training and
                  riverbank bio-engineering saplings.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Read-Only Impact Details Modal */}
      {viewingIndicator && (
        <ReadOnlyIndicatorModal
          indicator={viewingIndicator}
          onClose={() => setViewingIndicator(null)}
        />
      )}
    </>
  );
}
