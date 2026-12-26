"use client";

import { useEffect, useState } from "react";
import FinanceTopBar from "@/components/Finance/FinanceTopBar";
import StatCard from "@/components/StatCard";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import { npr as formatNPR } from "@/lib/format";
import {
  getFinanceFundingData,
  type FinanceFundingPageData,
  type FinanceFundingRecord,
  type FinanceFundingStatus,
} from "@/app/actions/finance/funding";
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
  ExternalLink,
} from "lucide-react";

const statusStyles: Record<FinanceFundingStatus, string> = {
  Confirmed: "bg-green-50 text-green-700 ring-green-200",
  "Awaiting Confirmation": "bg-amber-50 text-amber-700 ring-amber-200",
  Disputed: "bg-red-50 text-red-700 ring-red-200",
  Withdrawn: "bg-slate-100 text-slate-600 ring-slate-200",
};

function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function StatusBadge({ status }: { status: FinanceFundingStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusStyles[status]}`}
    >
      {status}
    </span>
  );
}

export default function FinanceFundingPage() {
  const [data, setData] = useState<FinanceFundingPageData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [projectFilter, setProjectFilter] = useState("All");
  const [selectedFunding, setSelectedFunding] =
    useState<FinanceFundingRecord | null>(null);

  useEffect(() => {
    let active = true;
    getFinanceFundingData()
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          setLoadError(res.error);
          return;
        }
        setData(res.data);
        setLoadError(null);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load funding records. Please try again.");
      });
    return () => {
      active = false;
    };
  }, []);

  if (loadError) {
    return (
      <>
        <FinanceTopBar
          title="Funding Overview"
          subtitle="Monitor project funding records and donor confirmation status."
          showSearch={false}
        />
        <main className="p-6 sm:p-8">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs font-semibold text-rose-700">
            {loadError}
          </div>
        </main>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <FinanceTopBar
          title="Funding Overview"
          subtitle="Monitor project funding records and donor confirmation status."
          showSearch={false}
        />
        <PortalPageSkeleton />
      </>
    );
  }

  const { records, projects, totals } = data;

  const filteredRecords = records.filter((record) => {
    const searchText =
      `${record.referenceNo} ${record.projectCode} ${record.project} ${record.donor}`.toLowerCase();

    const matchesSearch = searchText.includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === "All" || record.status === statusFilter;
    const matchesProject =
      projectFilter === "All" || record.projectId === projectFilter;

    return matchesSearch && matchesStatus && matchesProject;
  });

  const projectFunding = projects.map((project) => ({
    ...project,
    percentage:
      project.budget > 0
        ? Math.min((project.confirmed / project.budget) * 100, 100)
        : 0,
  }));

  return (
    <>
      <FinanceTopBar
        title="Funding Overview"
        subtitle="Monitor project funding records and donor confirmation status."
        searchPlaceholder="Search funding, donors, or pages..."
        onSearch={setSearch}
        rightAction={
          <div className="hidden w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 sm:inline-flex">
            <Eye size={14} />
            View-only access
          </div>
        }
      />
      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        <div className="w-full space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Funding Recorded"
              value={formatNPR(totals.recorded)}
              note="Recorded by Project Manager"
              icon={<Wallet size={20} />}
              tone="blue"
            />
            <StatCard
              label="Donor Confirmed"
              value={formatNPR(totals.confirmed)}
              note="Confirmed contributions"
              icon={<CheckCircle2 size={20} />}
              tone="emerald"
            />
            <StatCard
              label="Awaiting Confirmation"
              value={formatNPR(totals.awaiting)}
              note="Waiting for donor response"
              icon={<Clock size={20} />}
              tone="amber"
              highlight={totals.awaiting > 0}
            />
            <StatCard
              label="Disputed Funding"
              value={formatNPR(totals.disputed)}
              note="Requires follow-up"
              icon={<AlertCircle size={20} />}
              tone="rose"
              danger={totals.disputed > 0}
            />
          </div>

          {/* Funding Records */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 p-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Funding Records
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Live funding entries for your organization added by Project Managers.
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
                    <option value="Withdrawn">Withdrawn</option>
                  </select>
                </div>
              </div>

              <div className="mt-4">
                <select
                  value={projectFilter}
                  onChange={(e) => setProjectFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 sm:w-80"
                >
                  <option value="All">All Projects</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.code} · {project.name}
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
                      key={record.referenceNo}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4 font-medium text-blue-600">
                        {record.referenceNo}
                      </td>

                      <td className="px-5 py-4">
                        <p className="max-w-xs font-medium text-slate-900">
                          {record.projectCode} · {record.project}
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
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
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
              Showing {filteredRecords.length} of {records.length} funding
              records
            </div>
          </section>

          {/* Project-wise Funding */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-5">
              <h2 className="text-base font-bold text-slate-900">
                Project-wise Funding
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Compare recorded and donor-confirmed funding against each project&apos;s budget.
              </p>
            </div>

            {projectFunding.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No active projects found for your organization.
              </p>
            ) : (
              <div className="space-y-5">
                {projectFunding.map((project) => (
                  <div key={project.id}>
                    <div className="mb-2 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <p className="text-sm font-medium text-slate-800">
                        {project.code} · {project.name}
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
            )}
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
                    {selectedFunding.referenceNo}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-slate-900">
                    Funding Details
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {selectedFunding.projectCode} · {selectedFunding.project}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedFunding(null)}
                  className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100"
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
                    value={`${selectedFunding.projectCode} · ${selectedFunding.project}`}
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

                {(selectedFunding.receipt || selectedFunding.receiptUrl) && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                    <div className="flex items-center gap-3">
                      <FileText size={20} className="text-slate-500" />
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          Supporting Document
                        </p>
                        <p className="text-xs text-slate-500">
                          {selectedFunding.receipt || "Payment proof attached"}
                        </p>
                      </div>
                    </div>
                    {selectedFunding.receiptUrl ? (
                      <a
                        href={selectedFunding.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-slate-50"
                      >
                        <ExternalLink size={13} />
                        Open proof
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">View-only</span>
                    )}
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
                  className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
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
