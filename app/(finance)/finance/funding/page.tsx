
"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Eye,
  Wallet,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  FileText,
  CalendarDays,
  Building2,
  FolderKanban,
  ArrowUpRight,
} from "lucide-react";

type FundingStatus =
  | "Confirmed"
  | "Awaiting Confirmation"
  | "Disputed"
  | "Under Review"
  | "Resolved";

type FundingRecord = {
  id: string;
  project: string;
  donor: string;
  amount: number;
  date: string;
  paymentMethod: string;
  transactionReference: string;
  status: FundingStatus;
  recordedBy: string;
  donorConfirmationDate?: string;
  receipt?: string;
  disputeReason?: string;
  notes?: string;
};

const fundingRecords: FundingRecord[] = [
  {
    id: "FND-001",
    project: "Rural Student Digital Literacy",
    donor: "Sita Foundation",
    amount: 500000,
    date: "2026-11-20",
    paymentMethod: "Bank Transfer",
    transactionReference: "TXN-SF-20261120",
    status: "Confirmed",
    recordedBy: "Sita Sharma",
    donorConfirmationDate: "2026-11-22",
    receipt: "Funding Receipt - FND-001.pdf",
    notes: "Funding for digital literacy activities.",
  },
  {
    id: "FND-002",
    project: "Community Health & Nutrition Camp",
    donor: "ABC Foundation",
    amount: 300000,
    date: "2026-11-28",
    paymentMethod: "Bank Transfer",
    transactionReference: "TXN-ABC-20261128",
    status: "Awaiting Confirmation",
    recordedBy: "Sita Sharma",
    receipt: "Funding Receipt - FND-002.pdf",
  },
  {
    id: "FND-003",
    project: "Community Climate Resilient Farming",
    donor: "Global Aid Nepal",
    amount: 200000,
    date: "2026-11-25",
    paymentMethod: "Cheque",
    transactionReference: "CHQ-GAN-003",
    status: "Disputed",
    recordedBy: "Sita Sharma",
    receipt: "Funding Receipt - FND-003.pdf",
    disputeReason: "Donor reported that the recorded amount does not match their contribution.",
  },
  {
    id: "FND-004",
    project: "Karnali Safe Drinking Water Initiative",
    donor: "Water for All",
    amount: 400000,
    date: "2026-11-18",
    paymentMethod: "Bank Transfer",
    transactionReference: "TXN-WFA-20261118",
    status: "Confirmed",
    recordedBy: "Sita Sharma",
    donorConfirmationDate: "2026-11-19",
    receipt: "Funding Receipt - FND-004.pdf",
  },
  {
    id: "FND-005",
    project: "Rural Student Digital Literacy",
    donor: "Education Support Nepal",
    amount: 250000,
    date: "2026-11-30",
    paymentMethod: "Bank Transfer",
    transactionReference: "TXN-ESN-20261130",
    status: "Awaiting Confirmation",
    recordedBy: "Sita Sharma",
    receipt: "Funding Receipt - FND-005.pdf",
  },
];

const projectBudgets = [
  {
    name: "Rural Student Digital Literacy",
    budget: 1600000,
  },
  {
    name: "Community Health & Nutrition Camp",
    budget: 1600000,
  },
  {
    name: "Community Climate Resilient Farming",
    budget: 1200000,
  },
  {
    name: "Karnali Safe Drinking Water Initiative",
    budget: 800000,
  },
];

const statusStyles: Record<FundingStatus, string> = {
  Confirmed: "bg-green-50 text-green-700 ring-green-200",
  "Awaiting Confirmation": "bg-amber-50 text-amber-700 ring-amber-200",
  Disputed: "bg-red-50 text-red-700 ring-red-200",
  "Under Review": "bg-blue-50 text-blue-700 ring-blue-200",
  Resolved: "bg-slate-100 text-slate-700 ring-slate-200",
};

function formatNPR(amount: number) {
  return `NPR ${amount.toLocaleString("en-IN")}`;
}

