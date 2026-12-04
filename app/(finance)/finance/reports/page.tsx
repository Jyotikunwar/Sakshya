
"use client";

import { useMemo, useState } from "react";
import {
  FileBarChart,
  Wallet,
  CheckCircle2,
  Receipt,
  TrendingUp,
  Download,
  Search,
  CalendarDays,
  Filter,
  FileText,
  ArrowUpRight,
} from "lucide-react";

type ReportType =
  | "Financial Summary"
  | "Budget vs Expenses"
  | "Funding Report"
  | "Expense Report"
  | "Shared Cost Report";

type Project = {
  name: string;
  budget: number;
  confirmedFunding: number;
  approvedExpenses: number;
  recordedFunding: number;
  awaitingFunding: number;
  disputedFunding: number;
  sharedCosts: number;
};

const projects: Project[] = [
  {
    name: "Rural Student Digital Literacy",
    budget: 1600000,
    confirmedFunding: 1400000,
    approvedExpenses: 385000,
    recordedFunding: 1650000,
    awaitingFunding: 250000,
    disputedFunding: 0,
    sharedCosts: 45000,
  },
  {
    name: "Community Health & Nutrition Camp",
    budget: 1600000,
    confirmedFunding: 1200000,
    approvedExpenses: 0,
    recordedFunding: 1200000,
    awaitingFunding: 0,
    disputedFunding: 0,
    sharedCosts: 12000,
  },
  {
    name: "Community Climate Resilient Farming",
    budget: 1200000,
    confirmedFunding: 1000000,
    approvedExpenses: 0,
    recordedFunding: 1200000,
    awaitingFunding: 0,
    disputedFunding: 200000,
    sharedCosts: 15000,
  },
  {
    name: "Karnali Safe Drinking Water Initiative",
    budget: 800000,
    confirmedFunding: 800000,
    approvedExpenses: 410000,
    recordedFunding: 800000,
    awaitingFunding: 0,
    disputedFunding: 0,
    sharedCosts: 12000,
  },
];

type Expense = {
  id: string;
  project: string;
  category: string;
  amount: number;
  date: string;
  status: "Approved" | "Pending" | "Rejected";
};

const expenses: Expense[] = [
  {
    id: "EXP-101",
    project: "Rural Student Digital Literacy",
    category: "Equipment",
    amount: 200000,
    date: "2026-02-05",
    status: "Approved",
  },
  {
    id: "EXP-102",
    project: "Rural Student Digital Literacy",
    category: "Training",
    amount: 185000,
    date: "2026-02-10",
    status: "Approved",
  },
  {
    id: "EXP-103",
    project: "Rural Student Digital Literacy",
    category: "Equipment",
    amount: 185000,
    date: "2026-02-18",
    status: "Pending",
  },
  {
    id: "EXP-104",
    project: "Community Health & Nutrition Camp",
    category: "Training",
    amount: 45000,
    date: "2026-02-20",
    status: "Pending",
  },
  {
    id: "EXP-105",
    project: "Karnali Safe Drinking Water Initiative",
    category: "Equipment",
    amount: 410000,
    date: "2026-02-15",
    status: "Approved",
  },
];

const sharedCostRecords = [
  {
    id: "SHC-001",
    project: "Community Climate Resilient Farming",
    category: "Office Internet",
    amount: 15000,
    date: "2026-02-01",
    status: "Approved",
  },
  {
    id: "SHC-002",
    project: "Rural Student Digital Literacy",
    category: "Field Transportation",
    amount: 45000,
    date: "2026-02-04",
    status: "Approved",
  },
  {
    id: "SHC-003",
    project: "Community Health & Nutrition Camp",
    category: "Office Electricity",
    amount: 12000,
    date: "2026-02-06",
    status: "Approved",
  },
  {
    id: "SHC-004",
    project: "Rural Student Digital Literacy",
    category: "Shared Water Expense",
    amount: 12000,
    date: "2026-02-12",
    status: "Pending",
  },
];

