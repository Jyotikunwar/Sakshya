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
  ListTodo,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  RotateCcw,
  Edit3,
  Eye,
  X,
  Calendar,
  Check,
  User,
  FolderKanban,
  Target,
  Search,
  ArrowRight,
  FileText,
  ImageIcon,
  Maximize2,
  ChevronRight,
  Filter,
  Files,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import {
  isAct3Confirmed,
  setAct3Confirmed,
  getStoredDocuments,
  saveStoredDocuments,
} from "@/lib/unified-evidence";

/* ------------------------------------------------------------------ */
/* Types & Constants                                                   */
/* ------------------------------------------------------------------ */

export type ActivityStatus = "Completed" | "In Progress" | "Overdue" | "Pending";

export type WorkUpdate = {
  id: string;
  note: string;
  submittedBy: string;
  date: string;
  status?: "Pending Review" | "Confirmed";
  targetIncrement?: number;
};

export type EvidenceItem = {
  id: string;
  title: string;
  url: string;
  caption: string;
  timestamp: string;
  location?: string;
};

export type HistoryItem = {
  id: string;
  date: string;
  title: string;
  description: string;
};

export type ActivityItem = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  assignedStaff: string;
  startDate: string;
  dueDate: string;
  linkedTarget: string;
  status: ActivityStatus;
  description: string;
  workUpdates: WorkUpdate[];
  evidencePhotos: EvidenceItem[];
  history: HistoryItem[];
};

export const PROJECTS = [
  "Rural Student Digital Literacy",
  "Community Health & Nutrition Camp",
  "Karnali Safe Drinking Water Initiative",
  "Community Climate Resilient Farming",
];

export const STAFF_LIST = [
  "Sita Sharma",
  "Ramesh Thapa",
  "Dr. Bishal Adhikari",
  "Dipendra Shahi",
  "Sunita Chaudhary",
  "Pooja Gurung",
];

export const TARGETS_LIST = [
  "Schools Equipped",
  "Teachers Trained",
  "Students Trained",
  "Mothers Screened",
  "Infants Receiving Nutrition Supplements",
  "Community Health Volunteers Trained",
  "Water Tap-Stands Constructed",
  "Clean Water Household Connections",
  "Water User Committees Active",
  "Farmers Trained in Composting",
  "Saplings Planted along Riverbanks",
];

