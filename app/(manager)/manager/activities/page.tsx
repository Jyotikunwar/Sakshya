"use client";

import { useId, useState } from "react";
import {
  ListTodo,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  Search,
  RotateCcw,
  UploadCloud,
  Edit3,
  Eye,
  X,
  Calendar,
  Check,
  User,
  FolderKanban,
  FileCheck2,
  Target,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

export type ActivityStatus = "In Progress" | "Completed" | "Overdue" | "Pending";

export type ActivityEvidence = {
  id: string;
  name: string;
  fileSize: string;
  uploadedAt: string;
  uploadedBy: string;
  type: string;
};

export type Activity = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  projectCode: string;
  assignedStaff: string;
  assignedStaffRole: string;
  startDate: string;
  dueDate: string;
  progress: number;
  status: ActivityStatus;
  targetMetric: string;
  achievedMetric: string;
  description: string;
  evidence: ActivityEvidence[];
};

const initialActivities: Activity[] = [
  {
    id: "act-1",
    code: "ACT-01",
    title: "School Lab Computer Hardware Setup",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    assignedStaff: "Sita Sharma",
    assignedStaffRole: "Project Lead",
    startDate: "05 Jan 2026",
    dueDate: "28 Feb 2026",
    progress: 100,
    status: "Completed",
    targetMetric: "12 schools equipped",
    achievedMetric: "12 schools equipped",
    description: "Install 120 refurbished desktop workstations, secure network hubs, and power backup UPS in designated rural schools.",
    evidence: [
      { id: "ev-1", name: "Installation_Handover_Receipts.pdf", fileSize: "3.2 MB", uploadedAt: "27 Feb 2026", uploadedBy: "Sita Sharma", type: "PDF" },
      { id: "ev-2", name: "Lab_Classroom_Photos.zip", fileSize: "18.5 MB", uploadedAt: "28 Feb 2026", uploadedBy: "Sita Sharma", type: "Images" },
    ],
  },
  {
    id: "act-2",
    code: "ACT-02",
    title: "Trainer Training for Rural School Teachers",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    assignedStaff: "Ramesh Thapa",
    assignedStaffRole: "Lead Educator",
    startDate: "01 Mar 2026",
    dueDate: "30 Apr 2026",
    progress: 85,
    status: "In Progress",
    targetMetric: "45 teachers trained",
    achievedMetric: "38 teachers trained",
    description: "Conduct 4-day intensive pedagogy workshops on digital curriculum, scratch programming, and computer troubleshooting for local teachers.",
    evidence: [
      { id: "ev-3", name: "Teacher_Attendance_Roster_Batch1.pdf", fileSize: "1.4 MB", uploadedAt: "15 Apr 2026", uploadedBy: "Ramesh Thapa", type: "PDF" },
    ],
  },
  {
    id: "act-3",
    code: "ACT-03",
    title: "Maternal Health Screening Camp - Stage 1",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    assignedStaff: "Dr. Bishal Adhikari",
    assignedStaffRole: "Field Health Officer",
    startDate: "15 Feb 2026",
    dueDate: "15 Mar 2026",
    progress: 100,
    status: "Completed",
    targetMetric: "500 mothers screened",
    achievedMetric: "520 mothers screened",
    description: "Free ante-natal screening, iron tablet distribution, and nutrition awareness counselling across 6 village development wards.",
    evidence: [
      { id: "ev-4", name: "Health_Camp_Patient_Summary_Pokhara.pdf", fileSize: "2.8 MB", uploadedAt: "16 Mar 2026", uploadedBy: "Dr. Bishal Adhikari", type: "PDF" },
    ],
  },
  {
    id: "act-4",
    code: "ACT-04",
    title: "Medical Supplies Distribution & Logistics",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    assignedStaff: "Pooja Gurung",
    assignedStaffRole: "Logistics Coordinator",
    startDate: "10 Mar 2026",
    dueDate: "25 Apr 2026",
    progress: 40,
    status: "Overdue",
    targetMetric: "1,200 nutrition packages delivered",
    achievedMetric: "480 packages delivered",
    description: "Procurement, custom packaging, and field distribution of nutritional supplements and sanitary kits to remote ward clinics.",
    evidence: [],
  },
  {
    id: "act-5",
    code: "ACT-05",
    title: "Agro-forestry Seedling Distribution",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    assignedStaff: "Sunita Chaudhary",
    assignedStaffRole: "Agronomist",
    startDate: "01 Mar 2026",
    dueDate: "15 May 2026",
    progress: 60,
    status: "In Progress",
    targetMetric: "15,000 saplings planted",
    achievedMetric: "9,000 saplings planted",
    description: "Distribution of drought-tolerant and soil-binding seedlings to participating farming cooperatives in flood-prone riverbanks.",
    evidence: [
      { id: "ev-5", name: "Seedling_Nursery_Verification.pdf", fileSize: "4.1 MB", uploadedAt: "05 Apr 2026", uploadedBy: "Sunita Chaudhary", type: "PDF" },
    ],
  },
  {
    id: "act-6",
    code: "ACT-06",
    title: "Water Quality Testing & Community Handover",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    assignedStaff: "Dipendra Shahi",
    assignedStaffRole: "Regional Engineer",
    startDate: "01 Jan 2026",
    dueDate: "20 Feb 2026",
    progress: 100,
    status: "Completed",
    targetMetric: "24 water taps lab tested",
    achievedMetric: "24 water taps certified",
    description: "Comprehensive microbiological and chemical water test certification, followed by formal community management committee handover.",
    evidence: [
      { id: "ev-6", name: "Lab_Test_Certificates_Jumla.pdf", fileSize: "5.1 MB", uploadedAt: "19 Feb 2026", uploadedBy: "Dipendra Shahi", type: "PDF" },
    ],
  },
  {
    id: "act-7",
    code: "ACT-07",
    title: "Youth Digital Freelancing Skill Bootcamp",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    assignedStaff: "Sita Sharma",
    assignedStaffRole: "Project Lead",
    startDate: "15 May 2026",
    dueDate: "25 Jun 2026",
    progress: 0,
    status: "Pending",
    targetMetric: "80 students graduated",
    achievedMetric: "0 completed",
    description: "Evening advanced bootcamp covering basics of web design, remote freelancing platforms, and client communication.",
    evidence: [],
  },
];