const reportTypes: ReportType[] = [
  "Financial Summary",
  "Budget vs Expenses",
  "Funding Report",
  "Expense Report",
  "Shared Cost Report",
];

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

function SummaryCard({
  title,
  value,
  description,
  icon,
  iconClass,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
        <div className={`rounded-lg p-2.5 ${iconClass}`}>{icon}</div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export default function FinancialReportsPage() {
  const [reportType, setReportType] =
    useState<ReportType>("Financial Summary");

  const [projectFilter, setProjectFilter] = useState("All Projects");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [generated, setGenerated] = useState(false);

  const filteredProjects = useMemo(() => {
    return projects.filter(
      (project) =>
        projectFilter === "All Projects" ||
        project.name === projectFilter
    );
  }, [projectFilter]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((expense) => {
      const matchesProject =
        projectFilter === "All Projects" ||
        expense.project === projectFilter;

      const matchesSearch =
        `${expense.id} ${expense.project} ${expense.category}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStart =
        !startDate || expense.date >= startDate;

      const matchesEnd =
        !endDate || expense.date <= endDate;

      return (
        matchesProject &&
        matchesSearch &&
        matchesStart &&
        matchesEnd
      );
    });
  }, [projectFilter, search, startDate, endDate]);

  const filteredSharedCosts = useMemo(() => {
    return sharedCostRecords.filter((record) => {
      const matchesProject =
        projectFilter === "All Projects" ||
        record.project === projectFilter;

      const matchesSearch =
        `${record.id} ${record.project} ${record.category}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStart =
        !startDate || record.date >= startDate;

      const matchesEnd =
        !endDate || record.date <= endDate;

      return (
        matchesProject &&
        matchesSearch &&
        matchesStart &&
        matchesEnd
      );
    });
  }, [projectFilter, search, startDate, endDate]);

  const totals = useMemo(() => {
    const budget = filteredProjects.reduce(
      (sum, project) => sum + project.budget,
      0
    );

    const confirmedFunding = filteredProjects.reduce(
      (sum, project) => sum + project.confirmedFunding,
      0
    );

    const approvedExpenses = filteredProjects.reduce(
      (sum, project) => sum + project.approvedExpenses,
      0
    );

    const recordedFunding = filteredProjects.reduce(
      (sum, project) => sum + project.recordedFunding,
      0
    );

    const awaitingFunding = filteredProjects.reduce(
      (sum, project) => sum + project.awaitingFunding,
      0
    );

    const disputedFunding = filteredProjects.reduce(
      (sum, project) => sum + project.disputedFunding,
      0
    );

    return {
      budget,
      confirmedFunding,
      approvedExpenses,
      recordedFunding,
      awaitingFunding,
      disputedFunding,
      remainingBudget: budget - approvedExpenses,
      remainingConfirmed: confirmedFunding - approvedExpenses,
    };
  }, [filteredProjects]);

  const reportRows = useMemo(() => {
    if (reportType === "Expense Report") {
      return filteredExpenses.map((expense) => ({
        id: expense.id,
        project: expense.project,
        category: expense.category,
        amount: expense.amount,
        date: expense.date,
        status: expense.status,
      }));
    }

    if (reportType === "Shared Cost Report") {
      return filteredSharedCosts.map((record) => ({
        id: record.id,
        project: record.project,
        category: record.category,
        amount: record.amount,
        date: record.date,
        status: record.status,
      }));
    }

    return filteredProjects.map((project) => ({
      project: project.name,
      budget: project.budget,
      recordedFunding: project.recordedFunding,
      confirmedFunding: project.confirmedFunding,
      awaitingFunding: project.awaitingFunding,
      disputedFunding: project.disputedFunding,
      approvedExpenses: project.approvedExpenses,
      remainingBudget:
        project.budget - project.approvedExpenses,
      remainingConfirmed:
        project.confirmedFunding - project.approvedExpenses,
    }));
  }, [
    reportType,
    filteredProjects,
    filteredExpenses,
    filteredSharedCosts,
  ]);

  function generateReport() {
    setGenerated(true);
  }

  function exportCSV() {
    const rows = reportRows;

    if (rows.length === 0) {
      alert("No report data available to export.");
      return;
    }

    const headers = Object.keys(rows[0]);

    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        headers
          .map((header) => {
            const value = String(
              (row as Record<string, unknown>)[header] ?? ""
            ).replace(/"/g, '""');

            return `"${value}"`;
          })
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${reportType
      .toLowerCase()
      .replaceAll(" ", "-")}-report.csv`;

    link.click();
    URL.revokeObjectURL(url);
  }

  const expenseTotal = filteredExpenses
    .filter((expense) => expense.status === "Approved")
    .reduce((sum, expense) => sum + expense.amount, 0);

  const pendingExpenseTotal = filteredExpenses
    .filter((expense) => expense.status === "Pending")
    .reduce((sum, expense) => sum + expense.amount, 0);

  const sharedCostTotal = filteredSharedCosts
    .filter((record) => record.status === "Approved")
    .reduce((sum, record) => sum + record.amount, 0);

  const chartMax = Math.max(
    ...filteredProjects.map((project => project.budget)),
    1
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Financial Reports
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review project finances and generate financial reports.
            </p>
          </div>

          <button
            onClick={exportCSV}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            <Download size={17} />
            Export CSV
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Project Budget"
            value={formatNPR(totals.budget)}
            description={`${filteredProjects.length} projects`}
            icon={<FileBarChart size={20} />}
            iconClass="bg-blue-50 text-blue-600"
          />

          <SummaryCard
            title="Confirmed Funding"
            value={formatNPR(totals.confirmedFunding)}
            description="Donor-confirmed funding"
            icon={<Wallet size={20} />}
            iconClass="bg-green-50 text-green-600"
          />

          <SummaryCard
            title="Approved Expenses"
            value={formatNPR(totals.approvedExpenses)}
            description="PM-approved spending"
            icon={<Receipt size={20} />}
            iconClass="bg-purple-50 text-purple-600"
          />

          <SummaryCard
            title="Remaining Confirmed Funds"
            value={formatNPR(totals.remainingConfirmed)}
            description="Confirmed funding minus approved expenses"
            icon={<TrendingUp size={20} />}
            iconClass="bg-amber-50 text-amber-600"
          />
        </div>

        {/* Report Filters */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center gap-2">
            <Filter size={18} className="text-slate-500" />
            <h2 className="font-semibold text-slate-900">
              Generate Financial Report
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Report Type
              </label>
              <select
                value={reportType}
                onChange={(e) => {
                  setReportType(e.target.value as ReportType);
                  setGenerated(false);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                {reportTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Project
              </label>
              <select
                value={projectFilter}
                onChange={(e) => {
                  setProjectFilter(e.target.value);
                  setGenerated(false);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                <option value="All Projects">All Projects</option>
                {projects.map((project) => (
                  <option key={project.name} value={project.name}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setGenerated(false);
                }}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setGenerated(false);
                }}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <p className="text-xs text-slate-500">
              Reports include approved expenses and donor-confirmed funding
              where applicable.
            </p>

            <button
              onClick={generateReport}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              <FileText size={16} />
              Generate Report
            </button>
          </div>
        </section>

        {/* Budget vs Expenses Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Budget vs Expenses
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Compare planned project budgets with approved spending.
            </p>
          </div>

          <div className="mb-4 flex flex-wrap gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
              Planned Budget
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-green-500" />
              Approved Expenses
            </span>
          </div>

          <div className="space-y-5">
            {filteredProjects.map((project) => (
              <div key={project.name}>
                <p className="mb-2 text-sm font-medium text-slate-800">
                  {project.name}
                </p>

                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{
                          width: `${(project.budget / chartMax) * 100}%`,
                        }}
                      />
                    </div>
                    <span className="w-28 text-right text-xs text-slate-500">
                      {formatNPR(project.budget)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-green-500"
                        style={{
                          width: `${(project.approvedExpenses / chartMax) * 100}%`,
                        }}
                      />
                    </div>
                    <span className="w-28 text-right text-xs text-slate-500">
                      {formatNPR(project.approvedExpenses)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Report Table */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {generated ? "Generated Report" : reportType}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {generated
                  ? `Report generated on ${new Date().toLocaleDateString("en-GB")}`
                  : "Preview of the selected financial report."}
              </p>
            </div>

            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search report..."
                className="rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  {reportType === "Expense Report" ||
                  reportType === "Shared Cost Report" ? (
                    <>
                      <th className="px-5 py-3 font-medium">Record ID</th>
                      <th className="px-5 py-3 font-medium">Project</th>
                      <th className="px-5 py-3 font-medium">Category</th>
                      <th className="px-5 py-3 font-medium">Date</th>
                      <th className="px-5 py-3 font-medium">Amount</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                    </>
                  ) : (
                    <>
                      <th className="px-5 py-3 font-medium">Project</th>
                      <th className="px-5 py-3 font-medium">Budget</th>
                      <th className="px-5 py-3 font-medium">Recorded Funding</th>
                      <th className="px-5 py-3 font-medium">Confirmed Funding</th>
                      <th className="px-5 py-3 font-medium">Approved Expenses</th>
                      <th className="px-5 py-3 font-medium">Remaining Budget</th>
                    </>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {reportRows.map((row, index) => {
                  const item = row as Record<string, unknown>;

                  return (
                    <tr key={String(item.id ?? item.project ?? index)}>
                      {reportType === "Expense Report" ||
                      reportType === "Shared Cost Report" ? (
                        <>
                          <td className="px-5 py-4 font-medium text-blue-600">
                            {String(item.id)}
                          </td>
                          <td className="px-5 py-4 text-slate-700">
                            {String(item.project)}
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {String(item.category)}
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {formatDate(String(item.date))}
                          </td>
                          <td className="px-5 py-4 font-semibold text-slate-900">
                            {formatNPR(Number(item.amount))}
                          </td>
                          <td className="px-5 py-4">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                              {String(item.status)}
                            </span>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-5 py-4 font-medium text-slate-800">
                            {String(item.project)}
                          </td>
                          <td className="px-5 py-4 text-slate-700">
                            {formatNPR(Number(item.budget))}
                          </td>
                          <td className="px-5 py-4 text-slate-700">
                            {formatNPR(Number(item.recordedFunding))}
                          </td>
                          <td className="px-5 py-4 font-medium text-green-700">
                            {formatNPR(Number(item.confirmedFunding))}
                          </td>
                          <td className="px-5 py-4 text-slate-700">
                            {formatNPR(Number(item.approvedExpenses))}
                          </td>
                          <td className="px-5 py-4 font-medium text-slate-900">
                            {formatNPR(Number(item.remainingBudget))}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}

                {reportRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-slate-500"
                    >
                      No report records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-200 p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Approved Expenses</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {formatNPR(expenseTotal)}
                </p>
              </div>

              <div className="rounded-lg bg-amber-50 p-3">
                <p className="text-xs text-amber-700">Pending Expenses</p>
                <p className="mt-1 font-semibold text-amber-800">
                  {formatNPR(pendingExpenseTotal)}
                </p>
              </div>

              <div className="rounded-lg bg-blue-50 p-3">
                <p className="text-xs text-blue-700">Approved Shared Costs</p>
                <p className="mt-1 font-semibold text-blue-800">
                  {formatNPR(sharedCostTotal)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Report Note */}
        <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
          <p className="font-medium">Financial Report Note</p>
          <p className="mt-1 text-blue-700">
            Only PM-approved expenses are included in actual spending.
            Only donor-confirmed funding is included in confirmed funding.
            Pending and disputed records are shown separately.
          </p>
        </div>
      </div>
    </div>
  );
}
