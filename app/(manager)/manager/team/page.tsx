"use client";

import { useId, useState } from "react";
import {
  Users,
  UserCheck,
  Briefcase,
  Mail,
  Phone,
  Search,
  RotateCcw,
  Plus,
  Edit3,
  Eye,
  X,
  Check,
  FolderKanban,
  CheckCircle2,
  ListTodo,
  Calendar,
  Building,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

export type TeamRole =
  | "Project Lead"
  | "Field Officer"
  | "Regional Engineer"
  | "Health Specialist"
  | "Logistics & Finance"
  | "Agronomist";

export type StaffMember = {
  id: string;
  name: string;
  role: TeamRole;
  email: string;
  phone: string;
  location: string;
  assignedProjects: string[];
  activeTasksCount: number;
  completedTasksCount: number;
  status: "Active" | "On Leave";
  joinedDate: string;
  bio: string;
};

const initialTeam: StaffMember[] = [
  {
    id: "tm-1",
    name: "Sita Sharma",
    role: "Project Lead",
    email: "sita.sharma@sakshya.org.np",
    phone: "+977 9851023456",
    location: "Kathmandu / Nuwakot",
    assignedProjects: ["Rural Student Digital Literacy"],
    activeTasksCount: 4,
    completedTasksCount: 18,
    status: "Active",
    joinedDate: "15 Jan 2024",
    bio: "Senior development practitioner with 8+ years experience managing education and community capacity building programs.",
  },
  {
    id: "tm-2",
    name: "Ramesh Thapa",
    role: "Field Officer",
    email: "ramesh.thapa@sakshya.org.np",
    phone: "+977 9841234567",
    location: "Nuwakot",
    assignedProjects: ["Rural Student Digital Literacy"],
    activeTasksCount: 2,
    completedTasksCount: 12,
    status: "Active",
    joinedDate: "01 Mar 2025",
    bio: "Lead trainer specializing in teacher curriculum development and rural youth skill acquisition.",
  },
  {
    id: "tm-3",
    name: "Dr. Bishal Adhikari",
    role: "Health Specialist",
    email: "dr.bishal@sakshya.org.np",
    phone: "+977 9861345678",
    location: "Kaski / Pokhara",
    assignedProjects: ["Community Health & Nutrition Camp"],
    activeTasksCount: 3,
    completedTasksCount: 14,
    status: "Active",
    joinedDate: "10 Feb 2025",
    bio: "Public health physician supervising rural maternal care camps, diagnostics, and preventative health outreach.",
  },
  {
    id: "tm-4",
    name: "Pooja Gurung",
    role: "Logistics & Finance",
    email: "pooja.gurung@sakshya.org.np",
    phone: "+977 9801456789",
    location: "Pokhara",
    assignedProjects: ["Community Health & Nutrition Camp"],
    activeTasksCount: 2,
    completedTasksCount: 9,
    status: "Active",
    joinedDate: "01 Aug 2025",
    bio: "Oversees medical cold chain transport, local vendor procurement, and travel allowance disbursements.",
  },
  {
    id: "tm-5",
    name: "Dipendra Shahi",
    role: "Regional Engineer",
    email: "dipendra.shahi@sakshya.org.np",
    phone: "+977 9871567890",
    location: "Jumla / Karnali",
    assignedProjects: ["Karnali Safe Drinking Water Initiative"],
    activeTasksCount: 1,
    completedTasksCount: 22,
    status: "Active",
    joinedDate: "15 Jun 2024",
    bio: "Civil and water sanitation engineer coordinating gravity-flow supply schemes and community water committees.",
  },
  {
    id: "tm-6",
    name: "Sunita Chaudhary",
    role: "Agronomist",
    email: "sunita.chaudhary@sakshya.org.np",
    phone: "+977 9812678901",
    location: "Lumbini / Nawalparasi",
    assignedProjects: ["Community Climate Resilient Farming"],
    activeTasksCount: 3,
    completedTasksCount: 8,
    status: "Active",
    joinedDate: "05 Nov 2025",
    bio: "Expert in agroforestry, flood-resilient crop varieties, and community seedling nurseries.",
  },
  {
    id: "tm-7",
    name: "Karan KC",
    role: "Field Officer",
    email: "karan.kc@sakshya.org.np",
    phone: "+977 9841789012",
    location: "Nawalparasi",
    assignedProjects: ["Community Climate Resilient Farming"],
    activeTasksCount: 1,
    completedTasksCount: 6,
    status: "On Leave",
    joinedDate: "10 Dec 2025",
    bio: "Field mobilizer organizing farmer self-help groups and demonstration plots.",
  },
];

const roleStyles: Record<TeamRole, string> = {
  "Project Lead": "bg-purple-50 text-purple-700 border-purple-200",
  "Field Officer": "bg-blue-50 text-blue-700 border-blue-200",
  "Regional Engineer": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Health Specialist": "bg-rose-50 text-rose-700 border-rose-200",
  "Logistics & Finance": "bg-amber-50 text-amber-700 border-amber-200",
  Agronomist: "bg-teal-50 text-teal-700 border-teal-200",
};

export default function TeamManagementPage() {
  const roleFilterId = useId();
  const projectFilterId = useId();

  const [team, setTeam] = useState<StaffMember[]>(initialTeam);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<"All" | TeamRole>("All");
  const [selectedProject, setSelectedProject] = useState("All");

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingMember, setViewingMember] = useState<StaffMember | null>(null);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);

  // Form State: Add Member
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<TeamRole>("Field Officer");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newLocation, setNewLocation] = useState("Kathmandu");
  const [newProject, setNewProject] = useState("Rural Student Digital Literacy");
  const [newBio, setNewBio] = useState("");

  // Summaries
  const totalStaff = team.length;
  const activeStaff = team.filter((m) => m.status === "Active").length;
  const projectLeads = team.filter((m) => m.role === "Project Lead").length;
  const totalActiveTasks = team.reduce((acc, curr) => acc + curr.activeTasksCount, 0);

  const roleList: TeamRole[] = [
    "Project Lead",
    "Field Officer",
    "Regional Engineer",
    "Health Specialist",
    "Logistics & Finance",
    "Agronomist",
  ];

  const projectList = Array.from(new Set(team.flatMap((m) => m.assignedProjects)));

  // Filtered Team
  const filteredTeam = team.filter((m) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.role.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesRole = selectedRole === "All" || m.role === selectedRole;
    const matchesProject =
      selectedProject === "All" || m.assignedProjects.includes(selectedProject);

    return matchesSearch && matchesRole && matchesProject;
  });

  // Handle Add Member
  function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;

    const created: StaffMember = {
      id: `tm-${Date.now()}`,
      name: newName.trim(),
      role: newRole,
      email: newEmail.trim(),
      phone: newPhone.trim() || "+977 9800000000",
      location: newLocation.trim() || "Field Office",
      assignedProjects: [newProject],
      activeTasksCount: 1,
      completedTasksCount: 0,
      status: "Active",
      joinedDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      bio: newBio.trim() || "Project team member assigned to field operations.",
    };

    setTeam([created, ...team]);
    setIsAddModalOpen(false);
    setNewName("");
    setNewEmail("");
    setNewPhone("");
    setNewBio("");
  }

  // Handle Save Edit
  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMember) return;

    setTeam((prev) =>
      prev.map((m) => (m.id === editingMember.id ? editingMember : m))
    );
    setEditingMember(null);
  }

  return (
    <>
      <ManagerTopBar
        title="Project Staff & Field Teams"
        subtitle="Manage project team rosters, roles, contact directories, and task allocations"
        searchPlaceholder="Search staff by name, email, location, role..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Staff */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Team</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{totalStaff}</span>
              <span className="text-xs text-slate-400">Field & office staff</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Users className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Active in Field */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Active in Field</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{activeStaff}</span>
              <span className="text-xs text-emerald-600 font-medium">Currently on operational duty</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <UserCheck className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Project Leads */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Project Leads</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{projectLeads}</span>
              <span className="text-xs text-purple-600 font-medium">Managing project portfolios</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
              <Briefcase className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Active Workload */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tasks Assigned</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{totalActiveTasks}</span>
              <span className="text-xs text-blue-600 font-medium">Active work units in execution</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <ListTodo className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search staff by name, email, role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* Role Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor={roleFilterId} className="text-xs font-semibold text-slate-500">
                Role:
              </label>
              <select
                id={roleFilterId}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as "All" | TeamRole)}
                aria-label="Filter staff by role"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Roles</option>
                {roleList.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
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
                aria-label="Filter staff by project"
                className="max-w-[180px] truncate rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Projects</option>
                {projectList.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset */}
            {(searchQuery || selectedRole !== "All" || selectedProject !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedRole("All");
                  setSelectedProject("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          {/* Add Staff Button */}
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Team Member
          </button>
        </div>

        {/* Staff Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Staff Directory & Project Assignments ({filteredTeam.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredTeam.length} of {team.length} staff
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Staff Member</th>
                  <th className="px-6 py-3.5">Role</th>
                  <th className="px-6 py-3.5">Assigned Projects</th>
                  <th className="px-6 py-3.5">Contact Details</th>
                  <th className="px-6 py-3.5">Workload</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTeam.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No staff members found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search keywords.</p>
                    </td>
                  </tr>
                ) : (
                  filteredTeam.map((member) => {
                    const rStyle = roleStyles[member.role];

                    return (
                      <tr key={member.id} className="hover:bg-slate-50/60 transition group">
                        {/* Member */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 font-bold text-sm border border-blue-200/70">
                              {member.name.charAt(0)}
                            </span>
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                                {member.name}
                              </span>
                              <span className="text-xs text-slate-400">{member.location}</span>
                            </div>
                          </div>
                        </td>

                        {/* Role */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold border ${rStyle}`}
                          >
                            {member.role}
                          </span>
                        </td>

                        {/* Projects */}
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {member.assignedProjects.map((p) => (
                              <span
                                key={p}
                                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700 font-medium"
                              >
                                <FolderKanban className="h-3 w-3 text-slate-400" />
                                {p}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Contact */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col text-xs text-slate-600">
                            <span className="flex items-center gap-1 text-slate-800">
                              <Mail className="h-3 w-3 text-slate-400" />
                              {member.email}
                            </span>
                            <span className="flex items-center gap-1 text-slate-400 mt-0.5">
                              <Phone className="h-3 w-3 text-slate-400" />
                              {member.phone}
                            </span>
                          </div>
                        </td>

                        {/* Workload */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-bold text-blue-600">{member.activeTasksCount} active</span>
                            <span className="text-slate-400">· {member.completedTasksCount} done</span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${
                              member.status === "Active"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                                : "bg-amber-50 text-amber-700 border-amber-200/60"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                member.status === "Active" ? "bg-emerald-500" : "bg-amber-500"
                              }`}
                            />
                            {member.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Edit */}
                            <button
                              type="button"
                              onClick={() => setEditingMember(member)}
                              title="Edit Member Details"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition cursor-pointer"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>

                            {/* View Details */}
                            <button
                              type="button"
                              onClick={() => setViewingMember(member)}
                              title="View Staff Profile"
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

      {/* MODAL 1: Add Team Member */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Plus className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Add New Team Member</h3>
                  <p className="text-xs text-slate-500">Register field officer or manager in project workspace</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bibek Shrestha"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Operational Role
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as TeamRole)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {roleList.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Primary Project
                  </label>
                  <select
                    value={newProject}
                    onChange={(e) => setNewProject(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {projectList.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="e.g. bibek@sakshya.org.np"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Mobile Phone
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+977 98..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Station / Duty Location
                </label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="e.g. Pokhara Field Base"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Professional Profile Summary
                </label>
                <textarea
                  rows={2}
                  value={newBio}
                  onChange={(e) => setNewBio(e.target.value)}
                  placeholder="Qualifications, expertise, and previous field credentials..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Save Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: View Member Details */}
      {viewingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white font-bold text-sm">
                  {viewingMember.name.charAt(0)}
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{viewingMember.name}</h3>
                  <p className="text-xs text-slate-500">{viewingMember.role} · {viewingMember.location}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingMember(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4 text-sm">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Professional Bio</span>
                <p className="text-slate-700 mt-1">{viewingMember.bio}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Email Address</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{viewingMember.email}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Phone Number</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{viewingMember.phone}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Joined Organization</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{viewingMember.joinedDate}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Current Workload</span>
                  <p className="font-semibold text-blue-600 mt-0.5">
                    {viewingMember.activeTasksCount} Active · {viewingMember.completedTasksCount} Done
                  </p>
                </div>
              </div>

              <div>
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-1.5">
                  Assigned Project Portfolios
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {viewingMember.assignedProjects.map((p) => (
                    <span
                      key={p}
                      className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 border border-blue-200"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={() => setViewingMember(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Edit Member */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">Edit Staff Member Profile</h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editingMember.name}
                  onChange={(e) => setEditingMember({ ...editingMember, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Role
                  </label>
                  <select
                    value={editingMember.role}
                    onChange={(e) => setEditingMember({ ...editingMember, role: e.target.value as TeamRole })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {roleList.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Status
                  </label>
                  <select
                    value={editingMember.status}
                    onChange={(e) => setEditingMember({ ...editingMember, status: e.target.value as "Active" | "On Leave" })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    <option value="Active">Active Duty</option>
                    <option value="On Leave">On Leave</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Email
                  </label>
                  <input
                    type="email"
                    value={editingMember.email}
                    onChange={(e) => setEditingMember({ ...editingMember, email: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={editingMember.phone}
                    onChange={(e) => setEditingMember({ ...editingMember, phone: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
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
