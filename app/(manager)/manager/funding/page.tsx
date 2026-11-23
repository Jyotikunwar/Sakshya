"use client";

import { useId, useState } from "react";
import {
  Coins,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  RotateCcw,
  Eye,
  X,
  Check,
  FolderKanban,
  FileCheck2,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

export type FundingStatus = "Received" | "Pending" | "Pledged";

export type GrantInstallment = {
  installmentNumber: number;
  amount: number;
  dueDate: string;
  status: "Received" | "Pending";
  receivedDate?: string;
};

export type FundingGrant = {
  id: string;
  grantCode: string;
  donorName: string;
  donorType: "Multilateral" | "Bilateral / Embassy" | "International INGO" | "Private Philanthropy";
  projectName: string;
  projectCode: string;
  pledgedAmount: number;
  receivedAmount: number;
  grantStartDate: string;
  grantEndDate: string;
  status: FundingStatus;
  contactPerson: string;
  contactEmail: string;
  agreementDocument: string;
  installments: GrantInstallment[];
};

const initialGrants: FundingGrant[] = [
  {
    id: "g1",
    grantCode: "GRT-UNESCO-2025",
    donorName: "UNESCO Education Fund",
    donorType: "Multilateral",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    pledgedAmount: 1200000,
    receivedAmount: 1000000,
    grantStartDate: "01 Jan 2026",
    grantEndDate: "30 Jun 2026",
    status: "Received",
    contactPerson: "Elena Rostova",
    contactEmail: "e.rostova@unesco.org",
    agreementDocument: "UNESCO_Grant_Agreement_2026.pdf",
    installments: [
      { installmentNumber: 1, amount: 600000, dueDate: "15 Jan 2026", status: "Received", receivedDate: "14 Jan 2026" },
      { installmentNumber: 2, amount: 400000, dueDate: "15 Mar 2026", status: "Received", receivedDate: "12 Mar 2026" },
      { installmentNumber: 3, amount: 200000, dueDate: "15 Jun 2026", status: "Pending" },
    ],
  },
  {
    id: "g2",
    grantCode: "GRT-GWT-WATER-04",
    donorName: "Global Water Trust",
    donorType: "International INGO",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    pledgedAmount: 1500000,
    receivedAmount: 1500000,
    grantStartDate: "01 Aug 2025",
    grantEndDate: "28 Feb 2026",
    status: "Received",
    contactPerson: "Arthur Campbell",
    contactEmail: "arthur@globalwatertrust.org",
    agreementDocument: "GWT_Karnali_Water_MOU.pdf",
    installments: [
      { installmentNumber: 1, amount: 750000, dueDate: "10 Aug 2025", status: "Received", receivedDate: "08 Aug 2025" },
      { installmentNumber: 2, amount: 750000, dueDate: "15 Jan 2026", status: "Received", receivedDate: "12 Jan 2026" },
    ],
  },
  {
    id: "g3",
    grantCode: "GRT-HEALTH-UNICEF-09",
    donorName: "UNICEF Maternal Care Grant",
    donorType: "Multilateral",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    pledgedAmount: 850000,
    receivedAmount: 500000,
    grantStartDate: "01 Feb 2026",
    grantEndDate: "31 Jul 2026",
    status: "Pending",
    contactPerson: "Dr. Sun-Hee Park",
    contactEmail: "spark@unicef.org",
    agreementDocument: "UNICEF_MaternalHealth_Pokhara.pdf",
    installments: [
      { installmentNumber: 1, amount: 500000, dueDate: "05 Feb 2026", status: "Received", receivedDate: "06 Feb 2026" },
      { installmentNumber: 2, amount: 350000, dueDate: "30 May 2026", status: "Pending" },
    ],
  },
  {
    id: "g4",
    grantCode: "GRT-CLIMATE-SDC-22",
    donorName: "Swiss Agency for Development (SDC)",
    donorType: "Bilateral / Embassy",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    pledgedAmount: 2000000,
    receivedAmount: 1200000,
    grantStartDate: "01 Jan 2026",
    grantEndDate: "31 Dec 2026",
    status: "Received",
    contactPerson: "Marc Zimmermann",
    contactEmail: "marc.zimmermann@eda.admin.ch",
    agreementDocument: "SDC_Agroforestry_Agreement_2026.pdf",
    installments: [
      { installmentNumber: 1, amount: 1200000, dueDate: "15 Jan 2026", status: "Received", receivedDate: "18 Jan 2026" },
      { installmentNumber: 2, amount: 800000, dueDate: "01 Jul 2026", status: "Pending" },
    ],
  },
  {
    id: "g5",
    grantCode: "GRT-NEP-YOUTH-01",
    donorName: "Himalayan Future Foundation",
    donorType: "Private Philanthropy",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    pledgedAmount: 500000,
    receivedAmount: 0,
    grantStartDate: "01 Jul 2026",
    grantEndDate: "31 Dec 2026",
    status: "Pledged",
    contactPerson: "Prashant Karki",
    contactEmail: "prashant@himalayanfuture.org",
    agreementDocument: "HFF_Pledge_Letter_Signed.pdf",
    installments: [
      { installmentNumber: 1, amount: 500000, dueDate: "01 Jul 2026", status: "Pending" },
    ],
  },
];

const statusStyles: Record<FundingStatus, { badge: string; dot: string }> = {
  Received: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
  },
  Pending: {
    badge: "bg-amber-50 text-amber-700 border-amber-200/60",
    dot: "bg-amber-500",
  },
  Pledged: {
    badge: "bg-blue-50 text-blue-700 border-blue-200/60",
    dot: "bg-blue-600",
  },
};

