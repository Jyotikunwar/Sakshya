"use client";

import { useId, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Search,
  RotateCcw,
  Eye,
  X,
  Check,
  FolderKanban,
  FileText,
  DollarSign,
  Calendar,
  Layers,
  ArrowRight,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

export type ApprovalType =
  | "Expense Approval"
  | "Activity Report Approval"
  | "Budget Revision Request"
  | "Project Scope Change";

export type ApprovalStatus = "Pending" | "Approved" | "Rejected";

export type ApprovalRequest = {
  id: string;
  code: string;
  type: ApprovalType;
  title: string;
  projectName: string;
  projectCode: string;
  submittedBy: string;
  submittedRole: string;
  submittedDate: string;
  status: ApprovalStatus;
  amount?: number;
  details: string;
  justification: string;
  decisionNote?: string;
  decisionDate?: string;
};

const initialApprovals: ApprovalRequest[] = [
  {
    id: "appr-1",
    code: "REQ-2026-01",
    type: "Expense Approval",
    title: "12x Refurbished Desktop PCs & Network Switch Procurement",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    submittedBy: "Sita Sharma",
    submittedRole: "Project Lead",
    submittedDate: "12 Jan 2026",
    status: "Approved",
    amount: 320000,
    details: "Bulk hardware procurement for setting up computer laboratories across 12 designated school wards in Nuwakot.",
    justification: "Three competitive quotations gathered. Selected vendor matches technical specs and offers free delivery and 1-year replacement warranty.",
    decisionNote: "Approved based on procurement committee minutes #4.",
    decisionDate: "14 Jan 2026",
  },
  {
    id: "appr-2",
    code: "REQ-2026-02",
    type: "Budget Revision Request",
    title: "Reallocate Travel Savings to Additional Nutritious Food Kits",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    submittedBy: "Dr. Bishal Adhikari",
    submittedRole: "Health Officer",
    submittedDate: "18 Feb 2026",
    status: "Pending",
    amount: 85000,
    details: "Transfer NPR 85,000 from local vehicle hire underspend into dietary supplement packages to reach 100 extra malnourished infants.",
    justification: "Field camp participation exceeded projections by 25%. Adequate surplus available in fuel & rental budget line.",
  },
  {
    id: "appr-3",
    code: "REQ-2026-03",
    type: "Activity Report Approval",
    title: "Quarterly Field Verification & Water Quality Handover Report",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    submittedBy: "Dipendra Shahi",
    submittedRole: "Regional Engineer",
    submittedDate: "20 Feb 2026",
    status: "Approved",
    details: "Final milestone activity report detailing bacteriological water tests, community tap-stand handover minutes, and signed maintenance agreements.",
    justification: "Mandatory milestone report required prior to requesting final donor grant disbursement tranche.",
    decisionNote: "Verified and validated with local water users committee.",
    decisionDate: "22 Feb 2026",
  },
  {
    id: "appr-4",
    code: "REQ-2026-04",
    type: "Project Scope Change",
    title: "Extend Project Completion Timeline by 45 Days Due to Floods",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    submittedBy: "Sunita Chaudhary",
    submittedRole: "Agronomist",
    submittedDate: "05 Mar 2026",
    status: "Pending",
    details: "Request extension of the agroforestry seedling planting cycle from 15 May to 30 June due to monsoon riverbank water-logging.",
    justification: "Heavy premature showers delayed sapling survival bed preparation. No extra cost involved.",
  },
  {
    id: "appr-5",
    code: "REQ-2026-05",
    type: "Expense Approval",
    title: "Emergency Diagnostic Medical Consumables Replenishment",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    submittedBy: "Pooja Gurung",
    submittedRole: "Logistics Coordinator",
    submittedDate: "10 Mar 2026",
    status: "Pending",
    amount: 62000,
    details: "Rapid procurement of glucose strips, lancets, and antiseptic solutions for Ward 4 health camp.",
    justification: "Patient footfall higher than estimated by local health post.",
  },
  {
    id: "appr-6",
    code: "REQ-2026-06",
    type: "Expense Approval",
    title: "International Aviation Consultant Flight Booking",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    submittedBy: "Sunita Chaudhary",
    submittedRole: "Agronomist",
    submittedDate: "01 Apr 2026",
    status: "Rejected",
    amount: 28000,
    details: "Airfare booking for external guest speaker without committee pre-approval.",
    justification: "Speaker invited on short notice for seminar.",
    decisionNote: "Flight tickets booked outside travel policy threshold and without prior requisition memo.",
    decisionDate: "03 Apr 2026",
  },
  {
    id: "appr-7",
    code: "REQ-2026-07",
    type: "Activity Report Approval",
    title: "Teacher Pedagogy Workshop Batch 1 Training Completion Log",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    submittedBy: "Ramesh Thapa",
    submittedRole: "Lead Educator",
    submittedDate: "16 Apr 2026",
    status: "Pending",
    details: "Submission of daily participant attendance sheets, test scores, and feedback evaluations for 38 certified school teachers.",
    justification: "Verification required to disburse trainer fee balance.",
  },
];

const typeStyles: Record<ApprovalType, { badge: string }> = {
  "Expense Approval": { badge: "bg-blue-50 text-blue-700 border-blue-200" },
  "Activity Report Approval": { badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  "Budget Revision Request": { badge: "bg-purple-50 text-purple-700 border-purple-200" },
  "Project Scope Change": { badge: "bg-amber-50 text-amber-700 border-amber-200" },
};

const statusStyles: Record<ApprovalStatus, { badge: string; dot: string }> = {
  Approved: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60", dot: "bg-emerald-500" },
  Pending: { badge: "bg-amber-50 text-amber-700 border-amber-200/60", dot: "bg-amber-500" },
  Rejected: { badge: "bg-rose-50 text-rose-700 border-rose-200/60", dot: "bg-rose-500" },
};

const npr = (v: number) => `NPR ${v.toLocaleString("en-IN")}`;

export default function ApprovalsPage() {
  const statusFilterId = useId();
  const typeFilterId = useId();
  const projectFilterId = useId();

  const [requests, setRequests] = useState<ApprovalRequest[]>(initialApprovals);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"All" | ApprovalStatus>("All");
  const [selectedType, setSelectedType] = useState<"All" | ApprovalType>("All");
  const [selectedProject, setSelectedProject] = useState("All");

  // Modals
  const [reviewingRequest, setReviewingRequest] = useState<ApprovalRequest | null>(null);
  const [decisionNotes, setDecisionNotes] = useState("");

  // Counts
  const totalCount = requests.length;
  const pendingCount = requests.filter((r) => r.status === "Pending").length;
  const approvedCount = requests.filter((r) => r.status === "Approved").length;
  const rejectedCount = requests.filter((r) => r.status === "Rejected").length;

  const projectList = Array.from(new Set(requests.map((r) => r.projectName)));
  const typeList: ApprovalType[] = [
    "Expense Approval",
    "Activity Report Approval",
    "Budget Revision Request",
    "Project Scope Change",
  ];

  // Filtered List
  const filteredRequests = requests.filter((req) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      req.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.submittedBy.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.projectName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = selectedStatus === "All" || req.status === selectedStatus;
    const matchesType = selectedType === "All" || req.type === selectedType;
    const matchesProject = selectedProject === "All" || req.projectName === selectedProject;

    return matchesSearch && matchesStatus && matchesType && matchesProject;
  });

  // Action handlers
  function handleDirectApprove(id: string) {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: "Approved",
              decisionNote: "Directly approved by Project Manager.",
              decisionDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
            }
          : r
      )
    );
  }

  function handleReviewApprove() {
    if (!reviewingRequest) return;
    setRequests((prev) =>
      prev.map((r) =>
        r.id === reviewingRequest.id
          ? {
              ...r,
              status: "Approved",
              decisionNote: decisionNotes.trim() || "Approved by Project Manager.",
              decisionDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
            }
          : r
      )
    );
    setReviewingRequest(null);
    setDecisionNotes("");
  }

  function handleReviewReject() {
    if (!reviewingRequest) return;
    if (!decisionNotes.trim()) {
      alert("Please provide a reason for rejection.");
      return;
    }
    setRequests((prev) =>
      prev.map((r) =>
        r.id === reviewingRequest.id
          ? {
              ...r,
              status: "Rejected",
              decisionNote: decisionNotes.trim(),
              decisionDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
            }
          : r
      )
    );
    setReviewingRequest(null);
    setDecisionNotes("");
  }

  return (
    <>
      <ManagerTopBar
        title="Approvals & Decision Desk"
        subtitle="Review operational change requests, expense authorizations, reports, and scope amendments"
        searchPlaceholder="Search approval ID, title, submitter, project..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Pending Approvals */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/20 p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Pending Approvals</span>
              <span className="text-2xl sm:text-3xl font-bold text-amber-900 tracking-tight">{pendingCount}</span>
              <span className="text-xs text-amber-700 font-medium">Awaiting your authorization</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 border border-amber-200">
              <Clock className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Approved Requests */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Approved Items</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{approvedCount}</span>
              <span className="text-xs text-emerald-600 font-medium">Clearance granted</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Rejected */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Rejected Items</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{rejectedCount}</span>
              <span className="text-xs text-rose-500 font-medium">Returned with notes</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <XCircle className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Total Requests */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Submissions</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{totalCount}</span>
              <span className="text-xs text-slate-400">All-time decision trail</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Layers className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Action Toolbar & Filters */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search requests, submitters, projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor={statusFilterId} className="text-xs font-semibold text-slate-500">
                Status:
              </label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as "All" | ApprovalStatus)}
                aria-label="Filter approvals by status"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending (Needs Action)</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            {/* Type Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor={typeFilterId} className="text-xs font-semibold text-slate-500">
                Type:
              </label>
              <select
                id={typeFilterId}
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as "All" | ApprovalType)}
                aria-label="Filter approvals by request type"
                className="max-w-[180px] truncate rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Request Types</option>
                {typeList.map((t) => (
                  <option key={t} value={t}>
                    {t}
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
                aria-label="Filter approvals by project"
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
            {(searchQuery || selectedStatus !== "All" || selectedType !== "All" || selectedProject !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("All");
                  setSelectedType("All");
                  setSelectedProject("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Requests Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Approval Queue & Request Trail ({filteredRequests.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredRequests.length} of {requests.length} submissions
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Request Ref & Title</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Submitted By</th>
                  <th className="px-6 py-3.5">Project</th>
                  <th className="px-6 py-3.5">Amount / Value</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <Clock className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No requests found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search keywords.</p>
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => {
                    const st = statusStyles[req.status];
                    const tStyle = typeStyles[req.type];

                    return (
                      <tr key={req.id} className="hover:bg-slate-50/60 transition group">
                        {/* Ref & Title */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-blue-600">{req.code}</span>
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                              {req.title}
                            </span>
                            <span className="text-xs text-slate-400 mt-0.5">Submitted on {req.submittedDate}</span>
                          </div>
                        </td>

                        {/* Request Type */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold border ${tStyle.badge}`}
                          >
                            {req.type}
                          </span>
                        </td>

                        {/* Submitted By */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200">
                              {req.submittedBy.charAt(0)}
                            </span>
                            <div className="flex flex-col">
                              <span className="text-xs font-semibold text-slate-900">{req.submittedBy}</span>
                              <span className="text-[11px] text-slate-500">{req.submittedRole}</span>
                            </div>
                          </div>
                        </td>

                        {/* Project */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                            <FolderKanban className="h-3.5 w-3.5 text-slate-400" />
                            {req.projectName}
                          </span>
                        </td>

                        {/* Amount / Value */}
                        <td className="px-6 py-4">
                          {req.amount !== undefined ? (
                            <span className="font-bold text-slate-900 text-sm">{npr(req.amount)}</span>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Timeline / Scope</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {req.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Direct Quick Approve if Pending */}
                            {req.status === "Pending" && (
                              <button
                                type="button"
                                onClick={() => handleDirectApprove(req.id)}
                                title="Quick Approve"
                                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 transition cursor-pointer"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            )}

                            {/* Review & Decision Modal */}
                            <button
                              type="button"
                              onClick={() => {
                                setReviewingRequest(req);
                                setDecisionNotes(req.decisionNote || "");
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition shadow-2xs cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              {req.status === "Pending" ? "Review & Decide" : "Details"}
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

      {/* MODAL: Review & Decision Modal */}
      {reviewingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <span className="text-xs font-bold text-blue-600">{reviewingRequest.code}</span>
                <h3 className="text-base font-bold text-slate-900">{reviewingRequest.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setReviewingRequest(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                <div>
                  <span className="text-xs text-slate-400">Request Type:</span>
                  <p className="font-bold text-slate-900">{reviewingRequest.type}</p>
                </div>
                {reviewingRequest.amount !== undefined && (
                  <div className="text-right">
                    <span className="text-xs text-slate-400">Financial Impact:</span>
                    <p className="text-base font-extrabold text-blue-600">{npr(reviewingRequest.amount)}</p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Project Designated</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{reviewingRequest.projectName}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Submitted By</span>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {reviewingRequest.submittedBy} ({reviewingRequest.submittedRole})
                  </p>
                  <p className="text-slate-400 mt-0.5">{reviewingRequest.submittedDate}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 p-3.5">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Description of Request
                </span>
                <p className="text-slate-700 mt-1">{reviewingRequest.details}</p>
              </div>

              <div className="rounded-xl border border-slate-100 p-3.5">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Justification & Supporting Arguments
                </span>
                <p className="text-slate-700 mt-1">{reviewingRequest.justification}</p>
              </div>

              {/* Decision Section */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 flex flex-col gap-3">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Manager Decision Note / Reason
                </label>
                <textarea
                  rows={2}
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  placeholder={
                    reviewingRequest.status === "Pending"
                      ? "Add approval note or state reason if rejecting..."
                      : "Manager notes recorded."
                  }
                  readOnly={reviewingRequest.status !== "Pending"}
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />

                {reviewingRequest.decisionDate && (
                  <p className="text-[11px] text-slate-400">
                    Decision logged on {reviewingRequest.decisionDate}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={() => setReviewingRequest(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>

              {reviewingRequest.status === "Pending" && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReviewReject}
                    className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject Request
                  </button>
                  <button
                    type="button"
                    onClick={handleReviewApprove}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Request
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