function formatDate(date: string) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function StatusBadge({ status }: { status: FundingStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusStyles[status]}`}
    >
      {status}
    </span>
  );
}

export default function FinanceFundingPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [projectFilter, setProjectFilter] = useState("All");
  const [selectedFunding, setSelectedFunding] =
    useState<FundingRecord | null>(null);

  const totalRecorded = fundingRecords.reduce(
    (total, record) => total + record.amount,
    0
  );

  const confirmedFunding = fundingRecords
    .filter((record) => record.status === "Confirmed")
    .reduce((total, record) => total + record.amount, 0);

  const awaitingFunding = fundingRecords
    .filter((record) => record.status === "Awaiting Confirmation")
    .reduce((total, record) => total + record.amount, 0);

  const disputedFunding = fundingRecords
    .filter((record) => record.status === "Disputed")
    .reduce((total, record) => total + record.amount, 0);

  const filteredRecords = useMemo(() => {
    return fundingRecords.filter((record) => {
      const searchText =
        `${record.id} ${record.project} ${record.donor}`.toLowerCase();

      const matchesSearch = searchText.includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "All" || record.status === statusFilter;

      const matchesProject =
        projectFilter === "All" || record.project === projectFilter;

      return matchesSearch && matchesStatus && matchesProject;
    });
  }, [search, statusFilter, projectFilter]);

  const projectFunding = projectBudgets.map((project) => {
    const records = fundingRecords.filter(
      (record) => record.project === project.name
    );

    const recorded = records.reduce(
      (total, record) => total + record.amount,
      0
    );

    const confirmed = records
      .filter((record) => record.status === "Confirmed")
      .reduce((total, record) => total + record.amount, 0);

    const awaiting = records
      .filter((record) => record.status === "Awaiting Confirmation")
      .reduce((total, record) => total + record.amount, 0);

    return {
      ...project,
      recorded,
      confirmed,
      awaiting,
      percentage:
        project.budget > 0
          ? Math.min((confirmed / project.budget) * 100, 100)
          : 0,
    };
  });

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Funding Overview
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Monitor project funding records and donor confirmation status.
            </p>
          </div>

          <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
            <Eye size={16} />
            View-only access
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Funding Recorded"
            amount={totalRecorded}
            description="Recorded by Project Manager"
            icon={<Wallet size={20} />}
            iconClass="bg-blue-50 text-blue-600"
          />

          <SummaryCard
            title="Donor Confirmed"
            amount={confirmedFunding}
            description="Confirmed contributions"
            icon={<CheckCircle2 size={20} />}
            iconClass="bg-green-50 text-green-600"
          />

          <SummaryCard
            title="Awaiting Confirmation"
            amount={awaitingFunding}
            description="Waiting for donor response"
            icon={<Clock size={20} />}
            iconClass="bg-amber-50 text-amber-600"
          />

          <SummaryCard
            title="Disputed Funding"
            amount={disputedFunding}
            description="Requires follow-up"
            icon={<AlertCircle size={20} />}
            iconClass="bg-red-50 text-red-600"
          />
        </div>

        {/* Funding Records */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Funding Records
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Funding entries added by Project Managers.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search funding..."
                    className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:w-56"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                >
                  <option value="All">All Statuses</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Awaiting Confirmation">
                    Awaiting Confirmation
                  </option>
                  <option value="Disputed">Disputed</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            </div>

            <div className="mt-4">
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 sm:w-72"
              >
                <option value="All">All Projects</option>
                {projectBudgets.map((project) => (
                  <option key={project.name} value={project.name}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Funding ID</th>
                  <th className="px-5 py-3 font-medium">Project / Donor</th>
                  <th className="px-5 py-3 font-medium">Recorded Date</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Details</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((record) => (
                  <tr
                    key={record.id}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="px-5 py-4 font-medium text-blue-600">
                      {record.id}
                    </td>

                    <td className="px-5 py-4">
                      <p className="max-w-xs font-medium text-slate-900">
                        {record.project}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {record.donor}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {formatDate(record.date)}
                    </td>

                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {formatNPR(record.amount)}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={record.status} />
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => setSelectedFunding(record)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                      >
                        <Eye size={15} />
                        View
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredRecords.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No funding records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
            Showing {filteredRecords.length} of {fundingRecords.length} funding
            records
          </div>
        </section>

        {/* Project-wise Funding */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Project-wise Funding
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Compare recorded and donor-confirmed funding by project.
            </p>
          </div>

          <div className="space-y-5">
            {projectFunding.map((project) => (
              <div key={project.name}>
                <div className="mb-2 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <p className="text-sm font-medium text-slate-800">
                    {project.name}
                  </p>

                  <div className="flex flex-wrap gap-3 text-xs">
                    <span className="text-slate-500">
                      Recorded:{" "}
                      <strong className="text-slate-800">
                        {formatNPR(project.recorded)}
                      </strong>
                    </span>
                    <span className="text-green-700">
                      Confirmed: {formatNPR(project.confirmed)}
                    </span>
                    <span className="text-amber-700">
                      Awaiting: {formatNPR(project.awaiting)}
                    </span>
                  </div>
                </div>

                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-green-500 transition-all"
                    style={{ width: `${project.percentage}%` }}
                  />
                </div>

                <div className="mt-1 flex justify-between text-xs text-slate-400">
                  <span>
                    Confirmed funding: {project.percentage.toFixed(1)}% of budget
                  </span>
                  <span>Budget: {formatNPR(project.budget)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Access Information */}
        <div className="flex items-start gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
          <Eye size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Read-only funding information</p>
            <p className="mt-1 text-blue-700">
              Funding is added by the Project Manager and confirmed or disputed
              by the donor. The Finance Officer can view funding records and
              confirmation status but cannot add or confirm funding.
            </p>
          </div>
        </div>
      </div>

      {/* Funding Details Modal */}
      {selectedFunding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 p-5">
              <div>
                <p className="text-sm font-medium text-blue-600">
                  {selectedFunding.id}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-slate-900">
                  Funding Details
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedFunding.project}
                </p>
              </div>

              <button
                onClick={() => setSelectedFunding(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close funding details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="flex flex-col justify-between gap-3 rounded-lg bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm text-slate-500">Funding Amount</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {formatNPR(selectedFunding.amount)}
                  </p>
                </div>
                <StatusBadge status={selectedFunding.status} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DetailItem
                  icon={<Building2 size={16} />}
                  label="Donor"
                  value={selectedFunding.donor}
                />
                <DetailItem
                  icon={<FolderKanban size={16} />}
                  label="Project"
                  value={selectedFunding.project}
                />
                <DetailItem
                  icon={<CalendarDays size={16} />}
                  label="Recorded Date"
                  value={formatDate(selectedFunding.date)}
                />
                <DetailItem
                  icon={<Wallet size={16} />}
                  label="Payment Method"
                  value={selectedFunding.paymentMethod}
                />
                <DetailItem
                  icon={<FileText size={16} />}
                  label="Transaction Reference"
                  value={selectedFunding.transactionReference}
                />
                <DetailItem
                  icon={<Building2 size={16} />}
                  label="Recorded By"
                  value={selectedFunding.recordedBy}
                />
              </div>

              {selectedFunding.donorConfirmationDate && (
                <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                  <p className="text-sm font-medium text-green-800">
                    Donor Confirmation
                  </p>
                  <p className="mt-1 text-sm text-green-700">
                    Confirmed on{" "}
                    {formatDate(selectedFunding.donorConfirmationDate)}
                  </p>
                </div>
              )}

              {selectedFunding.disputeReason && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="text-sm font-medium text-red-800">
                    Donor Dispute Reason
                  </p>
                  <p className="mt-1 text-sm text-red-700">
                    {selectedFunding.disputeReason}
                  </p>
                </div>
              )}

              {selectedFunding.receipt && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center gap-3">
                    <FileText size={20} className="text-slate-500" />
                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        Supporting Document
                      </p>
                      <p className="text-xs text-slate-500">
                        {selectedFunding.receipt}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-400">View-only</span>
                </div>
              )}

              {selectedFunding.notes && (
                <div>
                  <p className="text-sm font-medium text-slate-700">Notes</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {selectedFunding.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-slate-200 p-5">
              <button
                onClick={() => setSelectedFunding(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  amount,
  description,
  icon,
  iconClass,
}: {
  title: string;
  amount: number;
  description: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {formatNPR(amount)}
          </p>
        </div>
        <div className={`rounded-lg p-2.5 ${iconClass}`}>{icon}</div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function DetailItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 text-xs text-slate-500">
        {icon}
        {label}
      </div>
      <p className="mt-1.5 break-words text-sm font-medium text-slate-800">
        {value}
      </p>
    </div>
  );
}