const npr = (val: number) => `NPR ${val.toLocaleString("en-IN")}`;

export default function FundingPage() {
  const statusFilterId = useId();
  const projectFilterId = useId();

  const [grants, setGrants] = useState<FundingGrant[]>(initialGrants);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"All" | FundingStatus>("All");
  const [selectedProject, setSelectedProject] = useState("All");

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingGrant, setViewingGrant] = useState<FundingGrant | null>(null);
  const [recordingDisbursementGrant, setRecordingDisbursementGrant] = useState<FundingGrant | null>(null);
  const [disbursementAmount, setDisbursementAmount] = useState<number>(200000);

  // Form State: Add Grant
  const [newDonorName, setNewDonorName] = useState("");
  const [newDonorType, setNewDonorType] = useState<FundingGrant["donorType"]>("Multilateral");
  const [newProject, setNewProject] = useState("Rural Student Digital Literacy");
  const [newPledgedAmount, setNewPledgedAmount] = useState<number>(500000);
  const [newContactPerson, setNewContactPerson] = useState("");
  const [newContactEmail, setNewContactEmail] = useState("");
  const [newStartDate, setNewStartDate] = useState("01 Jul 2026");
  const [newEndDate, setNewEndDate] = useState("31 Dec 2026");

  // Summaries
  const totalPledged = grants.reduce((sum, g) => sum + g.pledgedAmount, 0);
  const totalReceived = grants.reduce((sum, g) => sum + g.receivedAmount, 0);
  const totalPending = totalPledged - totalReceived;
  const uniqueDonorsCount = new Set(grants.map((g) => g.donorName)).size;

  // Filtered List
  const projectOptions = Array.from(new Set(grants.map((g) => g.projectName)));

  const filteredGrants = grants.filter((grant) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      grant.donorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      grant.grantCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      grant.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      grant.contactPerson.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = selectedStatus === "All" || grant.status === selectedStatus;
    const matchesProject = selectedProject === "All" || grant.projectName === selectedProject;

    return matchesSearch && matchesStatus && matchesProject;
  });

  // Handle Add Grant
  function handleAddGrant(e: React.FormEvent) {
    e.preventDefault();
    if (!newDonorName.trim() || newPledgedAmount <= 0) return;

    const newGrant: FundingGrant = {
      id: `g-${Date.now()}`,
      grantCode: `GRT-${newDonorName.slice(0, 4).toUpperCase()}-2026`,
      donorName: newDonorName.trim(),
      donorType: newDonorType,
      projectName: newProject,
      projectCode: "PRJ-001",
      pledgedAmount: Number(newPledgedAmount),
      receivedAmount: 0,
      grantStartDate: newStartDate,
      grantEndDate: newEndDate,
      status: "Pledged",
      contactPerson: newContactPerson.trim() || "Grant Officer",
      contactEmail: newContactEmail.trim() || "contact@donor.org",
      agreementDocument: "Grant_Agreement_Draft.pdf",
      installments: [
        {
          installmentNumber: 1,
          amount: Number(newPledgedAmount),
          dueDate: newStartDate,
          status: "Pending",
        },
      ],
    };

    setGrants([newGrant, ...grants]);
    setIsAddModalOpen(false);
    setNewDonorName("");
    setNewPledgedAmount(500000);
    setNewContactPerson("");
    setNewContactEmail("");
  }

  // Handle Record Disbursement
  function handleConfirmDisbursement(e: React.FormEvent) {
    e.preventDefault();
    if (!recordingDisbursementGrant || disbursementAmount <= 0) return;

    const updatedGrants = grants.map((g) => {
      if (g.id === recordingDisbursementGrant.id) {
        const newReceived = Math.min(g.receivedAmount + disbursementAmount, g.pledgedAmount);
        const newStatus: FundingStatus = newReceived >= g.pledgedAmount ? "Received" : "Pending";
        return {
          ...g,
          receivedAmount: newReceived,
          status: newStatus,
        };
      }
      return g;
    });

    setGrants(updatedGrants);
    setRecordingDisbursementGrant(null);
  }

  return (
    <>
      <ManagerTopBar
        title="Donor Grants & Funding Pipeline"
        subtitle="Manage funding commitments, tranche disbursements, donor agreements, and cash flow"
        searchPlaceholder="Search donor, grant ID, project, contact..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Pledged */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Pledged</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{npr(totalPledged)}</span>
              <span className="text-xs text-slate-400">Total contractual commitment</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Coins className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Received Funds */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Received to Bank</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{npr(totalReceived)}</span>
              <span className="text-xs text-emerald-600 font-medium">
                {((totalReceived / totalPledged) * 100).toFixed(1)}% disbursed
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Pending Tranches */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Pending Installments</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{npr(totalPending)}</span>
              <span className="text-xs text-amber-600 font-medium">Scheduled for milestone release</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <Clock className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Donors & Partners */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Active Donors</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{uniqueDonorsCount}</span>
              <span className="text-xs text-blue-600 font-medium">{grants.length} ongoing grants</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <Building2 className="h-5 w-5" />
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
                placeholder="Search donor, grant code, project..."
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
                onChange={(e) => setSelectedStatus(e.target.value as "All" | FundingStatus)}
                aria-label="Filter grants by status"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Received">Received</option>
                <option value="Pending">Pending</option>
                <option value="Pledged">Pledged</option>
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
                aria-label="Filter grants by project"
                className="max-w-[200px] truncate rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Projects</option>
                {projectOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset */}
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

          {/* Add Grant Button */}
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Record New Grant
          </button>
        </div>

        {/* Grants Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Grant Agreements & Tranche Status ({filteredGrants.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredGrants.length} of {grants.length} donor grants
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Donor & Grant Ref</th>
                  <th className="px-6 py-3.5">Linked Project</th>
                  <th className="px-6 py-3.5">Pledged Amount</th>
                  <th className="px-6 py-3.5">Disbursement Progress</th>
                  <th className="px-6 py-3.5">Term Window</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredGrants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <Coins className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No grant records found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search keywords.</p>
                    </td>
                  </tr>
                ) : (
                  filteredGrants.map((grant) => {
                    const st = statusStyles[grant.status];
                    const percentDisbursed =
                      grant.pledgedAmount > 0
                        ? Math.min(100, Math.round((grant.receivedAmount / grant.pledgedAmount) * 100))
                        : 0;

                    return (
                      <tr key={grant.id} className="hover:bg-slate-50/60 transition group">
                        {/* Donor */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-blue-600">{grant.grantCode}</span>
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                              {grant.donorName}
                            </span>
                            <span className="text-xs text-slate-400">{grant.donorType}</span>
                          </div>
                        </td>

                        {/* Project */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                            <FolderKanban className="h-3.5 w-3.5 text-slate-400" />
                            {grant.projectName}
                          </span>
                        </td>

                        {/* Pledged */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900 text-sm">{npr(grant.pledgedAmount)}</span>
                            <span className="text-xs text-emerald-600 font-medium">
                              Recv: {npr(grant.receivedAmount)}
                            </span>
                          </div>
                        </td>

                        {/* Progress */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1.5 w-32">
                            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                              <span>{percentDisbursed}%</span>
                              <span className="text-[11px] text-slate-400 font-normal">
                                {grant.installments.filter((i) => i.status === "Received").length}/
                                {grant.installments.length} tranches
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                                style={{ width: `${percentDisbursed}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Term Window */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col text-xs text-slate-600">
                            <span className="font-medium text-slate-800 flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {grant.grantStartDate}
                            </span>
                            <span className="text-slate-400">to {grant.grantEndDate}</span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {grant.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Record Disbursement */}
                            {grant.receivedAmount < grant.pledgedAmount && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRecordingDisbursementGrant(grant);
                                  setDisbursementAmount(grant.pledgedAmount - grant.receivedAmount);
                                }}
                                title="Record Cash Disbursement"
                                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 transition cursor-pointer"
                              >
                                <ArrowUpRight className="h-4 w-4" />
                              </button>
                            )}

                            {/* View Grant Agreement */}
                            <button
                              type="button"
                              onClick={() => setViewingGrant(grant)}
                              title="View Agreement & Tranche Details"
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

      {/* MODAL 1: Add New Grant */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Plus className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Record New Donor Grant</h3>
                  <p className="text-xs text-slate-500">Log contractual commitment and donor financing terms</p>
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

            <form onSubmit={handleAddGrant} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Donor / Agency Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. World Bank Sustainable Nepal Facility"
                  value={newDonorName}
                  onChange={(e) => setNewDonorName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Donor Classification
                  </label>
                  <select
                    value={newDonorType}
                    onChange={(e) => setNewDonorType(e.target.value as FundingGrant["donorType"])}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    <option value="Multilateral">Multilateral Agency</option>
                    <option value="Bilateral / Embassy">Bilateral / Embassy</option>
                    <option value="International INGO">International INGO</option>
                    <option value="Private Philanthropy">Private Philanthropy</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Designated Project
                  </label>
                  <select
                    value={newProject}
                    onChange={(e) => setNewProject(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {projectOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Pledged Grant Amount (NPR) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newPledgedAmount}
                    onChange={(e) => setNewPledgedAmount(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Donor Focal Person
                  </label>
                  <input
                    type="text"
                    value={newContactPerson}
                    onChange={(e) => setNewContactPerson(e.target.value)}
                    placeholder="e.g. Maya Tamang"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Focal Person Email
                  </label>
                  <input
                    type="email"
                    value={newContactEmail}
                    onChange={(e) => setNewContactEmail(e.target.value)}
                    placeholder="e.g. maya.tamang@donor.org"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Term End Date
                  </label>
                  <input
                    type="text"
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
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
                  Save Grant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: View Grant Details & Installments */}
      {viewingGrant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <span className="text-xs font-bold text-blue-600">{viewingGrant.grantCode}</span>
                <h3 className="text-base font-bold text-slate-900">{viewingGrant.donorName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingGrant(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4 text-sm">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-xs font-semibold text-slate-400">Project Designated:</span>
                    <p className="font-bold text-slate-900">{viewingGrant.projectName}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-semibold text-slate-400">Total Commitment:</span>
                    <p className="text-base font-extrabold text-blue-600">{npr(viewingGrant.pledgedAmount)}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Focal Representative</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{viewingGrant.contactPerson}</p>
                  <p className="text-slate-500">{viewingGrant.contactEmail}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Grant Duration</span>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {viewingGrant.grantStartDate} - {viewingGrant.grantEndDate}
                  </p>
                  <p className="text-emerald-600 font-medium">Status: {viewingGrant.status}</p>
                </div>
              </div>

              {/* Installments Table */}
              <div className="flex flex-col gap-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Tranche Disbursement Schedule ({viewingGrant.installments.length})
                </h4>
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2">Tranche</th>
                        <th className="px-3 py-2">Due Date</th>
                        <th className="px-3 py-2">Amount</th>
                        <th className="px-3 py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {viewingGrant.installments.map((inst) => (
                        <tr key={inst.installmentNumber}>
                          <td className="px-3 py-2 font-medium">Tranche #{inst.installmentNumber}</td>
                          <td className="px-3 py-2 text-slate-500">{inst.dueDate}</td>
                          <td className="px-3 py-2 font-bold text-slate-900">{npr(inst.amount)}</td>
                          <td className="px-3 py-2 text-right">
                            {inst.status === "Received" ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                <Check className="h-3 w-3" /> Received
                              </span>
                            ) : (
                              <span className="text-amber-600 font-semibold">Pending</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Legal File banner */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileCheck2 className="h-7 w-7 text-blue-600" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">{viewingGrant.agreementDocument}</p>
                    <p className="text-[11px] text-slate-400">Fully signed bilateral contract</p>
                  </div>
                </div>
                <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 border border-slate-200 shadow-2xs">
                  Download
                </span>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={() => setViewingGrant(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Record Disbursement */}
      {recordingDisbursementGrant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Record Tranche Disbursement</h3>
                <p className="text-xs text-slate-500">
                  {recordingDisbursementGrant.grantCode} · {recordingDisbursementGrant.donorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecordingDisbursementGrant(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmDisbursement} className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Received Amount to Deposit (NPR) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max={recordingDisbursementGrant.pledgedAmount - recordingDisbursementGrant.receivedAmount}
                  required
                  value={disbursementAmount}
                  onChange={(e) => setDisbursementAmount(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Remaining pending balance: {npr(recordingDisbursementGrant.pledgedAmount - recordingDisbursementGrant.receivedAmount)}
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setRecordingDisbursementGrant(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Confirm Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