// Initial 7 Activities: Exactly 5 unique staff, 2 In Progress, 1 Overdue, 3 Completed, 1 Pending
const initialActivities: ActivityItem[] = [
  {
    id: "act-1",
    code: "ACT-01",
    title: "School Lab Computer Hardware Setup",
    projectName: "Rural Student Digital Literacy",
    assignedStaff: "Sita Sharma",
    startDate: "29 Jun",
    dueDate: "28 Aug",
    linkedTarget: "Schools Equipped",
    status: "Completed",
    description:
      "Procure and deploy 10 desktop computers, local server rack, and educational software terminals in Shree Saraswati Secondary School.",
    workUpdates: [
      {
        id: "w-1",
        note: "Delivered 10 desktop units, installed local server rack, and tested local offline digital library modules.",
        submittedBy: "Sita Sharma",
        date: "28 Aug 2026",
      },
    ],
    evidencePhotos: [
      {
        id: "e-1a",
        title: "School Lab Server & Desktop Setup",
        url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
        caption: "Installed 10 desktop terminals and local server in Nuwakot school lab.",
        timestamp: "28 Aug 2026 · Nuwakot Secondary School",
        location: "Bidur, Nuwakot",
      },
      {
        id: "e-1b",
        title: "Signed Delivery & Handover Note",
        url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
        caption: "Principal handover sign-off and inventory certificate.",
        timestamp: "28 Aug 2026",
        location: "Principal Office",
      },
    ],
    history: [
      {
        id: "h-1",
        date: "29 Jun 2026",
        title: "Activity Created",
        description: "Activity planned and assigned to Sita Sharma by Project Manager.",
      },
      {
        id: "h-2",
        date: "15 Jul 2026",
        title: "Hardware Dispatched",
        description: "Computer hardware terminals dispatched from Kathmandu warehouse to Nuwakot.",
      },
      {
        id: "h-3",
        date: "28 Aug 2026",
        title: "Installation Completed",
        description: "Staff completed hardware installation and submitted 2 verification photos.",
      },
      {
        id: "h-4",
        date: "29 Aug 2026",
        title: "PM Verified",
        description: "Project Manager inspected proof photos and marked activity Completed.",
      },
    ],
  },
  {
    id: "act-2",
    code: "ACT-02",
    title: "Trainer Training for Rural School Teachers",
    projectName: "Rural Student Digital Literacy",
    assignedStaff: "Ramesh Thapa",
    startDate: "27 Sep",
    dueDate: "16 Dec",
    linkedTarget: "Teachers Trained",
    status: "In Progress",
    description:
      "Conduct training workshops for school teachers to independently deliver digital literacy and basic coding curriculum to students.",
    workUpdates: [
      {
        id: "w-2",
        note: "Phase 1 practical teacher pedagogy sessions completed with 18 local teachers from 6 schools.",
        submittedBy: "Ramesh Thapa",
        date: "20 Nov 2026",
      },
    ],
    evidencePhotos: [
      {
        id: "e-2a",
        title: "Teacher Training Workshop Session",
        url: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80",
        caption: "Hands-on pedagogy training delivered to Nuwakot mathematics and science teachers.",
        timestamp: "20 Nov 2026 · Trishuli Training Center",
        location: "Trishuli, Nuwakot",
      },
    ],
    history: [
      {
        id: "h-5",
        date: "27 Sep 2026",
        title: "Activity Created",
        description: "Activity planned and assigned to Ramesh Thapa by Project Manager.",
      },
      {
        id: "h-6",
        date: "15 Oct 2026",
        title: "Curriculum Finalized",
        description: "Nepali digital education guide manuals printed for teachers.",
      },
      {
        id: "h-7",
        date: "20 Nov 2026",
        title: "Phase 1 Complete",
        description: "Teacher batch 1 completed practical workshops.",
      },
    ],
  },
  {
    id: "act-3",
    code: "ACT-03",
    title: "Hands-on Student Coding & Literacy Classes",
    projectName: "Rural Student Digital Literacy",
    assignedStaff: "Ramesh Thapa",
    startDate: "10 Jan",
    dueDate: "30 Apr",
    linkedTarget: "Students Trained",
    status: "In Progress",
    description:
      "Deliver weekly classroom practical computer logic and digital typing classes for Grade-8 students in participating schools.",
    workUpdates: [
      {
        id: "w-3",
        note: "Weekly student lab classes ongoing across 4 schools. 24 students per class actively practicing basic spreadsheets and documents.",
        submittedBy: "Ramesh Thapa",
        date: "Today at 10:30 AM",
        status: "Pending Review",
        targetIncrement: 50,
      },
    ],
    evidencePhotos: [
      {
        id: "e-3a",
        title: "Classroom Hands-on Computer Session Field Photo",
        url: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=900&q=80",
        caption: "Students actively practicing spreadsheets and typing in lab session 4.",
        timestamp: "Today at 10:45 AM · Nuwakot Secondary School",
        location: "Bidur, Nuwakot",
      },
      {
        id: "e-3b",
        title: "Grade-8 Computer Logic Practical Class Attendance Sheet",
        url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
        caption: "Attendance ledger for 24 Grade-8 students certified by instructor.",
        timestamp: "Today at 10:30 AM · Lab 2",
        location: "Bidur, Nuwakot",
      },
    ],
    history: [
      {
        id: "h-8",
        date: "10 Jan 2026",
        title: "Classes Commenced",
        description: "Student semester practical classes initiated in 4 schools.",
      },
      {
        id: "h-9",
        date: "Today",
        title: "Staff Work Update & Field Evidence Uploaded",
        description: "Ramesh Thapa submitted practical classes progress note (+50 students) and 2 verification photos awaiting PM review.",
      },
    ],
  },
  {
    id: "act-4",
    code: "ACT-04",
    title: "Community Maternal Health Screening Camp - Phase 1",
    projectName: "Community Health & Nutrition Camp",
    assignedStaff: "Dr. Bishal Adhikari",
    startDate: "15 Jan",
    dueDate: "15 Feb",
    linkedTarget: "Mothers Screened",
    status: "Completed",
    description:
      "Organize community rural mobile health camps to screen vital maternal vitals, hemoglobin levels, and nutritional health.",
    workUpdates: [
      {
        id: "w-4",
        note: "Conducted 3 health camp days across Benighat rural clinics. Vital screenings and consultations successfully delivered.",
        submittedBy: "Dr. Bishal Adhikari",
        date: "15 Feb 2026",
      },
    ],
    evidencePhotos: [
      {
        id: "e-4a",
        title: "Maternal Clinical Screening Camp",
        url: "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=900&q=80",
        caption: "Expectant mothers screening camp conducted in Dhading rural clinic.",
        timestamp: "14 Feb 2026 · Benighat Health Post",
        location: "Benighat, Dhading",
      },
    ],
    history: [
      {
        id: "h-10",
        date: "15 Jan 2026",
        title: "Activity Created",
        description: "Medical camp planned and assigned to Dr. Bishal Adhikari.",
      },
      {
        id: "h-11",
        date: "15 Feb 2026",
        title: "Camps Completed",
        description: "All scheduled clinics completed with full patient logbook.",
      },
    ],
  },
  {
    id: "act-5",
    code: "ACT-05",
    title: "Gravity Drinking Water Pipe Line Trenching & Fitting",
    projectName: "Karnali Safe Drinking Water Initiative",
    assignedStaff: "Dipendra Shahi",
    startDate: "01 Nov",
    dueDate: "15 Jan",
    linkedTarget: "Clean Water Household Connections",
    status: "Overdue",
    description:
      "Excavate mountain pipeline trench and fit HDPE gravity water supply pipes from the main mountain spring to village ward distribution hubs.",
    workUpdates: [
      {
        id: "w-5",
        note: "Winter sub-zero temperatures and rocky slope required rock-blasting permits. 400m remaining pipeline trenching resuming this week.",
        submittedBy: "Dipendra Shahi",
        date: "25 Jan 2026",
      },
    ],
    evidencePhotos: [
      {
        id: "e-5a",
        title: "Mountain Trench & Pipe Alignment",
        url: "https://images.unsplash.com/photo-1541888946425-d0fbb18615f8?auto=format&fit=crop&w=900&q=80",
        caption: "Gravity supply pipeline trench along mountain ridge in Surkhet.",
        timestamp: "24 Jan 2026 · Ward-4 Ridge",
        location: "Birendranagar, Surkhet",
      },
    ],
    history: [
      {
        id: "h-12",
        date: "01 Nov 2026",
        title: "Trenching Begun",
        description: "Local labor mobilized for mountain pipe trenching.",
      },
      {
        id: "h-13",
        date: "15 Jan 2026",
        title: "Deadline Passed",
        description: "Due date passed due to ground freezing; activity marked Overdue by system.",
      },
    ],
  },
  {
    id: "act-6",
    code: "ACT-06",
    title: "Bio-composting Workshop & Cooperative Farmer Training",
    projectName: "Community Climate Resilient Farming",
    assignedStaff: "Sunita Chaudhary",
    startDate: "05 Feb",
    dueDate: "28 Feb",
    linkedTarget: "Farmers Trained in Composting",
    status: "Completed",
    description:
      "Deliver interactive field workshops teaching smallholder farmers organic composting and bio-fertilizer production techniques.",
    workUpdates: [
      {
        id: "w-6",
        note: "Delivered 2-day practical workshop for 40 smallholder farmers in Kailali. Completed demonstrations on 3 bio-compost pits.",
        submittedBy: "Sunita Chaudhary",
        date: "28 Feb 2026",
      },
    ],
    evidencePhotos: [
      {
        id: "e-6a",
        title: "Farmers Cooperative Composting Pit",
        url: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=900&q=80",
        caption: "Farmer group learning practical bio-compost pit layering and nitrogen balancing.",
        timestamp: "27 Feb 2026 · Kailali Agriculture Center",
        location: "Dhangadhi, Kailali",
      },
    ],
    history: [
      {
        id: "h-14",
        date: "05 Feb 2026",
        title: "Activity Initiated",
        description: "Activity assigned to Sunita Chaudhary by PM.",
      },
      {
        id: "h-15",
        date: "28 Feb 2026",
        title: "Work Completed",
        description: "Workshops completed, participant list signed, and photos verified.",
      },
    ],
  },
  {
    id: "act-7",
    code: "ACT-07",
    title: "Riverbank Bamboo & Fodder Seedling Plantation",
    projectName: "Community Climate Resilient Farming",
    assignedStaff: "Sunita Chaudhary",
    startDate: "01 Jul",
    dueDate: "30 Aug",
    linkedTarget: "Saplings Planted along Riverbanks",
    status: "Pending",
    description:
      "Procure native bamboo saplings and soil-binding grass seedlings to plant along flood-prone riverbanks before monsoon runoff.",
    workUpdates: [],
    evidencePhotos: [],
    history: [
      {
        id: "h-16",
        date: "10 Feb 2026",
        title: "Activity Scheduled",
        description: "Pre-monsoon activity planned and linked to Riverbank Stabilization target.",
      },
    ],
  },
];

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";
const labelCls = "text-xs font-bold text-slate-700 uppercase tracking-wide";

