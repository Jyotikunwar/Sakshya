"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  Target,
  CheckCircle2,
  Clock,
  Plus,
  Eye,
  X,
  Check,
  FolderKanban,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  ImageIcon,
  Maximize2,
  Layers,
  BarChart3,
  Award,
  Coins,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import { isAct3Confirmed, setAct3Confirmed } from "@/lib/unified-evidence";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

// A target is either still in progress or has reached 100%.
// "Pending Review" is not stored: it is worked out from staff updates.
export type TargetStatus = "In progress" | "Achieved";
export type ShownStatus = "In progress" | "Pending Review" | "Achieved";
export type TargetLevel = "Output" | "Outcome";

export type EvidencePhoto = {
  id: string;
  title: string;
  url: string;
  caption: string;
  timestamp: string;
  location?: string;
};

export type StaffUpdate = {
  id: string;
  targetId: string;
  indicatorTitle: string;
  staffName: string;
  projectName: string;
  submittedActual: number;
  unit: string;
  evidenceName: string;
  evidencePhotos: EvidencePhoto[];
  submittedDate: string;
  status: "Pending Review" | "Needs Correction";
  rejectionReason?: string;
};

export type TargetItem = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  level: TargetLevel;
  weight: number; // % of the project's overall progress
  target: number;
  actual: number; // approved actual only
  unit: string;
  status: TargetStatus;
  deadline: string;
  assignedStaff: string;
  description: string;
  evidencePhotos?: EvidencePhoto[];
};

/* ------------------------------------------------------------------ */
/* Settings and sample data (real values will come from the database)  */
/* ------------------------------------------------------------------ */

const CURRENT_USER = "Sita Sharma"; // the logged-in Project Manager
const TODAY = "2026-11-27"; // fixed reference date so sample numbers stay stable

const PROJECTS = [
  "Rural Student Digital Literacy",
  "Community Health & Nutrition Camp",
  "Karnali Safe Drinking Water Initiative",
  "Community Climate Resilient Farming",
];

const PROJECT_SECTORS: Record<string, string> = {
  "Rural Student Digital Literacy": "Education & Tech",
  "Community Health & Nutrition Camp": "Health & Nutrition",
  "Karnali Safe Drinking Water Initiative": "WASH (Clean Water)",
  "Community Climate Resilient Farming": "Climate & Agriculture",
};

// spent = approved expenses. mainTargetId = the target used for cost per result.
const PROJECT_INFO: Record<
  string,
  { spent: number; mainTargetId: string; start: string; end: string }
> = {
  "Rural Student Digital Literacy": { spent: 850000, mainTargetId: "t-1", start: "2026-01-15", end: "2026-12-15" },
  "Community Health & Nutrition Camp": { spent: 450000, mainTargetId: "t-5", start: "2026-02-01", end: "2026-11-30" },
  "Karnali Safe Drinking Water Initiative": { spent: 1100000, mainTargetId: "t-9", start: "2026-03-01", end: "2027-02-28" },
  "Community Climate Resilient Farming": { spent: 520000, mainTargetId: "t-11", start: "2026-03-01", end: "2027-02-28" },
};

// Staff only. The Project Manager approves updates and never submits them.
const STAFF_LIST = [
  "Ramesh Thapa",
  "Dr. Bishal Adhikari",
  "Dipendra Shahi",
  "Sunita Chaudhary",
  "Pooja Gurung",
];

const rejectionPresets = [
  "Evidence photo is unclear or does not match the reported number.",
  "Attendance sheet or inspection report is missing.",
  "The reported number is higher than what the evidence shows.",
  "Photo has no date or location.",
];

const initialTargets: TargetItem[] = [
  // 1. Rural Student Digital Literacy (weights add up to 100%)
  {
    id: "t-1",
    code: "TGT-01",
    title: "Students Trained",
    projectName: "Rural Student Digital Literacy",
    level: "Output",
    weight: 40,
    target: 500,
    actual: 442,
    unit: "students",
    status: "In progress",
    deadline: "30 Jun 2026",
    assignedStaff: "Ramesh Thapa",
    description:
      "Rural students completing practical computer and office productivity modules. (+50 students submitted by Ramesh Thapa, waiting for PM approval).",
    evidencePhotos: [
      {
        id: "p-edu-1",
        title: "Computer Lab Practice Session",
        url: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=900&q=80",
        caption: "Students practicing typing and software modules in Nuwakot lab.",
        timestamp: "24 Feb 2026 · Nuwakot Secondary School",
        location: "Bidur, Nuwakot",
      },
    ],
  },
  {
    id: "t-2",
    code: "TGT-02",
    title: "Schools Equipped",
    projectName: "Rural Student Digital Literacy",
    level: "Output",
    weight: 20,
    target: 12,
    actual: 10,
    unit: "schools",
    status: "In progress",
    deadline: "28 Feb 2026",
    assignedStaff: "Ramesh Thapa",
    description: "Desktop computers and local educational software servers deployed across schools.",
    evidencePhotos: [
      {
        id: "p-edu-2",
        title: "School Lab Server Setup",
        url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
        caption: "Delivered 10 desktop terminals and local server rack.",
        timestamp: "18 Feb 2026 · Trishuli High School",
        location: "Trishuli, Nuwakot",
      },
    ],
  },
  {
    id: "t-3",
    code: "TGT-03",
    title: "Training Sessions",
    projectName: "Rural Student Digital Literacy",
    level: "Output",
    weight: 20,
    target: 20,
    actual: 17,
    unit: "sessions",
    status: "In progress",
    deadline: "15 May 2026",
    assignedStaff: "Ramesh Thapa",
    description: "Pedagogy and computer lab practical training sessions delivered.",
  },
  {
    id: "t-4",
    code: "TGT-04",
    title: "Teachers Certified",
    projectName: "Rural Student Digital Literacy",
    level: "Output",
    weight: 20,
    target: 36,
    actual: 36,
    unit: "teachers",
    status: "Achieved",
    deadline: "15 Mar 2026",
    assignedStaff: "Ramesh Thapa",
    description: "Local school teachers certified to teach computer curricula on their own.",
  },

  // 2. Community Health & Nutrition Camp (100%)
  {
    id: "t-5",
    code: "TGT-05",
    title: "Mothers Screened",
    projectName: "Community Health & Nutrition Camp",
    level: "Output",
    weight: 50,
    target: 1200,
    actual: 1040,
    unit: "mothers",
    status: "In progress",
    deadline: "31 Jul 2026",
    assignedStaff: "Dr. Bishal Adhikari",
    description: "Clinical vital screening and maternal health checkups for expectant mothers.",
    evidencePhotos: [
      {
        id: "p-health-1",
        title: "Maternal Health Checkup Camp",
        url: "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=900&q=80",
        caption: "Expectant mothers screening and counseling session conducted by the health team.",
        timestamp: "20 Feb 2026 · Dhading Rural Clinic",
        location: "Benighat, Dhading",
      },
    ],
  },
  {
    id: "t-6",
    code: "TGT-06",
    title: "Infants Receiving Nutrition Supplements",
    projectName: "Community Health & Nutrition Camp",
    level: "Output",
    weight: 30,
    target: 800,
    actual: 760,
    unit: "infants",
    status: "In progress",
    deadline: "31 Jul 2026",
    assignedStaff: "Dr. Bishal Adhikari",
    description: "Micronutrient powder and fortified dietary supplements distributed.",
  },
  {
    id: "t-7",
    code: "TGT-07",
    title: "Community Health Volunteers Trained",
    projectName: "Community Health & Nutrition Camp",
    level: "Output",
    weight: 20,
    target: 40,
    actual: 40,
    unit: "volunteers",
    status: "Achieved",
    deadline: "15 Feb 2026",
    assignedStaff: "Pooja Gurung",
    description: "Female community health volunteers trained on screening protocols and referrals.",
  },

  // 3. Karnali Safe Drinking Water Initiative (100%)
  {
    id: "t-8",
    code: "TGT-08",
    title: "Water Tap-Stands Constructed",
    projectName: "Karnali Safe Drinking Water Initiative",
    level: "Output",
    weight: 40,
    target: 24,
    actual: 16,
    unit: "tap-stands",
    status: "In progress",
    deadline: "30 May 2026",
    assignedStaff: "Dipendra Shahi",
    description:
      "Durable public concrete gravity tap-stands built in village squares. (+4 tap-stands submitted by Dipendra Shahi, waiting for PM approval).",
    evidencePhotos: [
      {
        id: "p-water-1",
        title: "Completed Gravity Tap-Stand",
        url: "https://images.unsplash.com/photo-1541888946425-d0fbb18615f8?auto=format&fit=crop&w=900&q=80",
        caption: "Public concrete gravity tap-stand in village square with tested spring line.",
        timestamp: "Yesterday · Birendranagar Ward 4",
        location: "Surkhet, Karnali",
      },
    ],
  },
  {
    id: "t-9",
    code: "TGT-09",
    title: "Clean Water Household Connections",
    projectName: "Karnali Safe Drinking Water Initiative",
    level: "Output",
    weight: 40,
    target: 350,
    actual: 310,
    unit: "households",
    status: "In progress",
    deadline: "30 Jun 2026",
    assignedStaff: "Dipendra Shahi",
    description: "Household pipe connections delivering clean drinking water to mountain homes.",
  },
  {
    id: "t-10",
    code: "TGT-10",
    title: "Water User Committees Active",
    projectName: "Karnali Safe Drinking Water Initiative",
    level: "Outcome",
    weight: 20,
    target: 8,
    actual: 6,
    unit: "committees",
    status: "In progress",
    deadline: "15 Jun 2026",
    assignedStaff: "Dipendra Shahi",
    description: "Village water user committees that are still collecting maintenance fees (a lasting change, so an outcome).",
  },

  // 4. Community Climate Resilient Farming (weights add up to 90%, so a warning shows)
  {
    id: "t-11",
    code: "TGT-11",
    title: "Farmers Trained in Composting",
    projectName: "Community Climate Resilient Farming",
    level: "Output",
    weight: 60,
    target: 300,
    actual: 120,
    unit: "farmers",
    status: "In progress",
    deadline: "30 Jun 2026",
    assignedStaff: "Sunita Chaudhary",
    description:
      "Smallholder farmers completing organic bio-fertilizer field training. (+40 farmers submitted by Sunita Chaudhary, waiting for PM approval).",
    evidencePhotos: [
      {
        id: "p-farm-1",
        title: "Organic Composting Training",
        url: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=900&q=80",
        caption: "Farmer cooperative practical compost pit demonstration.",
        timestamp: "2 days ago · Kailali Agriculture Center",
        location: "Dhangadhi, Kailali",
      },
    ],
  },
  {
    id: "t-12",
    code: "TGT-12",
    title: "Saplings Planted along Riverbanks",
    projectName: "Community Climate Resilient Farming",
    level: "Output",
    weight: 30,
    target: 15000,
    actual: 9000,
    unit: "saplings",
    status: "In progress",
    deadline: "30 Nov 2026",
    assignedStaff: "Sunita Chaudhary",
    description: "Riverbank stabilization bamboo and fodder seedlings planted with cooperatives.",
  },
];