const statusStyles: Record<ActivityStatus, { badge: string; dot: string; bar: string }> = {
  Completed: {
    badge: "bg-blue-50 text-blue-700 border-blue-200/60",
    dot: "bg-blue-600",
    bar: "bg-blue-600",
  },
  "In Progress": {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  Overdue: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/60",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
  },
  Pending: {
    badge: "bg-amber-50 text-amber-700 border-amber-200/60",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
  },
};

export default function ActivitiesPage() {
  const statusFilterId = useId();
  const projectFilterId = useId();

  const [activities, setActivities] = useState<Activity[]>(initialActivities);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"All" | ActivityStatus>("All");
  const [selectedProject, setSelectedProject] = useState("All");

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [updatingActivity, setUpdatingActivity] = useState<Activity | null>(null);
  const [evidenceActivity, setEvidenceActivity] = useState<Activity | null>(null);
  const [viewingActivity, setViewingActivity] = useState<Activity | null>(null);

  // Form state: Create Activity
  const [newTitle, setNewTitle] = useState("");
  const [newProject, setNewProject] = useState("Rural Student Digital Literacy");
  const [newStaff, setNewStaff] = useState("Sita Sharma");
  const [newStaffRole, setNewStaffRole] = useState("Project Lead");
  const [newStartDate, setNewStartDate] = useState("01 Jun 2026");
  const [newDueDate, setNewDueDate] = useState("30 Jun 2026");
  const [newTargetMetric, setNewTargetMetric] = useState("50 participants");
  const [newDescription, setNewDescription] = useState("");

  // Form state: Update Progress
  const [updatedProgress, setUpdatedProgress] = useState(0);
  const [updatedStatus, setUpdatedStatus] = useState<ActivityStatus>("In Progress");
  const [updatedAchievedMetric, setUpdatedAchievedMetric] = useState("");

  // Form state: Upload Evidence Simulator
  const [uploadFileName, setUploadFileName] = useState("");
  const [uploadFileType, setUploadFileType] = useState("PDF");

  // Summary Metrics
  const totalActivities = activities.length;
  const completedActivities = activities.filter((a) => a.status === "Completed").length;
  const inProgressActivities = activities.filter((a) => a.status === "In Progress").length;
  const overdueActivities = activities.filter((a) => a.status === "Overdue").length;

  // Unique project names for filter
  const projectOptions = Array.from(new Set(activities.map((a) => a.projectName)));

  // Filtered Activities
  const filteredActivities = activities.filter((act) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      act.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      act.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      act.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      act.assignedStaff.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = selectedStatus === "All" || act.status === selectedStatus;
    const matchesProject = selectedProject === "All" || act.projectName === selectedProject;

    return matchesSearch && matchesStatus && matchesProject;
  });

  // Handle Create Activity
  function handleCreateActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newCode = `ACT-0${activities.length + 1}`;
    const created: Activity = {
      id: `act-${Date.now()}`,
      code: newCode,
      title: newTitle.trim(),
      projectName: newProject,
      projectCode: "PRJ-001",
      assignedStaff: newStaff.trim() || "Sita Sharma",
      assignedStaffRole: newStaffRole.trim() || "Field Officer",
      startDate: newStartDate,
      dueDate: newDueDate,
      progress: 0,
      status: "Pending",
      targetMetric: newTargetMetric.trim() || "Target metric",
      achievedMetric: "0 completed",
      description: newDescription.trim() || "New project activity operational task.",
      evidence: [],
    };

    setActivities([created, ...activities]);
    setIsCreateModalOpen(false);
    setNewTitle("");
    setNewDescription("");
    setNewTargetMetric("50 participants");
  }

  // Open Update Progress Modal
  function handleOpenUpdateModal(act: Activity) {
    setUpdatingActivity(act);
    setUpdatedProgress(act.progress);
    setUpdatedStatus(act.status);
    setUpdatedAchievedMetric(act.achievedMetric);
  }

  // Save Progress Update
  function handleSaveProgress(e: React.FormEvent) {
    e.preventDefault();
    if (!updatingActivity) return;

    let computedStatus = updatedStatus;
    if (updatedProgress === 100) {
      computedStatus = "Completed";
    }

    setActivities((prev) =>
      prev.map((act) =>
        act.id === updatingActivity.id
          ? {
              ...act,
              progress: Number(updatedProgress),
              status: computedStatus,
              achievedMetric: updatedAchievedMetric || act.achievedMetric,
            }
          : act
      )
    );

    setUpdatingActivity(null);
  }

  // Open Evidence Modal
  function handleOpenEvidenceModal(act: Activity) {
    setEvidenceActivity(act);
    setUploadFileName("");
  }

  // Add Evidence File
  function handleAddEvidence(e: React.FormEvent) {
    e.preventDefault();
    if (!evidenceActivity || !uploadFileName.trim()) return;

    const newEvidenceItem: ActivityEvidence = {
      id: `ev-${Date.now()}`,
      name: uploadFileName.endsWith(`.${uploadFileType.toLowerCase()}`)
        ? uploadFileName
        : `${uploadFileName}.${uploadFileType.toLowerCase() === "images" ? "zip" : "pdf"}`,
      fileSize: "2.4 MB",
      uploadedAt: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      uploadedBy: "Project Manager",
      type: uploadFileType,
    };

    setActivities((prev) =>
      prev.map((act) => {
        if (act.id === evidenceActivity.id) {
          const updated = {
            ...act,
            evidence: [newEvidenceItem, ...act.evidence],
          };
          setEvidenceActivity(updated);
          return updated;
        }
        return act;
      })
    );

    setUploadFileName("");
  }

  return (
    <>
      <ManagerTopBar
        title="Project Activities"
        subtitle="Track execution milestones, staff allocations, targets, and field evidence"
        searchPlaceholder="Search activities by title, code, staff, or project..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Activities */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Activities</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{totalActivities}</span>
              <span className="text-xs text-slate-400">Scheduled across all projects</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <ListTodo className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Completed */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Completed</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{completedActivities}</span>
              <span className="text-xs text-blue-600 font-medium">Verified with field reports</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: In Progress */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">In Progress</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{inProgressActivities}</span>
              <span className="text-xs text-emerald-600 font-medium">Currently active in field</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <Clock className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Overdue / Critical */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Overdue / Delayed</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{overdueActivities}</span>
              <span className="text-xs text-rose-500 font-medium">Requires supervisor attention</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <AlertCircle className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Filter activities, staff, project..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* Status Dropdown */}
            <div className="flex items-center gap-2">
              <label htmlFor={statusFilterId} className="text-xs font-semibold text-slate-500">
                Status:
              </label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as "All" | ActivityStatus)}
                aria-label="Filter activities by status"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Overdue">Overdue</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            {/* Project Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor={projectFilterId} className="text-xs font-semibold text-slate-500">
                Project:
              </label>
              <select
                id={projectFilterId}
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                aria-label="Filter activities by project"
                className="max-w-[200px] truncate rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Projects</option>
                {projectOptions.map((proj) => (
                  <option key={proj} value={proj}>
                    {proj}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset Filters */}
            {(searchQuery || selectedStatus !== "All" || selectedProject !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("All");
                  setSelectedProject("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          {/* Create Button */}
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add New Activity
          </button>
        </div>

        {/* Activities Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Activity Schedule & Execution ({filteredActivities.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredActivities.length} of {activities.length} activities
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Activity & Project</th>
                  <th className="px-6 py-3.5">Assigned Staff</th>
                  <th className="px-6 py-3.5">Schedule</th>
                  <th className="px-6 py-3.5">Target / Output</th>
                  <th className="px-6 py-3.5">Progress</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredActivities.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <ListTodo className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No activities found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search keywords.</p>
                    </td>
                  </tr>
                ) : (
                  filteredActivities.map((act) => {
                    const st = statusStyles[act.status];
                    return (
                      <tr key={act.id} className="hover:bg-slate-50/60 transition group">
                        {/* Title & Project */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-blue-600">{act.code}</span>
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                              {act.title}
                            </span>
                            <span className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <FolderKanban className="h-3 w-3 text-slate-400" />
                              {act.projectName}
                            </span>
                          </div>
                        </td>

                        {/* Assigned Staff */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200">
                              {act.assignedStaff.charAt(0)}
                            </span>
                            <div className="flex flex-col">
                              <span className="text-xs font-semibold text-slate-900">{act.assignedStaff}</span>
                              <span className="text-[11px] text-slate-500">{act.assignedStaffRole}</span>
                            </div>
                          </div>
                        </td>

                        {/* Dates */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col text-xs text-slate-600">
                            <span className="text-slate-400">Due:</span>
                            <span className="font-medium text-slate-800 flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {act.dueDate}
                            </span>
                          </div>
                        </td>

                        {/* Target vs Actual */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col text-xs">
                            <span className="font-semibold text-slate-800">{act.targetMetric}</span>
                            <span className="text-[11px] text-emerald-600 font-medium">Done: {act.achievedMetric}</span>
                          </div>
                        </td>

                        {/* Progress */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1.5 w-32">
                            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                              <span>{act.progress}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${st.bar}`}
                                style={{ width: `${Math.min(act.progress, 100)}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {act.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Update Progress */}
                            <button
                              type="button"
                              onClick={() => handleOpenUpdateModal(act)}
                              title="Update Progress"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition cursor-pointer"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>

                            {/* Evidence */}
                            <button
                              type="button"
                              onClick={() => handleOpenEvidenceModal(act)}
                              title="Field Evidence"
                              className="relative rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 transition cursor-pointer"
                            >
                              <UploadCloud className="h-4 w-4" />
                              {act.evidence.length > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                                  {act.evidence.length}
                                </span>
                              )}
                            </button>

                            {/* Details Modal */}
                            <button
                              type="button"
                              onClick={() => setViewingActivity(act)}
                              title="View Details"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* MODAL 1: Create New Activity */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Plus className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Add New Project Activity</h3>
                  <p className="text-xs text-slate-500">Schedule task, assign staff, and declare target output</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateActivity} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Activity Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Conduct School Sanitation Workshop"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Linked Project
                  </label>
                  <select
                    value={newProject}
                    onChange={(e) => setNewProject(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {projectOptions.map((proj) => (
                      <option key={proj} value={proj}>
                        {proj}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Target Indicator
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 100 students trained"
                    value={newTargetMetric}
                    onChange={(e) => setNewTargetMetric(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Assigned Staff
                  </label>
                  <input
                    type="text"
                    value={newStaff}
                    onChange={(e) => setNewStaff(e.target.value)}
                    placeholder="e.g. Sita Sharma"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Staff Designation / Role
                  </label>
                  <input
                    type="text"
                    value={newStaffRole}
                    onChange={(e) => setNewStaffRole(e.target.value)}
                    placeholder="e.g. Field Officer"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Start Date
                  </label>
                  <input
                    type="text"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Target Due Date
                  </label>
                  <input
                    type="text"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Description & Execution Notes
                </label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Outline activity goals, logistical needs, and deliverables..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Save Activity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Update Progress Modal */}
      {updatingActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Update Activity Progress</h3>
                <p className="text-xs text-slate-500">{updatingActivity.code} · {updatingActivity.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setUpdatingActivity(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProgress} className="p-6 flex flex-col gap-4">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Progress Percentage
                  </label>
                  <span className="text-sm font-extrabold text-blue-600">{updatedProgress}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={updatedProgress}
                  onChange={(e) => setUpdatedProgress(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Status
                  </label>
                  <select
                    value={updatedStatus}
                    onChange={(e) => setUpdatedStatus(e.target.value as ActivityStatus)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Achieved Metric
                  </label>
                  <input
                    type="text"
                    value={updatedAchievedMetric}
                    onChange={(e) => setUpdatedAchievedMetric(e.target.value)}
                    placeholder="e.g. 45 teachers trained"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setUpdatingActivity(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Save Progress
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Field Evidence Modal */}
      {evidenceActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <FileCheck2 className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Field Evidence & Documentation</h3>
                  <p className="text-xs text-slate-500">{evidenceActivity.code} · {evidenceActivity.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEvidenceActivity(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
              {/* Add Evidence Form */}
              <form onSubmit={handleAddEvidence} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 flex flex-col gap-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Upload Verified File or Photos
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      required
                      placeholder="File title (e.g. Attendance_Sheet_W1)"
                      value={uploadFileName}
                      onChange={(e) => setUploadFileName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  <div>
                    <select
                      value={uploadFileType}
                      onChange={(e) => setUploadFileType(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                    >
                      <option value="PDF">PDF Report</option>
                      <option value="Images">Images / Photos</option>
                      <option value="Spreadsheet">Spreadsheet</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    Upload Evidence
                  </button>
                </div>
              </form>

              {/* Existing Evidence List */}
              <div className="flex flex-col gap-2.5">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Attached Verification Evidence ({evidenceActivity.evidence.length})
                </h4>

                {evidenceActivity.evidence.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                    No field evidence files uploaded yet. Add receipts, attendance logs, or photos above.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {evidenceActivity.evidence.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-2xs hover:border-slate-300 transition"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 font-bold text-xs uppercase">
                            {item.type}
                          </span>
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-slate-900">{item.name}</span>
                            <span className="text-[11px] text-slate-400">
                              {item.fileSize} · Uploaded by {item.uploadedBy} on {item.uploadedAt}
                            </span>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                          <Check className="h-3 w-3" />
                          Verified
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={() => setEvidenceActivity(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Activity Detail Modal */}
      {viewingActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <span className="text-xs font-bold text-blue-600">{viewingActivity.code}</span>
                <h3 className="text-lg font-bold text-slate-900">{viewingActivity.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingActivity(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-sm">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Project</span>
                <p className="font-semibold text-slate-900 mt-0.5">{viewingActivity.projectName}</p>
                <p className="text-xs text-slate-600 mt-2">{viewingActivity.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-100 p-3.5">
                  <span className="text-xs font-medium text-slate-400">Assigned Staff</span>
                  <p className="font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                    <User className="h-4 w-4 text-slate-400" />
                    {viewingActivity.assignedStaff}
                  </p>
                  <p className="text-xs text-slate-500">{viewingActivity.assignedStaffRole}</p>
                </div>

                <div className="rounded-xl border border-slate-100 p-3.5">
                  <span className="text-xs font-medium text-slate-400">Schedule Window</span>
                  <p className="font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    {viewingActivity.startDate} - {viewingActivity.dueDate}
                  </p>
                  <p className="text-xs text-slate-500">Status: {viewingActivity.status}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5 text-blue-600" />
                    Target vs Actual Output
                  </span>
                  <span className="text-xs font-bold text-blue-600">{viewingActivity.progress}% Complete</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden mb-2">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all"
                    style={{ width: `${Math.min(viewingActivity.progress, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Target: <strong className="text-slate-900">{viewingActivity.targetMetric}</strong></span>
                  <span>Achieved: <strong className="text-emerald-600">{viewingActivity.achievedMetric}</strong></span>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={() => setViewingActivity(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