/* ------------------------------------------------------------------ */
/* Accessible Modal Shell                                             */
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
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main Activities Page Component                                     */
/* ------------------------------------------------------------------ */

export default function ActivitiesPage() {
  const [activities, setActivities] = useState<ActivityItem[]>(initialActivities);
  const [projectsList, setProjectsList] = useState<string[]>(PROJECTS);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterProject, setFilterProject] = useState("All Projects");
  const [filterStaff, setFilterStaff] = useState("All Staff");
  const [filterStatus, setFilterStatus] = useState("All Status");

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingActivity, setViewingActivity] = useState<ActivityItem | null>(null);
  const [editingActivity, setEditingActivity] = useState<ActivityItem | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<EvidenceItem | null>(null);
  const [notification, setNotification] = useState<{
    type: "success" | "warn";
    message: string;
  } | null>(null);

  // Sync if ACT-03 was already confirmed in session
  useEffect(() => {
    if (isAct3Confirmed()) {
      setActivities((prev) =>
        prev.map((a) =>
          a.id === "act-3"
            ? {
                ...a,
                workUpdates: a.workUpdates.map((w) =>
                  w.id === "w-3" ? { ...w, status: "Confirmed" as const } : w
                ),
              }
            : a
        )
      );
    }
  }, []);

  function handleConfirmWorkUpdate(actId: string, updateId: string) {
    const act = activities.find((a) => a.id === actId);
    if (!act) return;

    if (act.code === "ACT-03") {
      setAct3Confirmed(true);
      const docs = getStoredDocuments();
      const updatedDocs = docs.map((d) =>
        d.id === "doc-field-6" || d.id === "doc-field-7"
          ? { ...d, status: "Confirmed" as const, confirmedAt: "Today by PM" }
          : d
      );
      saveStoredDocuments(updatedDocs);
    }

    const newHistoryItem: HistoryItem = {
      id: `h-verified-${Date.now()}`,
      date: "Today",
      title: "PM Verified & Published Evidence",
      description: `Project Manager verified staff work update. Linked target (${act.linkedTarget}) actual updated in Target vs Actual, and ${act.evidencePhotos.length} proof photos automatically published to Documents under 'Field Verification & Evidence' for donor visibility.`,
    };

    setActivities((prev) =>
      prev.map((a) =>
        a.id === actId
          ? {
              ...a,
              workUpdates: a.workUpdates.map((w) =>
                w.id === updateId ? { ...w, status: "Confirmed" as const } : w
              ),
              history: [newHistoryItem, ...a.history],
            }
          : a
      )
    );

    if (viewingActivity && viewingActivity.id === actId) {
      setViewingActivity({
        ...viewingActivity,
        workUpdates: viewingActivity.workUpdates.map((w) =>
          w.id === updateId ? { ...w, status: "Confirmed" as const } : w
        ),
        history: [newHistoryItem, ...viewingActivity.history],
      });
    }

    setNotification({
      type: "success",
      message: `Staff work update confirmed! Linked target (${act.linkedTarget}) updated in Target vs Actual, and verified evidence has been automatically published to Documents ('Field Verification & Evidence') and visible to donors in Project Details.`,
    });
  }

  // New Activity Form State (supports choosing existing or adding new project)
  const [isCreatingNewProject, setIsCreatingNewProject] = useState(false);
  const [newProjectNameInput, setNewProjectNameInput] = useState("");
  const [newProject, setNewProject] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newLinkedTarget, setNewLinkedTarget] = useState(TARGETS_LIST[0]);
  const [newStaff, setNewStaff] = useState(STAFF_LIST[0]);
  const [newStartDate, setNewStartDate] = useState("01 Jun");
  const [newDueDate, setNewDueDate] = useState("30 Jul");
  const [formError, setFormError] = useState("");

  // Summary Cards Metrics (Strictly: Total: 7, Assigned Staff: 5, In Progress: 2, Overdue: 1)
  const totalActivities = activities.length;
  const assignedStaffCount = useMemo(() => {
    return new Set(activities.map((a) => a.assignedStaff)).size;
  }, [activities]);
  const inProgressCount = useMemo(() => {
    return activities.filter((a) => a.status === "In Progress").length;
  }, [activities]);
  const overdueCount = useMemo(() => {
    return activities.filter((a) => a.status === "Overdue").length;
  }, [activities]);

  // Filtered Activities
  const filteredActivities = useMemo(() => {
    return activities.filter((item) => {
      // Search matches activity name, code, project, or staff
      const query = searchQuery.toLowerCase().trim();
      const matchSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.code.toLowerCase().includes(query) ||
        item.projectName.toLowerCase().includes(query) ||
        item.assignedStaff.toLowerCase().includes(query);

      // Project filter
      const matchProject =
        filterProject === "All Projects" || item.projectName === filterProject;

      // Staff filter
      const matchStaff =
        filterStaff === "All Staff" || item.assignedStaff === filterStaff;

      // Status filter
      const matchStatus =
        filterStatus === "All Status" || item.status === filterStatus;

      return matchSearch && matchProject && matchStaff && matchStatus;
    });
  }, [activities, searchQuery, filterProject, filterStaff, filterStatus]);

  function handleCreateActivity(e: FormEvent) {
    e.preventDefault();
    const finalProject = isCreatingNewProject ? newProjectNameInput.trim() : newProject.trim();

    if (!finalProject) {
      return setFormError("Please choose or enter a project.");
    }
    if (!newTitle.trim()) {
      return setFormError("Activity name is required.");
    }
    if (!newStaff.trim()) {
      return setFormError("Please select an assigned staff member.");
    }

    // If a new project was typed, add to projectsList dynamically
    if (isCreatingNewProject && !projectsList.includes(finalProject)) {
      setProjectsList((prev) => [...prev, finalProject]);
    }

    const newCode = `ACT-0${activities.length + 1}`;
    const newAct: ActivityItem = {
      id: `act-${Date.now()}`,
      code: newCode,
      title: newTitle.trim(),
      projectName: finalProject,
      assignedStaff: newStaff,
      startDate: newStartDate.trim() || "01 Jun",
      dueDate: newDueDate.trim() || "30 Jul",
      linkedTarget: newLinkedTarget || "General Activity",
      status: "In Progress",
      description:
        newDescription.trim() ||
        "Project operational activity configured by Project Manager.",
      workUpdates: [],
      evidencePhotos: [],
      history: [
        {
          id: `h-${Date.now()}`,
          date: "Today",
          title: "Activity Created",
          description: `Planned under ${finalProject} and assigned to ${newStaff} by Project Manager.`,
        },
      ],
    };

    setActivities([newAct, ...activities]);
    setIsAddModalOpen(false);
    setNewTitle("");
    setNewDescription("");
    setNewProjectNameInput("");
    setIsCreatingNewProject(false);
    setFormError("");
  }

  function handleSaveEditActivity(e: FormEvent) {
    e.preventDefault();
    if (!editingActivity) return;

    setActivities((prev) =>
      prev.map((act) => (act.id === editingActivity.id ? editingActivity : act))
    );

    if (viewingActivity && viewingActivity.id === editingActivity.id) {
      setViewingActivity(editingActivity);
    }
    setEditingActivity(null);
  }

  function handleQuickStatusChange(actId: string, newStatus: ActivityStatus) {
    setActivities((prev) =>
      prev.map((act) => {
        if (act.id === actId) {
          const updated = { ...act, status: newStatus };
          if (viewingActivity && viewingActivity.id === actId) {
            setViewingActivity(updated);
          }
          return updated;
        }
        return act;
      })
    );
  }

  return (
    <>
      {/* 1. Header with TopBar */}
      <ManagerTopBar
        title="Activities"
        subtitle="Manage project activities and staff assignments."
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top Header Row with PM Badge and + Add Activity Button */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Activities
            </h2>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              Manage project activities and staff assignments.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            {/* PM Role Badge */}
            <div className="flex items-center gap-2 rounded-xl bg-slate-100 border border-slate-200/80 px-3 py-2 text-xs font-bold text-slate-700">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-black text-white">
                PM
              </span>
              <span>Project Manager</span>
            </div>

            {/* + Add Activity Button (Single Plus Icon) */}
            <button
              type="button"
              onClick={() => {
                setIsCreatingNewProject(false);
                setNewProjectNameInput("");
                setNewProject(filterProject !== "All Projects" ? filterProject : "");
                setFormError("");
                setIsAddModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add Activity
            </button>
          </div>
        </div>

        {/* Notification Toast Banner */}
        {notification && (
          <div
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-sm animate-in fade-in ${
              notification.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${
                  notification.type === "success" ? "bg-emerald-600" : "bg-amber-600"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <p className="text-xs font-semibold leading-relaxed">{notification.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/50 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Unified Evidence Flow Architecture Callout */}
        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/70 via-white to-blue-50/40 p-4.5 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-bold">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="font-bold text-slate-950">
                  Integrated Activity Evidence & Results Flow
                </p>
                <p className="text-slate-600 mt-0.5 leading-relaxed">
                  Field staff upload work notes and photos here. When you confirm an activity update, 
                  the actual count is automatically updated in <strong>Target vs Actual</strong> and confirmed 
                  proof is published to <strong>Documents Hub ("Field Verification & Evidence")</strong> for donor visibility.
                </p>
              </div>
            </div>

            <Link
              href="/manager/documents"
              className="inline-flex items-center gap-1.5 self-start md:self-auto rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 transition shadow-2xs shrink-0"
            >
              <Files className="h-3.5 w-3.5 text-blue-600" />
              Documents Hub
            </Link>
          </div>
        </div>

        {/* 2. Four Summary Cards (Total: 7, Assigned Staff: 5, In Progress: 2, Overdue: 1) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Activities */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Activities
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {totalActivities}
              </span>
              <span className="text-xs text-slate-400 truncate">
                Operational field tasks
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <ListTodo className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Assigned Staff */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                Assigned Staff
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {assignedStaffCount}
              </span>
              <span className="text-xs text-blue-600 font-medium truncate">
                Field & technical officers
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <User className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: In Progress */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-amber-700 uppercase tracking-wide">
                In Progress
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {inProgressCount}
              </span>
              <span className="text-xs text-amber-600 font-medium truncate">
                Actively executing
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <Clock className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Overdue */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-rose-700 uppercase tracking-wide">
                Overdue
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {overdueCount}
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <AlertCircle className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* 3. Search and Filters Row */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[260px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search activity name / project / staff..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2 text-xs font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Dropdown Filters (Project, Staff, Status) */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Project Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Project:</span>
              <select
                value={filterProject}
                onChange={(e) => setFilterProject(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All Projects">All Projects ⌄</option>
                {projectsList.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Staff Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Staff:</span>
              <select
                value={filterStaff}
                onChange={(e) => setFilterStaff(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All Staff">All Staff ⌄</option>
                {STAFF_LIST.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Status:</span>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All Status">All Status ⌄</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Overdue">Overdue</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>
        </div>

        {/* 4. Activity List (Matching Exact Layout) */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Activity List</h3>
            <span className="text-xs font-medium text-slate-500">
              Showing {filteredActivities.length} of {totalActivities} activities
            </span>
          </div>

          <div className="flex flex-col gap-3">
            {filteredActivities.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
                No activities match your filters.
              </div>
            ) : (
              filteredActivities.map((act) => (
                <div
                  key={act.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:border-slate-300 transition flex flex-col gap-3"
                >
                  {/* Top Row: Code & Status */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black tracking-wider text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-md">
                      {act.code}
                    </span>

                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        act.status === "Completed"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : act.status === "In Progress"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : act.status === "Overdue"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {act.status}
                    </span>
                  </div>

                  {/* Title & Project */}
                  <div>
                    <h4 className="text-base font-bold text-slate-900 leading-snug">
                      {act.title}
                    </h4>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                      {act.projectName}
                    </p>
                  </div>

                  {/* Metadata Row: Staff, Schedule, Linked Target */}
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 border-t border-slate-100 text-xs">
                    {/* Assigned Staff */}
                    <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700">
                        {act.assignedStaff.charAt(0)}
                      </div>
                      <span>{act.assignedStaff}</span>
                    </div>

                    {/* Schedule */}
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>{act.startDate} – {act.dueDate}</span>
                    </div>

                    {/* Linked Target (Name only - strictly no target value/chart) */}
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Target className="h-3.5 w-3.5 text-blue-600" />
                      <span className="text-slate-500">Linked Target:</span>
                      <strong className="text-slate-800">{act.linkedTarget}</strong>
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 mt-1">
                    <div className="flex items-center gap-2">
                      {act.evidencePhotos.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPreviewPhoto(act.evidencePhotos[0])}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          <Eye className="h-3 w-3" />
                          <span>{act.evidencePhotos.length} Evidence Photo</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setEditingActivity(act)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setViewingActivity(act)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                      >
                        <span>View Details</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      {/* MODAL 1: Add Activity Modal */}
      {isAddModalOpen && (
        <Modal
          title="Add Activity"
          subtitle="Create a project activity and assign it to staff."
          maxWidth="max-w-lg"
          onClose={() => setIsAddModalOpen(false)}
        >
          <form onSubmit={handleCreateActivity} className="p-6 flex flex-col gap-4 text-sm overflow-y-auto max-h-[80vh]">
            {/* Choose or Add Project */}
            <div>
              <div className="flex items-center justify-between">
                <label className={labelCls}>
                  Project <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingNewProject(!isCreatingNewProject);
                    if (!isCreatingNewProject) {
                      setNewProjectNameInput("");
                      setNewProject("");
                    } else {
                      setNewProject(projectsList[0] || "");
                    }
                  }}
                  className="text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer flex items-center gap-1"
                >
                  {isCreatingNewProject ? "← Choose Existing Project" : "+ Add New Project"}
                </button>
              </div>

              {isCreatingNewProject ? (
                <div className="mt-1 flex flex-col gap-1">
                  <input
                    type="text"
                    placeholder="Enter new project name (e.g. Karnali Solar Energy Initiative)..."
                    value={newProjectNameInput}
                    onChange={(e) => {
                      setNewProjectNameInput(e.target.value);
                      setNewProject(e.target.value);
                    }}
                    className={inputCls}
                    autoFocus
                  />
                  <p className="text-[11px] text-slate-400">
                    This new project will be created, added to your project catalog, and linked to this activity.
                  </p>
                </div>
              ) : (
                <select
                  value={newProject}
                  onChange={(e) => {
                    if (e.target.value === "__NEW__") {
                      setIsCreatingNewProject(true);
                      setNewProject("");
                      setNewProjectNameInput("");
                    } else {
                      setNewProject(e.target.value);
                    }
                  }}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="">Select Project ⌄</option>
                  {projectsList.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                  <option value="__NEW__" className="font-bold text-blue-600">
                    + Add New Project...
                  </option>
                </select>
              )}
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>
                  Activity Name <span className="text-rose-500">*</span>
                </span>
                <input
                  type="text"
                  placeholder="Enter activity name..."
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Description</span>
                <textarea
                  rows={3}
                  placeholder="Describe what needs to be done..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className={`${inputCls} resize-none`}
                />
              </label>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Linked Target</span>
                <select
                  value={newLinkedTarget}
                  onChange={(e) => setNewLinkedTarget(e.target.value)}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="">Select Target ⌄</option>
                  {TARGETS_LIST.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>
                  Assigned Staff <span className="text-rose-500">*</span>
                </span>
                <select
                  value={newStaff}
                  onChange={(e) => setNewStaff(e.target.value)}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="">Select Staff ⌄</option>
                  {STAFF_LIST.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block">
                  <span className={labelCls}>
                    Start Date <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. 29 Jun"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className={inputCls}
                  />
                </label>
              </div>

              <div>
                <label className="block">
                  <span className={labelCls}>
                    Due Date <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. 28 Aug"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className={inputCls}
                  />
                </label>
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                Create Activity
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 2: View Activity Details Modal */}
      {viewingActivity && (
        <Modal
          title={viewingActivity.title}
          subtitle={`${viewingActivity.code} · ${viewingActivity.projectName}`}
          maxWidth="max-w-2xl"
          onClose={() => setViewingActivity(null)}
        >
          <div className="p-6 flex flex-col gap-5 text-sm overflow-y-auto max-h-[82vh]">
            {/* Header Status & Quick Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/80 p-4">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-slate-500">Status:</span>
                <span
                  className={`text-xs font-bold px-3 py-1 rounded-full border ${
                    viewingActivity.status === "Completed"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : viewingActivity.status === "In Progress"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : viewingActivity.status === "Overdue"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {viewingActivity.status}
                </span>
              </div>

              {/* Status Switcher for PM */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-400 font-medium text-[11px]">Change:</span>
                {(["In Progress", "Completed", "Overdue", "Pending"] as ActivityStatus[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleQuickStatusChange(viewingActivity.id, st)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                        viewingActivity.status === st
                          ? "bg-slate-900 text-white"
                          : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Core Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="flex flex-col gap-1 p-3.5 rounded-xl border border-slate-100 bg-white">
                <span className="text-slate-400 uppercase tracking-wide font-bold text-[10px]">
                  Assigned Staff
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                    {viewingActivity.assignedStaff.charAt(0)}
                  </div>
                  <span className="font-bold text-slate-900 text-sm">
                    {viewingActivity.assignedStaff}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1 p-3.5 rounded-xl border border-slate-100 bg-white">
                <span className="text-slate-400 uppercase tracking-wide font-bold text-[10px]">
                  Schedule
                </span>
                <div className="flex items-center gap-1.5 text-slate-900 font-bold text-sm mt-0.5">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <span>
                    {viewingActivity.startDate} – {viewingActivity.dueDate}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1 p-3.5 rounded-xl border border-slate-100 bg-white">
                <span className="text-slate-400 uppercase tracking-wide font-bold text-[10px]">
                  Linked Target
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <Target className="h-4 w-4 text-blue-600" />
                  <span className="font-bold text-slate-900 text-sm">
                    {viewingActivity.linkedTarget}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    (Target progress managed via Target vs Actual module)
                  </span>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="text-xs text-slate-700 border-t border-slate-100 pt-3">
              <span className="font-bold text-slate-900 uppercase text-[10px] tracking-wide block mb-1">
                Activity Scope & Description
              </span>
              <p className="leading-relaxed bg-slate-50/60 p-3 rounded-xl border border-slate-100">
                {viewingActivity.description}
              </p>
            </div>

            {/* Staff Work Updates */}
            <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
              <span className="font-bold text-slate-900 uppercase text-[10px] tracking-wide">
                Staff Field Work Updates ({viewingActivity.workUpdates.length})
              </span>
              {viewingActivity.workUpdates.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-2">
                  No work updates logged yet by field staff.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {viewingActivity.workUpdates.map((update) => (
                    update.status === "Pending Review" ? (
                      <div
                        key={update.id}
                        className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col gap-2.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded-full">
                            <Clock className="h-3 w-3" />
                            Pending PM Confirmation
                          </span>
                          <span className="text-xs font-bold text-blue-700 font-mono">
                            Target Result: +{update.targetIncrement || 50} {viewingActivity.linkedTarget}
                          </span>
                        </div>
                        <p className="text-slate-800 font-medium leading-relaxed">
                          "{update.note}"
                        </p>
                        <div className="text-[11px] text-slate-500">
                          Submitted by <strong className="text-slate-700">{update.submittedBy}</strong> on {update.date}
                        </div>

                        <div className="pt-2 border-t border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <p className="text-[11px] text-slate-600 leading-snug">
                            Confirming will update <strong>{viewingActivity.linkedTarget}</strong> in Target vs Actual and automatically publish attached evidence to <strong>Documents ("Field Verification & Evidence")</strong> for donor visibility.
                          </p>

                          <button
                            type="button"
                            onClick={() => handleConfirmWorkUpdate(viewingActivity.id, update.id)}
                            className="inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirm & Publish Evidence
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        key={update.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 text-xs flex flex-col gap-1 shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-slate-800 leading-relaxed font-medium">
                            "{update.note}"
                          </p>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            PM Confirmed · Live in Documents
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1">
                          Logged by <strong className="text-slate-600">{update.submittedBy}</strong> on {update.date} · Published to Documents Hub & Donor View
                        </span>
                      </div>
                    )
                  ))}
                </div>
              )}
            </div>

            {/* Evidence Photos & Documents (In-place view without download) */}
            <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 uppercase text-[10px] tracking-wide flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                  Evidence Photos & Proof ({viewingActivity.evidencePhotos.length})
                </span>
                <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  In-place Preview
                </span>
              </div>

              {viewingActivity.evidencePhotos.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-2">
                  No evidence files attached yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {viewingActivity.evidencePhotos.map((photo) => (
                    <div
                      key={photo.id}
                      onClick={() => setPreviewPhoto(photo)}
                      className="group relative flex flex-col rounded-xl border border-slate-200 overflow-hidden bg-white shadow-2xs hover:border-blue-400 hover:shadow-xs transition cursor-pointer"
                    >
                      <div className="relative h-28 w-full bg-slate-100 overflow-hidden">
                        <img
                          src={photo.url}
                          alt={photo.title}
                          className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                        />
                        <div className="absolute inset-0 bg-slate-900/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5 text-white text-xs font-bold">
                          <Maximize2 className="h-4 w-4" />
                          <span>View Full Photo</span>
                        </div>
                      </div>
                      <div className="p-2.5 flex flex-col">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {photo.title}
                        </span>
                        <p className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">
                          {photo.caption}
                        </p>
                        <span className="text-[9px] text-slate-400 mt-1">
                          {photo.timestamp} {photo.location && `· ${photo.location}`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Activity History Timeline */}
            <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
              <span className="font-bold text-slate-900 uppercase text-[10px] tracking-wide">
                Activity History & Timeline
              </span>
              <div className="flex flex-col border-l-2 border-blue-200 ml-2 pl-3 py-1 space-y-3 text-xs">
                {viewingActivity.history.map((hist) => (
                  <div key={hist.id} className="relative flex flex-col gap-0.5">
                    <span className="absolute -left-[19px] top-1 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-white" />
                    <span className="font-bold text-slate-900 text-xs">
                      {hist.title}
                    </span>
                    <p className="text-slate-600 text-[11px]">{hist.description}</p>
                    <span className="text-[10px] text-slate-400">{hist.date}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  setEditingActivity(viewingActivity);
                  setViewingActivity(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Activity</span>
              </button>

              <button
                type="button"
                onClick={() => setViewingActivity(null)}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 3: Edit Activity Modal */}
      {editingActivity && (
        <Modal
          title="Edit Activity"
          subtitle={editingActivity.code}
          maxWidth="max-w-lg"
          onClose={() => setEditingActivity(null)}
        >
          <form onSubmit={handleSaveEditActivity} className="p-6 flex flex-col gap-4 text-sm overflow-y-auto max-h-[80vh]">
            <div>
              <label className="block">
                <span className={labelCls}>Project</span>
                <select
                  value={editingActivity.projectName}
                  onChange={(e) =>
                    setEditingActivity({ ...editingActivity, projectName: e.target.value })
                  }
                  className={`${inputCls} cursor-pointer`}
                >
                  {projectsList.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Activity Name</span>
                <input
                  type="text"
                  value={editingActivity.title}
                  onChange={(e) =>
                    setEditingActivity({ ...editingActivity, title: e.target.value })
                  }
                  className={inputCls}
                />
              </label>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Assigned Staff</span>
                <select
                  value={editingActivity.assignedStaff}
                  onChange={(e) =>
                    setEditingActivity({ ...editingActivity, assignedStaff: e.target.value })
                  }
                  className={`${inputCls} cursor-pointer`}
                >
                  {STAFF_LIST.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block">
                  <span className={labelCls}>Start Date</span>
                  <input
                    type="text"
                    value={editingActivity.startDate}
                    onChange={(e) =>
                      setEditingActivity({ ...editingActivity, startDate: e.target.value })
                    }
                    className={inputCls}
                  />
                </label>
              </div>

              <div>
                <label className="block">
                  <span className={labelCls}>Due Date</span>
                  <input
                    type="text"
                    value={editingActivity.dueDate}
                    onChange={(e) =>
                      setEditingActivity({ ...editingActivity, dueDate: e.target.value })
                    }
                    className={inputCls}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Status</span>
                <select
                  value={editingActivity.status}
                  onChange={(e) =>
                    setEditingActivity({
                      ...editingActivity,
                      status: e.target.value as ActivityStatus,
                    })
                  }
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Pending">Pending</option>
                </select>
              </label>
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Description</span>
                <textarea
                  rows={3}
                  value={editingActivity.description}
                  onChange={(e) =>
                    setEditingActivity({ ...editingActivity, description: e.target.value })
                  }
                  className={`${inputCls} resize-none`}
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
              <button
                type="button"
                onClick={() => setEditingActivity(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 4: IN-PLACE PHOTO VIEWER LIGHTBOX (NO DOWNLOAD REQUIRED) */}
      {previewPhoto && (
        <Modal
          title={previewPhoto.title}
          subtitle={previewPhoto.location || "Activity Field Evidence"}
          maxWidth="max-w-2xl"
          onClose={() => setPreviewPhoto(null)}
        >
          <div className="p-5 flex flex-col gap-4">
            <div className="relative w-full max-h-[60vh] bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.title}
                className="w-full max-h-[60vh] object-contain rounded-xl"
              />
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm">
                  {previewPhoto.title}
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  Field Photo Evidence
                </span>
              </div>
              <p className="text-slate-600 text-xs mt-0.5">
                {previewPhoto.caption}
              </p>
              <div className="flex items-center gap-4 text-slate-400 text-[11px] pt-1 border-t border-slate-200/60 mt-1">
                <span>Timestamp: <strong className="text-slate-700">{previewPhoto.timestamp}</strong></span>
                {previewPhoto.location && (
                  <span>Location: <strong className="text-slate-700">{previewPhoto.location}</strong></span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-[11px] text-slate-400">
                Viewing field evidence directly in SAKSHYA. No download required.
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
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