const initialStaffUpdates: StaffUpdate[] = [
  {
    id: "up-1",
    targetId: "t-1",
    indicatorTitle: "Students Trained",
    staffName: "Ramesh Thapa",
    projectName: "Rural Student Digital Literacy",
    submittedActual: 50,
    unit: "students",
    evidenceName: "Training report & 2 Field Photos",
    evidencePhotos: [
      {
        id: "ev-1a",
        title: "Hands-on Lab Session Photo",
        url: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=900&q=80",
        caption: "24 Grade-8 students attending practical digital literacy training in the computer lab.",
        timestamp: "Today at 10:15 AM",
        location: "Nuwakot Secondary School, Lab 2",
      },
      {
        id: "ev-1b",
        title: "Signed Student Attendance Sheet",
        url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
        caption: "Attendance roll with school principal stamp and teacher signature.",
        timestamp: "Today at 10:25 AM",
        location: "Principal Office, Nuwakot",
      },
    ],
    submittedDate: "Today at 10:30 AM",
    status: "Pending Review",
  },
  {
    id: "up-2",
    targetId: "t-8",
    indicatorTitle: "Water Tap-Stands",
    staffName: "Dipendra Shahi",
    projectName: "Karnali Safe Drinking Water Initiative",
    submittedActual: 4,
    unit: "tap-stands",
    evidenceName: "Inspection certificate & Site Photos",
    evidencePhotos: [
      {
        id: "ev-2a",
        title: "Completed Public Gravity Tap-Stand",
        url: "https://images.unsplash.com/photo-1541888946425-d0fbb18615f8?auto=format&fit=crop&w=900&q=80",
        caption: "Newly built concrete public tap-stand with running spring water.",
        timestamp: "Yesterday at 3:45 PM",
        location: "Birendranagar Ward-4, Surkhet",
      },
      {
        id: "ev-2b",
        title: "Water Flow & Quality Inspection Sheet",
        url: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=80",
        caption: "Water flow rate and turbidity inspection signed by a community technician.",
        timestamp: "Yesterday at 4:10 PM",
        location: "Karnali WASH Field Unit",
      },
    ],
    submittedDate: "Yesterday at 4:15 PM",
    status: "Pending Review",
  },
  {
    id: "up-3",
    targetId: "t-11",
    indicatorTitle: "Farmers Trained",
    staffName: "Sunita Chaudhary",
    projectName: "Community Climate Resilient Farming",
    submittedActual: 40,
    unit: "farmers",
    evidenceName: "Workshop roll & Field Activity Photos",
    evidencePhotos: [
      {
        id: "ev-3a",
        title: "Organic Composting Field Practice",
        url: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=900&q=80",
        caption: "Farmers cooperative group preparing organic bio-fertilizer and compost beds.",
        timestamp: "2 days ago at 11:20 AM",
        location: "Kailali Agricultural Cooperative Center",
      },
      {
        id: "ev-3b",
        title: "Signed Farmer Attendance Register",
        url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
        caption: "40 smallholder farmers' attendance list signed by the cooperative coordinator.",
        timestamp: "2 days ago at 1:15 PM",
        location: "Dhangadhi, Kailali",
      },
    ],
    submittedDate: "2 days ago",
    status: "Pending Review",
  },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";
const labelCls = "text-xs font-bold text-slate-700 uppercase tracking-wide";

// NPR in lakh/crore format, for example NPR 1,923
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;
const round1 = (n: number) => Math.round(n * 10) / 10;
const singular = (unit: string) => (unit.endsWith("s") ? unit.slice(0, -1) : unit);
const shortName = (name: string) =>
  name.replace("Community ", "").replace(" Initiative", "");

// Dates are shown in AD for now. Bikram Sambat (BS) will be added with a date library.
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function rawPercent(t: TargetItem) {
  return t.target > 0 ? round1((t.actual / t.target) * 100) : 0;
}

// Overall progress = weighted average of each target's achievement, capped at 100% per target.
function overallProgress(list: TargetItem[]) {
  const totalWeight = list.reduce((s, t) => s + t.weight, 0);
  if (totalWeight === 0) return 0;
  const sum = list.reduce(
    (s, t) => s + t.weight * Math.min(t.target > 0 ? t.actual / t.target : 0, 1),
    0
  );
  return round1((sum / totalWeight) * 100);
}

// How much of the project time has passed (informational only, not an alert).
function expectedPct(start: string, end: string) {
  const s = Date.parse(start);
  const e = Date.parse(end);
  const t = Date.parse(TODAY);
  if (!(e > s)) return 0;
  return Math.round(Math.max(0, Math.min(1, (t - s) / (e - s))) * 100);
}

function statusOf(t: TargetItem, pending: Map<string, StaffUpdate>): ShownStatus {
  if (t.status === "Achieved") return "Achieved";
  return pending.has(t.id) ? "Pending Review" : "In progress";
}

const statusStyle: Record<ShownStatus, string> = {
  Achieved: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  "Pending Review": "bg-amber-50 text-amber-700 border border-amber-200",
  "In progress": "bg-blue-50 text-blue-700 border border-blue-200",
};

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Modal({
  title,
  subtitle,
  onClose,
  maxWidth = "max-w-lg",
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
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
    const items = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
    ).filter((el) => !el.hasAttribute("disabled"));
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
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
        className={`flex max-h-[92vh] w-full ${maxWidth} flex-col rounded-2xl bg-white shadow-2xl outline-none`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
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
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EvidenceImage({ photo, className }: { photo: EvidencePhoto; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={photo.url} alt={photo.title} className={className} loading="lazy" />;
}

function PhotoCard({
  photo,
  onOpen,
  tall = false,
}: {
  photo: EvidencePhoto;
  onOpen: (p: EvidencePhoto) => void;
  tall?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(photo)}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-2xs transition hover:border-blue-400 hover:shadow-xs cursor-pointer"
    >
      <div className={`relative w-full overflow-hidden bg-slate-100 ${tall ? "h-32" : "h-24"}`}>
        <EvidenceImage
          photo={photo}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 flex items-center justify-center gap-1 bg-slate-900/30 text-[11px] font-bold text-white opacity-0 transition group-hover:opacity-100">
          <Maximize2 className="h-3.5 w-3.5" />
          Preview
        </div>
      </div>
      <div className="flex flex-col p-2">
        <span className="truncate text-[11px] font-bold text-slate-900">{photo.title}</span>
        <span className="truncate text-[10px] text-slate-400">{photo.timestamp}</span>
        <span className="truncate text-[10px] text-slate-500">
          {photo.location ? `Location: ${photo.location}` : "No location recorded"}
        </span>
      </div>
    </button>
  );
}

function StatusBadge({ status }: { status: ShownStatus }) {
  return (
    <span className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold ${statusStyle[status]}`}>
      {status}
    </span>
  );
}

function LevelBadge({ level }: { level: TargetLevel }) {
  return (
    <span
      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${
        level === "Outcome"
          ? "border-violet-200 bg-violet-50 text-violet-700"
          : "border-slate-200 bg-slate-50 text-slate-600"
      }`}
    >
      {level}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  note,
  icon,
  tone,
  labelTone,
}: {
  label: string;
  value: number;
  note: string;
  icon: ReactNode;
  tone: string;
  labelTone: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
      <div className="flex min-w-0 flex-col gap-1">
        <span className={`text-xs font-semibold uppercase tracking-wide ${labelTone}`}>{label}</span>
        <span className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{value}</span>
        <span className="truncate text-xs text-slate-400">{note}</span>
      </div>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${tone}`}>
        {icon}
      </span>
    </div>
  );
}

type ChartRow = {
  key: string;
  label: string;
  sub: string;
  percent: number; // capped at 100 for the bar
  raw: number; // real percent, can be above 100
  expected?: number;
  caption: string;
  lines: string[];
  right: string;
  onClick: () => void;
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function TargetVsActualPage() {
  const [targets, setTargets] = useState<TargetItem[]>(initialTargets);
  const [staffUpdates, setStaffUpdates] = useState<StaffUpdate[]>(initialStaffUpdates);

  const [selectedProject, setSelectedProject] = useState("All Projects");
  const [selectedStatus, setSelectedStatus] = useState<"All Status" | ShownStatus>("All Status");
  const [chartView, setChartView] = useState<"column" | "horizontal">("column");

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [reviewingUpdate, setReviewingUpdate] = useState<StaffUpdate | null>(null);
  const [reviewError, setReviewError] = useState("");
  const [rejectingUpdate, setRejectingUpdate] = useState<StaffUpdate | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [viewingTarget, setViewingTarget] = useState<TargetItem | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<EvidencePhoto | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "warn";
    title: string;
    message: string;
  } | null>(null);

  // New target form
  const [newTitle, setNewTitle] = useState("");
  const [newProject, setNewProject] = useState(PROJECTS[0]);
  const [newLevel, setNewLevel] = useState<TargetLevel>("Output");
  const [newTargetVal, setNewTargetVal] = useState("");
  const [newUnit, setNewUnit] = useState("students");
  const [newWeight, setNewWeight] = useState("");
  const [newStaff, setNewStaff] = useState(STAFF_LIST[0]);
  const [newDeadline, setNewDeadline] = useState("2026-12-31");
  const [formError, setFormError] = useState("");

  // If ACT-03 (Students Trained) was approved on the Activities page, reflect it here.
  useEffect(() => {
    if (isAct3Confirmed()) {
      setTargets((prev) =>
        prev.map((t) => (t.id === "t-1" ? { ...t, actual: 492, status: "In progress" as const } : t))
      );
      setStaffUpdates((prev) => prev.filter((u) => u.id !== "up-1"));
    }
  }, []);

  // Staff updates waiting for approval, one per target
  const pendingByTarget = useMemo(() => {
    const map = new Map<string, StaffUpdate>();
    staffUpdates.forEach((u) => {
      if (u.status === "Pending Review" && !map.has(u.targetId)) map.set(u.targetId, u);
    });
    return map;
  }, [staffUpdates]);

  // Summary numbers (follow the project filter)
  const scopeTargets = useMemo(
    () =>
      selectedProject === "All Projects"
        ? targets
        : targets.filter((t) => t.projectName === selectedProject),
    [targets, selectedProject]
  );
  const scopeUpdates = useMemo(
    () =>
      selectedProject === "All Projects"
        ? staffUpdates
        : staffUpdates.filter((u) => u.projectName === selectedProject),
    [staffUpdates, selectedProject]
  );
  const pendingUpdates = scopeUpdates.filter((u) => u.status === "Pending Review");
  const correctionUpdates = scopeUpdates.filter((u) => u.status === "Needs Correction");

  const totalTargetsCount = scopeTargets.length;
  const achievedCount = scopeTargets.filter((t) => t.status === "Achieved").length;
  const inProgressCount = totalTargetsCount - achievedCount;
  const pendingCount = pendingUpdates.length;

  // Per-project summary
  const projectSummaries = useMemo(() => {
    return PROJECTS.map((proj) => {
      const all = targets.filter((t) => t.projectName === proj);
      const info = PROJECT_INFO[proj];
      const main = all.find((t) => t.id === info.mainTargetId);
      const weightTotal = all.reduce((s, t) => s + t.weight, 0);
      return {
        projectName: proj,
        sector: PROJECT_SECTORS[proj] ?? "Development",
        allTargets: all,
        shownTargets: all.filter(
          (t) => selectedStatus === "All Status" || statusOf(t, pendingByTarget) === selectedStatus
        ),
        totalTargets: all.length,
        achievedTargets: all.filter((t) => t.status === "Achieved").length,
        overall: overallProgress(all),
        weightTotal,
        expected: expectedPct(info.start, info.end),
        spent: info.spent,
        costPerResult: main && main.actual > 0 ? Math.round(info.spent / main.actual) : null,
        costUnit: main ? singular(main.unit) : "result",
        mainTitle: main?.title ?? "",
      };
    });
  }, [targets, selectedStatus, pendingByTarget]);

  // Rows for the chart (projects when "All", targets when one project is chosen)
  const chartRows: ChartRow[] =
    selectedProject === "All Projects"
      ? projectSummaries.map((p) => ({
          key: p.projectName,
          label: shortName(p.projectName),
          sub: p.sector,
          percent: Math.min(p.overall, 100),
          raw: p.overall,
          expected: p.expected,
          caption: `${p.totalTargets} Targets · ${p.overall}%`,
          lines: [
            p.projectName,
            `${p.overall}% overall approved progress`,
            `${p.totalTargets} targets (${p.achievedTargets} achieved)`,
            `Time passed: ${p.expected}%`,
            p.costPerResult !== null
              ? `${npr(p.costPerResult)} per ${p.costUnit}`
              : "No approved result yet",
          ],
          right:
            p.costPerResult !== null
              ? `${npr(p.costPerResult)} per ${p.costUnit}`
              : "No approved result yet",
          onClick: () => setSelectedProject(p.projectName),
        }))
      : targets
          .filter((t) => t.projectName === selectedProject)
          .map((t) => {
            const raw = rawPercent(t);
            const pending = pendingByTarget.get(t.id);
            return {
              key: t.id,
              label: t.title,
              sub: t.assignedStaff,
              percent: Math.min(raw, 100),
              raw,
              caption: `${t.actual.toLocaleString()} / ${t.target.toLocaleString()} ${t.unit}`,
              lines: [
                t.title,
                `${raw}% approved actual`,
                `Target ${t.target.toLocaleString()} · Approved ${t.actual.toLocaleString()} ${t.unit}`,
                `${t.level} · weight ${t.weight}%`,
                ...(pending
                  ? [`+${pending.submittedActual} ${t.unit} waiting for PM approval`]
                  : []),
              ],
              right: `Target ${t.target.toLocaleString()} ${t.unit} · Approved ${t.actual.toLocaleString()} ${t.unit} (${raw}%)`,
              onClick: () => setViewingTarget(t),
            };
          });

  // Add target
  function weightUsed(project: string) {
    return targets.filter((t) => t.projectName === project).reduce((s, t) => s + t.weight, 0);
  }
  const weightLeft = Math.max(0, 100 - weightUsed(newProject));

  function openAddModal() {
    if (selectedProject !== "All Projects") setNewProject(selectedProject);
    setFormError("");
    setIsAddModalOpen(true);
  }

  function handleSaveNewTarget(e: FormEvent) {
    e.preventDefault();
    const value = Number(newTargetVal);
    const weight = Number(newWeight);
    if (!newTitle.trim()) return setFormError("Target title is required.");
    if (!(value > 0)) return setFormError("Target value must be greater than 0.");
    if (!Number.isInteger(weight) || weight < 1 || weight > 100) {
      return setFormError("Weight must be a whole number from 1 to 100.");
    }
    if (weight > weightLeft) {
      return setFormError(
        `Weights in this project add up to ${weightUsed(newProject)}% already. Only ${weightLeft}% is left, so this weight is too high.`
      );
    }
    if (!newDeadline) return setFormError("Deadline is required.");

    const nextNumber =
      Math.max(0, ...targets.map((t) => Number(t.code.replace("TGT-", "")) || 0)) + 1;

    const created: TargetItem = {
      id: `t-${Date.now()}`,
      code: `TGT-${String(nextNumber).padStart(2, "0")}`,
      title: newTitle.trim(),
      projectName: newProject,
      level: newLevel,
      weight,
      target: value,
      actual: 0,
      unit: newUnit.trim() || "units",
      status: "In progress",
      deadline: fmtDate(newDeadline),
      assignedStaff: newStaff,
      description: "Planned target added by the Project Manager.",
    };

    setTargets((prev) => [created, ...prev]);
    setIsAddModalOpen(false);
    setNewTitle("");
    setNewTargetVal("");
    setNewWeight("");
    setFormError("");
    setNotice({
      type: "success",
      title: `${created.code} added`,
      message: `${created.title} (${created.level}, weight ${weight}%) was added to ${created.projectName}. It is recorded in the Audit Log.`,
    });
  }

  // Review, approve, reject
  function openReview(update: StaffUpdate) {
    setReviewError("");
    setReviewingUpdate(update);
  }

  function handleApproveUpdate(update: StaffUpdate) {
    // The person who submitted an update must never approve it.
    if (update.staffName === CURRENT_USER) {
      setReviewError("You submitted this update yourself, so another person must approve it.");
      return;
    }
    const target = targets.find((t) => t.id === update.targetId);
    if (!target) return;

    const previous = target.actual;
    const updated = previous + update.submittedActual;

    setTargets((prev) =>
      prev.map((t) =>
        t.id === update.targetId
          ? {
              ...t,
              actual: updated,
              status: updated >= t.target ? "Achieved" : "In progress",
              evidencePhotos: [...(t.evidencePhotos ?? []), ...update.evidencePhotos],
            }
          : t
      )
    );

    if (update.targetId === "t-1") setAct3Confirmed(true);

    setStaffUpdates((prev) => prev.filter((u) => u.id !== update.id));
    setReviewingUpdate(null);
    setNotice({
      type: "success",
      title: `Approved: +${update.submittedActual} ${update.unit}`,
      message: `${target.title} went from ${previous.toLocaleString()} to ${updated.toLocaleString()} ${update.unit} (${round1(
        (updated / target.target) * 100
      )}% of target). The graph, overall progress and cost per result now include it. The approval is recorded in the Audit Log.`,
    });
  }

  function openReject(update: StaffUpdate) {
    setReviewingUpdate(null);
    setRejectingUpdate(update);
    setRejectReason("");
    setRejectError("");
  }

  function confirmReject() {
    if (!rejectingUpdate) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setRejectError("A reason is required so the staff member knows what to fix.");
      return;
    }
    const target = rejectingUpdate;
    setStaffUpdates((prev) =>
      prev.map((u) =>
        u.id === target.id ? { ...u, status: "Needs Correction", rejectionReason: reason } : u
      )
    );
    setRejectingUpdate(null);
    setNotice({
      type: "warn",
      title: "Update sent back for correction",
      message: `${target.staffName} will see your reason and can submit a corrected update. It is not added to the actual.`,
    });
  }

  /* ---------------- Derived values for modals ---------------- */

  const reviewTarget = reviewingUpdate
    ? targets.find((t) => t.id === reviewingUpdate.targetId)
    : undefined;
  const reviewAfter =
    reviewingUpdate && reviewTarget ? reviewTarget.actual + reviewingUpdate.submittedActual : 0;
  const reviewAfterPct =
    reviewTarget && reviewTarget.target > 0 ? round1((reviewAfter / reviewTarget.target) * 100) : 0;
  const reviewIsOwn = reviewingUpdate?.staffName === CURRENT_USER;
  const reviewMissingLocation = reviewingUpdate
    ? reviewingUpdate.evidencePhotos.filter((p) => !p.location).length
    : 0;

  const detailPending = viewingTarget ? pendingByTarget.get(viewingTarget.id) : undefined;
  const detailProject = viewingTarget
    ? projectSummaries.find((p) => p.projectName === viewingTarget.projectName)
    : undefined;

  return (
    <>
      <ManagerTopBar
        title="Target vs Actual"
        subtitle="Track targets, staff updates and approved results."
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Notice banner */}
        {notice && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-xs shadow-xs animate-in fade-in duration-300 ${
              notice.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${
                  notice.type === "success" ? "bg-emerald-600" : "bg-amber-600"
                }`}
              >
                {notice.type === "success" ? (
                  <Check className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </div>
              <div>
                <p className="text-sm font-bold">{notice.title}</p>
                <p className="mt-0.5 opacity-90">{notice.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
              className="cursor-pointer rounded-lg p-1.5 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Filters and Add Target */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="project-filter" className="text-xs font-semibold text-slate-500">
                Project:
              </label>
              <select
                id="project-filter"
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="cursor-pointer rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="All Projects">All Projects</option>
                {PROJECTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="status-filter" className="text-xs font-semibold text-slate-500">
                Status:
              </label>
              <select
                id="status-filter"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as "All Status" | ShownStatus)}
                className="cursor-pointer rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="All Status">All Status</option>
                <option value="In progress">In progress</option>
                <option value="Pending Review">Pending Review</option>
                <option value="Achieved">Achieved</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Target
          </button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Total Targets"
            value={totalTargetsCount}
            note="Defined project indicators"
            icon={<Target className="h-5 w-5" />}
            tone="border-blue-100 bg-blue-50 text-blue-600"
            labelTone="text-slate-500"
          />
          <SummaryCard
            label="In progress"
            value={inProgressCount}
            note="Not yet at 100%"
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="border-blue-100 bg-blue-50 text-blue-600"
            labelTone="text-blue-700"
          />
          <SummaryCard
            label="Pending Review"
            value={pendingCount}
            note="Staff updates to review"
            icon={<Clock className="h-5 w-5" />}
            tone="border-amber-100 bg-amber-50 text-amber-600"
            labelTone="text-amber-700"
          />
          <SummaryCard
            label="Achieved"
            value={achievedCount}
            note="100% or above reached"
            icon={<Award className="h-5 w-5" />}
            tone="border-emerald-100 bg-emerald-50 text-emerald-600"
            labelTone="text-emerald-700"
          />
        </div>

        {/* Chart */}
        <section className="flex flex-col gap-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Target vs Actual</h3>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                  {chartView === "column" ? "Column graph" : "Horizontal progress"}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                {selectedProject === "All Projects"
                  ? "Overall approved progress of each project (weighted, each target capped at 100%)"
                  : selectedProject}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-xs bg-blue-600" />
                  <span className="font-semibold text-slate-700">Planned target (100%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-xs bg-emerald-500" />
                  <span className="font-semibold text-slate-700">Approved actual</span>
                </div>
                {selectedProject === "All Projects" && chartView === "horizontal" && (
                  <div className="flex items-center gap-1.5">
                    <span className="h-3 w-0.5 bg-amber-500" />
                    <span className="font-semibold text-slate-700">Time passed</span>
                  </div>
                )}
              </div>

              <div className="flex items-center rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setChartView("column")}
                  aria-pressed={chartView === "column"}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                    chartView === "column"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5 text-blue-600" />
                  Column Graph
                </button>
                <button
                  type="button"
                  onClick={() => setChartView("horizontal")}
                  aria-pressed={chartView === "horizontal"}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                    chartView === "horizontal"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 text-slate-600" />
                  Horizontal Bars
                </button>
              </div>
            </div>
          </div>

          {/* Project tabs */}
          <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-100 pb-1">
            <button
              type="button"
              onClick={() => setSelectedProject("All Projects")}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                selectedProject === "All Projects"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All Projects Overview
            </button>
            {PROJECTS.map((proj) => (
              <button
                key={proj}
                type="button"
                onClick={() => setSelectedProject(proj)}
                className={`cursor-pointer whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  selectedProject === proj
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {shortName(proj)}
              </button>
            ))}
          </div>

          {chartView === "column" ? (
            <div className="flex flex-col gap-6 pt-2">
              <div className="relative h-80 w-full rounded-2xl border border-slate-100 bg-slate-50/60 px-2 pb-4 pt-8 sm:px-6">
                {/* Gridlines */}
                <div className="pointer-events-none absolute inset-x-2 bottom-16 top-8 flex flex-col justify-between sm:inset-x-6">
                  {[100, 75, 50, 25, 0].map((val) => (
                    <div key={val} className="flex w-full items-center gap-2">
                      <span className="w-8 shrink-0 text-right text-[10px] font-bold text-slate-400">
                        {val}%
                      </span>
                      <div className="h-px w-full border-b border-dashed border-slate-200" />
                    </div>
                  ))}
                </div>

                <div className="relative z-10 flex h-full items-end justify-around gap-2 pb-14 pl-10 pr-2 sm:gap-6">
                  {chartRows.map((row) => (
                    <button
                      key={row.key}
                      type="button"
                      onClick={row.onClick}
                      className="group relative flex h-full max-w-[140px] flex-1 cursor-pointer flex-col items-center justify-end"
                    >
                      {/* Tooltip */}
                      <div className="pointer-events-none absolute -top-4 z-30 flex flex-col items-center opacity-0 transition-all duration-200 group-hover:opacity-100">
                        <div className="flex flex-col items-center gap-0.5 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xl">
                          {row.lines.map((line, i) => (
                            <span
                              key={i}
                              className={
                                i === 0
                                  ? "font-bold text-slate-100"
                                  : i === 1
                                  ? "font-bold text-emerald-400"
                                  : "text-[10px] text-slate-300"
                              }
                            >
                              {line}
                            </span>
                          ))}
                        </div>
                        <div className="-mt-1 h-2 w-2 rotate-45 bg-slate-900" />
                      </div>

                      <div className="flex h-full w-full items-end justify-center gap-2 sm:gap-3">
                        {/* Target bar */}
                        <div className="flex h-full max-w-[44px] flex-1 flex-col items-center justify-end">
                          <div
                            className="min-h-[6px] w-full rounded-t-lg bg-blue-600 shadow-xs transition-all duration-300 group-hover:bg-blue-700"
                            style={{ height: "100%" }}
                          />
                          <span className="mt-1 text-[9px] font-bold uppercase text-slate-400">Target</span>
                        </div>

                        {/* Actual bar */}
                        <div className="flex h-full max-w-[44px] flex-1 flex-col items-center justify-end">
                          <span className="mb-1 whitespace-nowrap rounded-md bg-emerald-100/95 px-1.5 py-0.5 text-[10px] font-black text-emerald-800 shadow-2xs sm:text-xs">
                            {row.raw}%
                          </span>
                          <div
                            className="min-h-[6px] w-full rounded-t-lg bg-emerald-500 shadow-xs transition-all duration-300 group-hover:bg-emerald-600"
                            style={{ height: `${row.percent}%` }}
                          />
                          <span className="mt-1 text-[9px] font-bold uppercase text-emerald-700">Actual</span>
                        </div>
                      </div>

                      {/* X-axis label */}
                      <div className="absolute -bottom-12 flex w-full flex-col items-center px-1 text-center">
                        <span className="line-clamp-1 text-xs font-bold text-slate-900 transition group-hover:text-blue-600">
                          {row.label}
                        </span>
                        <span className="max-w-full truncate text-[10px] font-medium text-slate-400">
                          {row.sub}
                        </span>
                        <span className="mt-0.5 whitespace-nowrap rounded-md bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-600">
                          {row.caption}
                        </span>
                        {row.expected !== undefined && (
                          <span className="whitespace-nowrap text-[10px] font-semibold text-amber-700">
                            Time passed: {row.expected}%
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <p className="border-t border-slate-100 px-1 pt-6 text-xs text-slate-500">
                {selectedProject === "All Projects"
                  ? "Click a project column to see its targets. The blue bar is always 100%, so the green bar shows how close the approved actual is."
                  : "Click a target column to see details and evidence."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-6 pt-1">
              <div className="flex flex-col divide-y divide-slate-100">
                {chartRows.map((row) => (
                  <div key={row.key} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{row.label}</span>
                        <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {row.sub}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span>{row.right}</span>
                        <button
                          type="button"
                          onClick={row.onClick}
                          className="inline-flex cursor-pointer items-center gap-1 font-bold text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {selectedProject === "All Projects" ? "View targets" : "View details"}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex h-4 w-full items-center overflow-hidden rounded-md bg-slate-100">
                        <div className="flex h-full w-full items-center justify-end rounded-md bg-blue-600 pr-2 text-[10px] font-bold text-white">
                          100% planned target
                        </div>
                      </div>
                      <div className="relative flex h-4 w-full items-center overflow-hidden rounded-md bg-slate-100">
                        <div
                          className="flex h-full min-w-[48px] shrink-0 items-center justify-end rounded-md bg-emerald-500 pr-2 text-[10px] font-bold text-white transition-all duration-300"
                          style={{ width: `${row.percent}%` }}
                        >
                          {row.raw}%
                        </div>
                        {row.expected !== undefined && (
                          <div
                            className="absolute top-0 h-full w-0.5 bg-amber-500"
                            style={{ left: `${row.expected}%` }}
                            title={`Time passed: ${row.expected}%`}
                          />
                        )}
                      </div>
                      {row.expected !== undefined && (
                        <span className="text-[11px] font-semibold text-amber-700">
                          Time passed: {row.expected}% of the project period
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between border-t border-slate-200/80 px-1 pt-2 text-[11px] font-semibold text-slate-400">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] italic text-slate-400">
              Actual values change only after the Project Manager approves a staff update. Sample data.
            </p>
            {selectedProject !== "All Projects" && (
              <button
                type="button"
                onClick={() => setSelectedProject("All Projects")}
                className="cursor-pointer self-start text-xs font-bold text-blue-600 hover:underline sm:self-auto"
              >
                ← Back to All Projects
              </button>
            )}
          </div>
        </section>

        {/* Pending staff updates */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">Pending Staff Updates</h3>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                {pendingUpdates.length} {pendingUpdates.length === 1 ? "Update" : "Updates"}
              </span>
            </div>
            <span className="hidden text-xs text-slate-500 sm:inline">
              Photos open here, no download needed
            </span>
          </div>

          <div className="flex flex-col divide-y divide-slate-100">
            {pendingUpdates.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No pending staff updates awaiting review{selectedProject === "All Projects" ? "" : ` for ${selectedProject}`}.
              </p>
            ) : (
              pendingUpdates.map((update) => {
                const tgt = targets.find((t) => t.id === update.targetId);
                const own = update.staffName === CURRENT_USER;
                return (
                  <div key={update.id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{update.indicatorTitle}</h4>
                          <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            Pending
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">· {update.projectName}</span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Submitted by <strong className="text-slate-800">{update.staffName}</strong> · {update.submittedDate}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                          <span>
                            Submitted actual: <strong className="font-bold text-emerald-700">+{update.submittedActual} {update.unit}</strong>
                          </span>
                          {tgt && (
                            <span>
                              Would make it <strong className="text-slate-900">{(tgt.actual + update.submittedActual).toLocaleString()} / {tgt.target.toLocaleString()}</strong>
                            </span>
                          )}
                          <span>
                            Evidence: <span className="font-medium text-slate-800">{update.evidenceName}</span>
                          </span>
                        </div>
                        {own && (
                          <p className="mt-1 text-[11px] font-semibold text-rose-600">
                            You submitted this one, so someone else must approve it.
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {update.evidencePhotos.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(update.evidencePhotos[0])}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5 text-blue-600" />
                            View Photo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openReview(update)}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
                        >
                          Review Update
                        </button>
                      </div>
                    </div>

                    {update.evidencePhotos.length > 0 && (
                      <div className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                          Attached photos ({update.evidencePhotos.length}) · click to preview
                        </span>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {update.evidencePhotos.map((photo) => (
                            <PhotoCard key={photo.id} photo={photo} onOpen={setPreviewPhoto} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Updates sent back for correction */}
        {correctionUpdates.length > 0 && (
          <section className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/60 p-6 shadow-xs">
            <h3 className="text-base font-bold text-rose-900">
              Sent back for correction ({correctionUpdates.length})
            </h3>
            <ul className="flex flex-col divide-y divide-rose-100">
              {correctionUpdates.map((u) => (
                <li key={u.id} className="py-3 text-xs first:pt-0 last:pb-0">
                  <p className="text-sm font-bold text-slate-900">
                    {u.indicatorTitle} · +{u.submittedActual} {u.unit}
                  </p>
                  <p className="text-slate-600">
                    {u.staffName} · {u.projectName}
                  </p>
                  {u.rejectionReason && (
                    <p className="mt-1 text-rose-800">
                      <strong>Reason:</strong> {u.rejectionReason}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-rose-700">
              These are not counted in the actual. The staff member can submit a corrected update.
            </p>
          </section>
        )}

        {/* All targets, grouped by project */}
        <section className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              All Targets {selectedProject !== "All Projects" && `· ${selectedProject}`}
            </h3>
            <span className="text-xs text-slate-500">Total {totalTargetsCount} targets</span>
          </div>

          {projectSummaries
            .filter((p) => selectedProject === "All Projects" || p.projectName === selectedProject)
            .map((proj) => {
              if (proj.shownTargets.length === 0) return null;

              return (
                <div key={proj.projectName} className="flex flex-col gap-3">
                  {/* Project header */}
                  <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 px-5 py-3.5 shadow-2xs">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                          <FolderKanban className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">{proj.projectName}</h4>
                          <span className="text-[11px] font-medium text-slate-500">
                            {proj.sector} · {proj.totalTargets} Targets · {proj.achievedTargets} achieved
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${Math.min(proj.overall, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-emerald-700">
                          {proj.overall}% overall progress
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-slate-200/70 pt-2.5 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Coins className="h-3.5 w-3.5 text-slate-400" />
                        Approved spending <strong className="text-slate-900">{npr(proj.spent)}</strong>
                      </span>
                      <span>
                        Cost per result{" "}
                        <strong className="text-slate-900">
                          {proj.costPerResult !== null
                            ? `${npr(proj.costPerResult)} per ${proj.costUnit}`
                            : "No approved result yet"}
                        </strong>
                        {proj.mainTitle && (
                          <span className="text-slate-400"> (based on {proj.mainTitle})</span>
                        )}
                      </span>
                      <span>
                        Time passed <strong className="text-amber-700">{proj.expected}%</strong>
                      </span>
                      {proj.weightTotal !== 100 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Weights add up to {proj.weightTotal}%, not 100%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Target cards */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {proj.shownTargets.map((item) => {
                      const raw = rawPercent(item);
                      const approvedBar = Math.min(raw, 100);
                      const pending = pendingByTarget.get(item.id);
                      const pendingBar = pending
                        ? Math.max(
                            0,
                            Math.min((pending.submittedActual / item.target) * 100, 100 - approvedBar)
                          )
                        : 0;
                      const shown = statusOf(item, pendingByTarget);

                      return (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300"
                        >
                          <div className="flex flex-col gap-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-base font-bold leading-snug text-slate-900">{item.title}</h4>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-medium text-slate-400">{item.code}</span>
                                  <LevelBadge level={item.level} />
                                  <span className="text-[10px] font-semibold text-slate-500">
                                    Weight {item.weight}%
                                  </span>
                                </div>
                              </div>
                              <StatusBadge status={shown} />
                            </div>

                            <dl className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-3 text-xs">
                              <div>
                                <dt className="text-[11px] text-slate-400">Target</dt>
                                <dd className="font-semibold text-slate-900">
                                  {item.target.toLocaleString()} {item.unit}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[11px] text-slate-400">Approved actual</dt>
                                <dd className="font-bold text-emerald-700">
                                  {item.actual.toLocaleString()} {item.unit}
                                </dd>
                              </div>
                            </dl>

                            {pending && (
                              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/90 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                                <span className="font-medium">
                                  +{pending.submittedActual} {item.unit} reported by {pending.staffName}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openReview(pending)}
                                  className="ml-1.5 shrink-0 cursor-pointer font-bold text-blue-700 hover:underline"
                                >
                                  Review →
                                </button>
                              </div>
                            )}

                            {/* Approved (solid) and pending (light) parts of the bar */}
                            <div className="flex flex-col gap-1.5">
                              <div
                                className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100"
                                role="progressbar"
                                aria-valuenow={Math.round(approvedBar)}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={`${item.title} approved progress`}
                              >
                                <div
                                  className="h-full bg-emerald-500 transition-all duration-300"
                                  style={{ width: `${approvedBar}%` }}
                                />
                                {pendingBar > 0 && (
                                  <div
                                    className="h-full bg-amber-300"
                                    style={{ width: `${pendingBar}%` }}
                                    title="Waiting for approval"
                                  />
                                )}
                              </div>
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-emerald-700">
                                  {raw}% approved{raw > 100 ? " (above target)" : ""}
                                </span>
                                {item.evidencePhotos && item.evidencePhotos.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewPhoto(item.evidencePhotos![0])}
                                    className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                                  >
                                    <Eye className="h-3 w-3" />
                                    {item.evidencePhotos.length} {item.evidencePhotos.length === 1 ? "Photo" : "Photos"}
                                  </button>
                                )}
                              </div>
                              {pendingBar > 0 && (
                                <p className="text-[10px] text-amber-700">
                                  Light bar = waiting for approval, not counted yet
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                            <span className="text-[11px] text-slate-400">Staff: {item.assignedStaff}</span>
                            <button
                              type="button"
                              onClick={() => setViewingTarget(item)}
                              className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
                            >
                              View Details
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </section>
      </main>

      {/* MODAL 1: Add Target */}
      {isAddModalOpen && (
        <Modal
          title="Add Target"
          subtitle="Set a planned target, its level and weight"
          onClose={() => setIsAddModalOpen(false)}
        >
          <form
            onSubmit={handleSaveNewTarget}
            className="flex flex-1 flex-col gap-4 overflow-y-auto p-6"
          >
            <label className="block">
              <span className={labelCls}>
                Project <span className="text-rose-500">*</span>
              </span>
              <select
                value={newProject}
                onChange={(e) => setNewProject(e.target.value)}
                className={`${inputCls} cursor-pointer`}
              >
                {PROJECTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelCls}>
                Target title / indicator <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                placeholder="e.g. Students Trained in Coding"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className={inputCls}
              />
            </label>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>Level</span>
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(e.target.value as TargetLevel)}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="Output">Output (what was delivered)</option>
                  <option value="Outcome">Outcome (lasting change)</option>
                </select>
              </label>

              <label className="block">
                <span className={labelCls}>
                  Weight (%) <span className="text-rose-500">*</span>
                </span>
                <input
                  type="number"
                  min="1"
                  max="100"
                  placeholder={`Up to ${weightLeft}`}
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                  className={inputCls}
                />
                <span className={`mt-1 block text-[11px] ${weightLeft === 0 ? "font-semibold text-rose-600" : "text-slate-400"}`}>
                  {weightLeft === 0
                    ? "Weights already add up to 100%. Lower another target's weight first."
                    : `${weightLeft}% left in this project (weights should add up to 100%).`}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>
                  Target value <span className="text-rose-500">*</span>
                </span>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 500"
                  value={newTargetVal}
                  onChange={(e) => setNewTargetVal(e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className={labelCls}>Unit</span>
                <input
                  type="text"
                  placeholder="e.g. students, schools"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={labelCls}>Assigned staff</span>
                <select
                  value={newStaff}
                  onChange={(e) => setNewStaff(e.target.value)}
                  className={`${inputCls} cursor-pointer`}
                >
                  {STAFF_LIST.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className={labelCls}>Deadline</span>
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            {formError && (
              <p role="alert" className="flex items-start gap-1.5 text-xs font-semibold text-rose-600">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {formError}
              </p>
            )}

            <div className="mt-2 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
              >
                <Check className="h-4 w-4" />
                Save Target
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 2: Review staff update */}
      {reviewingUpdate && reviewTarget && (
        <Modal
          title="Review Staff Update"
          subtitle={`${reviewingUpdate.indicatorTitle} · ${reviewingUpdate.projectName}`}
          maxWidth="max-w-xl"
          onClose={() => setReviewingUpdate(null)}
        >
          <div className="flex max-h-[80vh] flex-col gap-4 overflow-y-auto p-6 text-sm">
            <div className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Submitted by:</span>
                <span className="font-bold text-slate-900">{reviewingUpdate.staffName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Submission date:</span>
                <span className="font-semibold text-slate-700">{reviewingUpdate.submittedDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Submitted result:</span>
                <span className="font-extrabold text-emerald-700">
                  +{reviewingUpdate.submittedActual} {reviewingUpdate.unit}
                </span>
              </div>
            </div>

            {/* What approving would change */}
            <div className="rounded-xl border border-slate-100 bg-white p-3.5 text-xs text-slate-700">
              <p className="font-bold text-slate-900">If you approve</p>
              <p className="mt-1">
                Approved actual goes from <strong>{reviewTarget.actual.toLocaleString()}</strong> to{" "}
                <strong className="text-emerald-700">
                  {reviewAfter.toLocaleString()} {reviewingUpdate.unit}
                </strong>{" "}
                ({reviewAfterPct}% of the {reviewTarget.target.toLocaleString()} target).
              </p>
              {reviewAfterPct > 100 && (
                <p className="mt-1 font-semibold text-amber-700">
                  This is above the target. The target shows {reviewAfterPct}%, but the project&apos;s overall progress counts it as 100% only.
                </p>
              )}
              {reviewAfter >= reviewTarget.target && reviewAfterPct <= 100 && (
                <p className="mt-1 font-semibold text-emerald-700">This will mark the target as Achieved.</p>
              )}
            </div>

            {/* Evidence */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Field evidence ({reviewingUpdate.evidencePhotos.length})
                </span>
                <span className="text-[11px] text-slate-400">Click a photo to enlarge</span>
              </div>

              {reviewMissingLocation > 0 && (
                <p className="mb-2 flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-[11px] font-semibold text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {reviewMissingLocation} photo{reviewMissingLocation === 1 ? " has" : "s have"} no location recorded.
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {reviewingUpdate.evidencePhotos.map((photo) => (
                  <PhotoCard key={photo.id} photo={photo} onOpen={setPreviewPhoto} tall />
                ))}
              </div>
            </div>

            {/* Approval gate */}
            <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-950">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <span className="block font-bold">Approval gate</span>
                <p className="mt-0.5 text-blue-800">
                  This result is <em>Pending Review</em> and is <strong>not</strong> in the actual, the graphs or cost per result yet. Sakshya does not check the photos itself. You decide after looking at the evidence.
                </p>
              </div>
            </div>

            {reviewIsOwn && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                You submitted this update yourself, so you cannot approve it. Ask another person to review it.
              </p>
            )}

            {reviewError && (
              <p role="alert" className="flex items-center gap-1 text-xs font-semibold text-rose-600">
                <AlertCircle className="h-3.5 w-3.5" />
                {reviewError}
              </p>
            )}

            <div className="mt-2 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => openReject(reviewingUpdate)}
                className="cursor-pointer self-start rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:self-auto"
              >
                Reject (needs correction)
              </button>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewingUpdate(null)}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleApproveUpdate(reviewingUpdate)}
                  disabled={reviewIsOwn}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-4 w-4" />
                  Approve & Add to Actual
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 3: Reject with mandatory reason */}
      {rejectingUpdate && (
        <Modal
          title="Reject Staff Update"
          subtitle={`${rejectingUpdate.indicatorTitle} · +${rejectingUpdate.submittedActual} ${rejectingUpdate.unit}`}
          onClose={() => setRejectingUpdate(null)}
        >
          <div className="flex flex-col gap-4 p-6">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              <p className="font-bold text-slate-900">{rejectingUpdate.indicatorTitle}</p>
              <p className="text-[11px] text-slate-400">
                Submitted by {rejectingUpdate.staffName} · {rejectingUpdate.projectName}
              </p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="reject-reason" className="text-xs font-bold text-slate-800">
                  Reason <span className="text-rose-600">*</span>
                </label>
                <span className="text-[11px] text-slate-400">Mandatory</span>
              </div>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {rejectionPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setRejectReason(preset);
                      setRejectError("");
                    }}
                    className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-left text-[11px] text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
              <textarea
                id="reject-reason"
                rows={3}
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  if (e.target.value.trim()) setRejectError("");
                }}
                placeholder="Explain what is wrong so it can be corrected..."
                className={`w-full rounded-xl border p-3 text-xs text-slate-800 placeholder-slate-400 outline-none transition focus:bg-white focus:ring-2 ${
                  rejectError
                    ? "border-rose-400 bg-rose-50/30 focus:ring-rose-100"
                    : "border-slate-300 bg-slate-50/50 focus:border-rose-600 focus:ring-rose-100"
                }`}
              />
              {rejectError && (
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {rejectError}
                </p>
              )}
            </div>

            <div className="mt-1 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setRejectingUpdate(null)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmReject}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700"
              >
                <X className="h-4 w-4" />
                Confirm Rejection
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 4: Target details */}
      {viewingTarget && (
        <Modal
          title={viewingTarget.title}
          subtitle={viewingTarget.projectName}
          maxWidth="max-w-xl"
          onClose={() => setViewingTarget(null)}
        >
          <div className="flex max-h-[80vh] flex-col gap-4 overflow-y-auto p-6 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div>
                <span className="text-xs text-slate-500">Approved achievement</span>
                <p className="mt-0.5 text-2xl font-extrabold text-slate-900">{rawPercent(viewingTarget)}%</p>
              </div>
              <div className="text-right text-xs">
                <span className="text-slate-500">Planned target:</span>
                <p className="font-bold text-slate-900">
                  {viewingTarget.target.toLocaleString()} {viewingTarget.unit}
                </p>
                <span className="mt-1 block text-slate-500">Approved actual:</span>
                <p className="font-extrabold text-emerald-700">
                  {viewingTarget.actual.toLocaleString()} {viewingTarget.unit}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={statusOf(viewingTarget, pendingByTarget)} />
              <LevelBadge level={viewingTarget.level} />
              <span className="text-xs font-semibold text-slate-500">
                Counts for {viewingTarget.weight}% of the project&apos;s overall progress
              </span>
            </div>

            {detailPending && (
              <p className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-xs font-semibold text-amber-800">
                +{detailPending.submittedActual} {viewingTarget.unit} reported by {detailPending.staffName} is waiting for approval.
              </p>
            )}

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-400">Assigned staff</dt>
                <dd className="mt-0.5 font-bold text-slate-900">{viewingTarget.assignedStaff}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Deadline</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">{viewingTarget.deadline}</dd>
              </div>
              {detailProject && (
                <div className="col-span-2 border-t border-slate-100 pt-3">
                  <dt className="text-slate-400">Project cost per result</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {detailProject.costPerResult !== null
                      ? `${npr(detailProject.costPerResult)} per ${detailProject.costUnit}`
                      : "No approved result yet"}
                    <span className="font-normal text-slate-400">
                      {" "}
                      (spending {npr(detailProject.spent)})
                    </span>
                  </dd>
                </div>
              )}
            </dl>

            <div className="border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span className="mb-1 block font-bold text-slate-800">Description</span>
              <p>{viewingTarget.description}</p>
            </div>

            {viewingTarget.evidencePhotos && viewingTarget.evidencePhotos.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <span className="mb-2 block text-xs font-bold text-slate-800">
                  Approved field evidence ({viewingTarget.evidencePhotos.length})
                </span>
                <div className="grid grid-cols-2 gap-3">
                  {viewingTarget.evidencePhotos.map((photo) => (
                    <PhotoCard key={photo.id} photo={photo} onOpen={setPreviewPhoto} />
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setViewingTarget(null)}
                className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 5: Photo preview (opens on top of other dialogs) */}
      {previewPhoto && (
        <Modal
          title={previewPhoto.title}
          subtitle={previewPhoto.location || "Field evidence photo"}
          maxWidth="max-w-2xl"
          onClose={() => setPreviewPhoto(null)}
        >
          <div className="flex flex-col gap-4 p-5">
            <div className="relative flex max-h-[60vh] w-full items-center justify-center overflow-hidden rounded-xl bg-slate-950">
              <EvidenceImage
                photo={previewPhoto}
                className="max-h-[60vh] w-full rounded-xl object-contain"
              />
            </div>

            <div className="flex flex-col gap-1.5 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs">
              <span className="text-sm font-bold text-slate-900">{previewPhoto.title}</span>
              <p className="text-slate-600">{previewPhoto.caption}</p>
              <div className="mt-1 flex flex-wrap items-center gap-4 border-t border-slate-200/60 pt-1 text-[11px] text-slate-400">
                <span>
                  Date and time: <strong className="text-slate-700">{previewPhoto.timestamp}</strong>
                </span>
                <span>
                  Location:{" "}
                  <strong className={previewPhoto.location ? "text-slate-700" : "text-amber-700"}>
                    {previewPhoto.location || "Not recorded"}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-[11px] text-slate-400">
                Shown here directly. No download needed. Sakshya does not check the photo itself.
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                Close Preview
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}