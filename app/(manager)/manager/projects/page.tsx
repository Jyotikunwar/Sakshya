"use client";

import Link from "next/link";
import { useId, useState } from "react";
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  Search,
  RotateCcw,
  Eye,
  Edit3,
  X,
  Check,
  Calendar,
  Coins,
  MapPin,
  Target,
  ArrowRight,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import {
  initialProjects,
  npr,
  type Project,
  type ProjectCategory,
  type ProjectStatus,
} from "@/lib/projects-data";

const statusStyles: Record<ProjectStatus, { badge: string; bar: string; dot: string }> = {
  Ongoing: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    bar: "bg-emerald-500",
    dot: "bg-emerald-500",
  },
  Completed: {
    badge: "bg-blue-50 text-blue-700 border-blue-200/60",
    bar: "bg-blue-600",
    dot: "bg-blue-600",
  },
  Delayed: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/60",
    bar: "bg-rose-500",
    dot: "bg-rose-500",
  },
};

const categoryList: ProjectCategory[] = [
  "Education & Literacy",
  "Health & Nutrition",
  "Skills & Livelihood",
  "Water & Sanitation",
  "Climate & Agriculture",
];

export default function ProjectsPage() {
  const statusFilterId = useId();
  const categoryFilterId = useId();

  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"All" | ProjectStatus>("All");
  const [selectedCategory, setSelectedCategory] = useState<"All" | ProjectCategory>("All");

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  // Form State: Create Project
  const [newProjectForm, setNewProjectForm] = useState({
    name: "",
    code: `PRJ-0${projects.length + 1}`,
    description: "",
    category: "Education & Literacy" as ProjectCategory,
    location: "",
    province: "Bagmati Province",
    startDate: "2026-06-01",
    endDate: "2026-12-31",
    budget: 1000000,
    projectManager: "Sita Sharma",
    targetBeneficiaries: 500,
  });

  // Derived Summary Counts (Exact Sample Figures: 12 Total, 8 Ongoing, 3 Completed, 1 Delayed)
  const totalProjects = projects.length;
  const ongoingProjects = projects.filter((p) => p.status === "Ongoing").length;
  const completedProjects = projects.filter((p) => p.status === "Completed").length;
  const delayedProjects = projects.filter((p) => p.status === "Delayed").length;

  // Filtered List
  const filteredProjects = projects.filter((proj) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      proj.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      proj.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      proj.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      proj.projectManager.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = selectedStatus === "All" || proj.status === selectedStatus;
    const matchesCategory = selectedCategory === "All" || proj.category === selectedCategory;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  // Handle Create Project
  function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjectForm.name.trim() || !newProjectForm.description.trim()) return;

    const created: Project = {
      id: newProjectForm.code.trim() || `PRJ-0${projects.length + 1}`,
      code: newProjectForm.code.trim() || `PRJ-0${projects.length + 1}`,
      name: newProjectForm.name.trim(),
      description: newProjectForm.description.trim(),
      category: newProjectForm.category,
      location: newProjectForm.location.trim() || "Kathmandu",
      province: newProjectForm.province,
      budget: Number(newProjectForm.budget),
      spent: 0,
      progress: 0,
      status: "Ongoing",
      startDate: newProjectForm.startDate,
      endDate: newProjectForm.endDate,
      projectManager: newProjectForm.projectManager,
      targetBeneficiaries: Number(newProjectForm.targetBeneficiaries),
      targets: [
        {
          id: `tgt-${Date.now()}`,
          indicator: "Target Beneficiaries Reached",
          target: Number(newProjectForm.targetBeneficiaries),
          actual: 0,
          unit: "people",
          status: "On Track",
        },
      ],
      activities: [],
      funding: [],
      expenses: [],
      team: [
        {
          id: `tm-${Date.now()}`,
          name: newProjectForm.projectManager,
          role: "Project Manager",
          email: "manager@sakshya.org.np",
          phone: "+977 9851000000",
        },
      ],
      documents: [],
    };

    setProjects([created, ...projects]);
    setIsCreateModalOpen(false);
    setNewProjectForm({
      name: "",
      code: `PRJ-0${projects.length + 2}`,
      description: "",
      category: "Education & Literacy",
      location: "",
      province: "Bagmati Province",
      startDate: "2026-06-01",
      endDate: "2026-12-31",
      budget: 1000000,
      projectManager: "Sita Sharma",
      targetBeneficiaries: 500,
    });
  }

  // Handle Save Edit
  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProject) return;

    setProjects((prev) =>
      prev.map((p) => (p.id === editingProject.id ? editingProject : p))
    );
    setEditingProject(null);
  }

  return (
    <>
      {/* 1. Page Header */}
      <ManagerTopBar
        title="Projects"
        subtitle="Manage and monitor all your organization's projects."
        searchPlaceholder="Search projects by name, code, location..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Action button header row with title and + Create Project */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/80 pb-4">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Project Portfolio</h1>
            <p className="text-xs text-slate-500">Track execution budgets, timelines, and measurable targets</p>
          </div>

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Create Project
          </button>
        </div>

        {/* 2. Summary Cards (Exact Sample Figures: 12 Total, 8 Ongoing, 3 Completed, 1 Delayed) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {/* Card 1: Total Projects */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {totalProjects}
              </span>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Projects
              </span>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <FolderKanban className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Ongoing */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {ongoingProjects}
              </span>
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                Ongoing
              </span>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Completed */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {completedProjects}
              </span>
              <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                Completed
              </span>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <Clock className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Delayed */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {delayedProjects}
              </span>
              <span className="text-xs font-semibold text-rose-700 uppercase tracking-wide">
                Delayed
              </span>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <AlertCircle className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* 3. Search and Filters */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* All Status Dropdown */}
            <div className="flex items-center gap-2">
              <label htmlFor={statusFilterId} className="text-xs font-semibold text-slate-500">
                Status:
              </label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as "All" | ProjectStatus)}
                aria-label="Filter by Status"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Status</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Delayed">Delayed</option>
              </select>
            </div>

            {/* All Categories Dropdown */}
            <div className="flex items-center gap-2">
              <label htmlFor={categoryFilterId} className="text-xs font-semibold text-slate-500">
                Category:
              </label>
              <select
                id={categoryFilterId}
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as "All" | ProjectCategory)}
                aria-label="Filter by Category"
                className="max-w-[200px] truncate rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Categories</option>
                {categoryList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset */}
            {(searchQuery || selectedStatus !== "All" || selectedCategory !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("All");
                  setSelectedCategory("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* 4. Projects Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              All Projects ({filteredProjects.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredProjects.length} of {projects.length} recorded projects
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Project Name & Code</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Approved Budget</th>
                  <th className="px-6 py-3.5">Progress</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      <FolderKanban className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No projects found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your status or category filters.</p>
                    </td>
                  </tr>
                ) : (
                  filteredProjects.map((p) => {
                    const st = statusStyles[p.status];
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/60 transition group">
                        {/* Name & Code */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                              {p.name}
                            </span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-xs font-bold text-blue-600">{p.code}</span>
                              <span className="text-slate-300">·</span>
                              <span className="text-xs text-slate-500 flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-slate-400" />
                                {p.location}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {p.status}
                          </span>
                        </td>

                        {/* Budget */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-[11px] text-slate-400 font-medium">Budget</span>
                            <span className="font-bold text-slate-900 text-sm">{npr(p.budget)}</span>
                          </div>
                        </td>

                        {/* Progress */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1.5 w-32">
                            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                              <span className="text-[11px] text-slate-400 font-medium">Progress</span>
                              <span>{p.progress}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${st.bar}`}
                                style={{ width: `${Math.min(p.progress, 100)}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Actions: View Details (opens Project Details page) & Edit */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/manager/projects/${p.id}`}
                              className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition shadow-2xs"
                            >
                              View Details
                            </Link>

                            <button
                              type="button"
                              onClick={() => setEditingProject(p)}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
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

      {/* 5. Create Project Form Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Create New Project</h3>
                <p className="text-xs text-slate-500">
                  Illustrative form only; required validation and submission backend ma implement garne.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Project Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rural Student Digital Literacy"
                    value={newProjectForm.name}
                    onChange={(e) => setNewProjectForm({ ...newProjectForm, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Project Code
                  </label>
                  <input
                    type="text"
                    value={newProjectForm.code}
                    onChange={(e) => setNewProjectForm({ ...newProjectForm, code: e.target.value })}
                    placeholder="PRJ-001"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Unique code, automatically generate garna pani milcha.
                  </p>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Project Description <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={newProjectForm.description}
                  onChange={(e) => setNewProjectForm({ ...newProjectForm, description: e.target.value })}
                  placeholder="Outline project objectives, beneficiaries, and intended impact..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Project Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newProjectForm.category}
                    onChange={(e) =>
                      setNewProjectForm({ ...newProjectForm, category: e.target.value as ProjectCategory })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {categoryList.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Location <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bidur, Nuwakot"
                    value={newProjectForm.location}
                    onChange={(e) => setNewProjectForm({ ...newProjectForm, location: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Start Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newProjectForm.startDate}
                    onChange={(e) => setNewProjectForm({ ...newProjectForm, startDate: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    End Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newProjectForm.endDate}
                    onChange={(e) => setNewProjectForm({ ...newProjectForm, endDate: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Approved Budget (NPR) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newProjectForm.budget}
                    onChange={(e) => setNewProjectForm({ ...newProjectForm, budget: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Project Manager
                  </label>
                  <select
                    value={newProjectForm.projectManager}
                    onChange={(e) =>
                      setNewProjectForm({ ...newProjectForm, projectManager: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    <option value="Sita Sharma">Sita Sharma</option>
                    <option value="Dipendra Shahi">Dipendra Shahi</option>
                    <option value="Dr. Bishal Adhikari">Dr. Bishal Adhikari</option>
                    <option value="Sunita Chaudhary">Sunita Chaudhary</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Target Beneficiaries
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newProjectForm.targetBeneficiaries}
                    onChange={(e) =>
                      setNewProjectForm({ ...newProjectForm, targetBeneficiaries: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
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
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Project Form Modal */}
      {editingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <span className="text-xs font-bold text-blue-600">{editingProject.code}</span>
                <h3 className="text-base font-bold text-slate-900">Edit Project</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  value={editingProject.name}
                  onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Status
                  </label>
                  <select
                    value={editingProject.status}
                    onChange={(e) =>
                      setEditingProject({ ...editingProject, status: e.target.value as ProjectStatus })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    <option value="Ongoing">Ongoing</option>
                    <option value="Completed">Completed</option>
                    <option value="Delayed">Delayed</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Progress Percentage (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={editingProject.progress}
                    onChange={(e) =>
                      setEditingProject({ ...editingProject, progress: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Approved Budget (NPR)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editingProject.budget}
                    onChange={(e) =>
                      setEditingProject({ ...editingProject, budget: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Location
                  </label>
                  <input
                    type="text"
                    value={editingProject.location}
                    onChange={(e) => setEditingProject({ ...editingProject, location: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingProject.description}
                  onChange={(e) => setEditingProject({ ...editingProject, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
