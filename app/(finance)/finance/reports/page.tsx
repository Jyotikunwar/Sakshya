
"use client";

import { useEffect, useMemo, useState } from "react";
import StatCard from "@/components/StatCard";
import { npr as formatNPR } from "@/lib/format";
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
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  getFinanceReportsData,
  type FinanceReportExpense,
  type FinanceReportProject,
  type FinanceReportSharedCost,
} from "@/app/actions/finance/reports";

type ReportType =
  | "Financial Summary"
  | "Budget vs Expenses"
  | "Funding Report"
  | "Expense Report"
  | "Shared Cost Report";

const reportTypes: ReportType[] = [
  "Financial Summary",
  "Budget vs Expenses",
  "Funding Report",
  "Expense Report",
  "Shared Cost Report",
];

function formatDate(date: string) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function FinancialReportsPage() {
  const [projects, setProjects] = useState<FinanceReportProject[]>([]);
  const [expenses, setExpenses] = useState<FinanceReportExpense[]>([]);
  const [sharedCostRecords, setSharedCostRecords] = useState<
    FinanceReportSharedCost[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [reportType, setReportType] =
    useState<ReportType>("Financial Summary");

  const [projectFilter, setProjectFilter] = useState("All Projects");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [generated, setGenerated] = useState(false);

  useEffect(() => {
    let active = true;
    getFinanceReportsData().then((result) => {
      if (!active) return;
      if (result.ok) {
        setProjects(result.data.projects);
        setExpenses(result.data.expenses);
        setSharedCostRecords(result.data.sharedCosts);
        setLoadError(null);
      } else {
        setLoadError(result.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredProjects = useMemo(() => {
    return projects.filter(
      (project) =>
        projectFilter === "All Projects" ||
        project.name === projectFilter
    );
  }, [projects, projectFilter]);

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
  }, [expenses, projectFilter, search, startDate, endDate]);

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
  }, [sharedCostRecords, projectFilter, search, startDate, endDate]);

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
      unitLabel: project.unitLabel ?? null,
      budgetedCostPerUnit: project.budgetedCostPerUnit ?? null,
      actualCostPerUnit: project.actualCostPerUnit ?? null,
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
    ...filteredProjects.map((project) => project.budget),
    1
  );

  if (loading) {
    return (
      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="animate-spin" size={18} />
          Loading financial reports...
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 shrink-0" size={18} />
          <div>
            <p className="font-semibold">Could not load financial reports</p>
            <p className="mt-1">{loadError}</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
      <div className="w-full space-y-6">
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
          <StatCard
            label="Total Project Budget"
            value={formatNPR(totals.budget)}
            note={`${filteredProjects.length} projects`}
            icon={<FileBarChart size={20} />}
            tone="blue"
          />
          <StatCard
            label="Confirmed Funding"
            value={formatNPR(totals.confirmedFunding)}
            note="Donor-confirmed funding"
            icon={<Wallet size={20} />}
            tone="emerald"
          />
          <StatCard
            label="Approved Expenses"
            value={formatNPR(totals.approvedExpenses)}
            note="PM-approved spending"
            icon={<Receipt size={20} />}
            tone="purple"
          />
          <StatCard
            label="Remaining Confirmed Funds"
            value={formatNPR(totals.remainingConfirmed)}
            note="Confirmed funding minus approved expenses"
            icon={<TrendingUp size={20} />}
            tone={totals.remainingConfirmed < 0 ? "rose" : "amber"}
            danger={totals.remainingConfirmed < 0}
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
                      <th className="px-5 py-3 font-medium">Cost / Unit</th>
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
                          <td className="px-5 py-4 text-xs">
                            <div className="font-semibold text-slate-900">
                              {item.actualCostPerUnit != null
                                ? `${formatNPR(Number(item.actualCostPerUnit))}${item.unitLabel ? ` / ${String(item.unitLabel)}` : ""}`
                                : "N/A"}
                            </div>
                            {item.budgetedCostPerUnit != null && (
                              <div className="text-[11px] text-slate-400">
                                Budg: {formatNPR(Number(item.budgetedCostPerUnit))}
                              </div>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}

                {reportRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={reportType === "Expense Report" || reportType === "Shared Cost Report" ? 6 : 7}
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
    </main>
  );
}
