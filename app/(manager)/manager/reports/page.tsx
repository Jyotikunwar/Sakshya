"use client";

import { useId, useState } from "react";
import {
  FileBarChart,
  FileText,
  Download,
  Calendar,
  Search,
  RotateCcw,
  Plus,
  Eye,
  X,
  Check,
  FolderKanban,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  Printer,
  Share2,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

export type ReportCategory =
  | "Donor Compliance"
  | "Financial & Expense"
  | "M&E and Impact"
  | "Activity Milestone";

export type GeneratedReport = {
  id: string;
  code: string;
  title: string;
  category: ReportCategory;
  projectName: string;
  projectCode: string;
  period: string;
  generatedDate: string;
  generatedBy: string;
  format: "PDF" | "XLSX" | "CSV";
  fileSize: string;
  summary: string;
};

const initialReports: GeneratedReport[] = [
  {
    id: "rep-1",
    code: "REP-FIN-2026-Q1",
    title: "Q1 Comprehensive Financial Utilization & Audit Trail",
    category: "Financial & Expense",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    period: "Jan 2026 - Mar 2026",
    generatedDate: "31 Mar 2026",
    generatedBy: "Sita Sharma",
    format: "PDF",
    fileSize: "4.2 MB",
    summary: "Detailed line-item reconciliation of computer lab hardware purchases, trainer allowances, and fuel logistics against approved UNESCO grant budget.",
  },
  {
    id: "rep-2",
    code: "REP-DON-UNESCO-M3",
    title: "UNESCO Milestone 2 Tranche Progress & Beneficiary Report",
    category: "Donor Compliance",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    period: "Jan 2026 - Mar 2026",
    generatedDate: "05 Apr 2026",
    generatedBy: "Sita Sharma",
    format: "PDF",
    fileSize: "6.8 MB",
    summary: "Includes verified participant lists, student assessment pass rates, teacher training logs, and photo verification for second tranche disbursement.",
  },
  {
    id: "rep-3",
    code: "REP-IMP-WTR-FINAL",
    title: "Karnali Safe Drinking Water Final Evaluation & Handover Audit",
    category: "M&E and Impact",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    period: "Aug 2025 - Feb 2026",
    generatedDate: "28 Feb 2026",
    generatedBy: "Dipendra Shahi",
    format: "PDF",
    fileSize: "8.1 MB",
    summary: "Complete impact measurement report with 24 laboratory water quality testing certificates, water users committee handover deeds, and household surveys.",
  },
  {
    id: "rep-4",
    code: "REP-ACT-HLT-02",
    title: "Maternal Health Clinic Patient Log & Consumables Ledger",
    category: "Activity Milestone",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    period: "Feb 2026 - Mar 2026",
    generatedDate: "18 Mar 2026",
    generatedBy: "Dr. Bishal Adhikari",
    format: "XLSX",
    fileSize: "1.9 MB",
    summary: "Spreadsheet roster containing anonymized screening data for 1,040 mothers, nutritional supplements distributed, and clinic referral records.",
  },
  {
    id: "rep-5",
    code: "REP-CLM-SDC-MID",
    title: "Agroforestry Seedling Distribution & Survival Audit",
    category: "M&E and Impact",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    period: "Jan 2026 - Mar 2026",
    generatedDate: "08 Apr 2026",
    generatedBy: "Sunita Chaudhary",
    format: "PDF",
    fileSize: "3.5 MB",
    summary: "Nursery batch certification, cooperative receipt manifests, and early seedling survival counts across target riverbank areas.",
  },
];

const categoryBadgeStyles: Record<ReportCategory, string> = {
  "Donor Compliance": "bg-purple-50 text-purple-700 border-purple-200",
  "Financial & Expense": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "M&E and Impact": "bg-blue-50 text-blue-700 border-blue-200",
  "Activity Milestone": "bg-amber-50 text-amber-700 border-amber-200",
};

export default function ReportsPage() {
  const categoryFilterId = useId();
  const projectFilterId = useId();

  const [reports, setReports] = useState<GeneratedReport[]>(initialReports);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | ReportCategory>("All");
  const [selectedProject, setSelectedProject] = useState("All");

  // Modals
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [previewingReport, setPreviewingReport] = useState<GeneratedReport | null>(null);

  // Form State: Generate Report
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<ReportCategory>("Donor Compliance");
  const [newProject, setNewProject] = useState("Rural Student Digital Literacy");
  const [newPeriod, setNewPeriod] = useState("Jan 2026 - Jun 2026");
  const [newFormat, setNewFormat] = useState<"PDF" | "XLSX" | "CSV">("PDF");
  const [newSummary, setNewSummary] = useState("");

  // Counts
  const totalReportsCount = reports.length;
  const donorReportsCount = reports.filter((r) => r.category === "Donor Compliance").length;
  const financialReportsCount = reports.filter((r) => r.category === "Financial & Expense").length;
  const impactReportsCount = reports.filter((r) => r.category === "M&E and Impact").length;

  const projectList = Array.from(new Set(reports.map((r) => r.projectName)));
  const categoryList: ReportCategory[] = [
    "Donor Compliance",
    "Financial & Expense",
    "M&E and Impact",
    "Activity Milestone",
  ];

  // Filtered
  const filteredReports = reports.filter((rep) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      rep.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rep.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rep.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rep.generatedBy.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategory === "All" || rep.category === selectedCategory;
    const matchesProject = selectedProject === "All" || rep.projectName === selectedProject;

    return matchesSearch && matchesCategory && matchesProject;
  });

  // Handle Generate Report
  function handleGenerateReport(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newCode = `REP-${newCategory.slice(0, 3).toUpperCase()}-2026-0${reports.length + 1}`;
    const generated: GeneratedReport = {
      id: `rep-${Date.now()}`,
      code: newCode,
      title: newTitle.trim(),
      category: newCategory,
      projectName: newProject,
      projectCode: "PRJ-001",
      period: newPeriod.trim() || "Current Quarter",
      generatedDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      generatedBy: "Sita Sharma",
      format: newFormat,
      fileSize: "3.1 MB",
      summary: newSummary.trim() || "Automated consolidated report generated from Sakshya operational records.",
    };

    setReports([generated, ...reports]);
    setIsGenerateModalOpen(false);
    setNewTitle("");
    setNewSummary("");
  }

  return (
    <>
      <ManagerTopBar
        title="Reports & Donor Dossiers"
        subtitle="Generate automated compliance dossiers, financial audit logs, and M&E performance summaries"
        searchPlaceholder="Search reports by title, code, donor, author..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Reports */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Reports</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{totalReportsCount}</span>
              <span className="text-xs text-slate-400">Available in archive</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <FileBarChart className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Donor Compliance */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Donor Compliance</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{donorReportsCount}</span>
              <span className="text-xs text-purple-600 font-medium">Tranche & audit ready</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Financial Audits */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Financial Audits</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{financialReportsCount}</span>
              <span className="text-xs text-emerald-600 font-medium">Reconciled with receipts</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Impact Evaluations */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Impact Evaluations</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{impactReportsCount}</span>
              <span className="text-xs text-blue-600 font-medium">Field target validations</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <Clock className="h-5 w-5" />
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
                placeholder="Search reports by title, code, author..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor={categoryFilterId} className="text-xs font-semibold text-slate-500">
                Category:
              </label>
              <select
                id={categoryFilterId}
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as "All" | ReportCategory)}
                aria-label="Filter reports by category"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Categories</option>
                {categoryList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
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
                aria-label="Filter reports by project"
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
            {(searchQuery || selectedCategory !== "All" || selectedProject !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("All");
                  setSelectedProject("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          {/* Generate Report Button */}
          <button
            type="button"
            onClick={() => setIsGenerateModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            + Generate New Report
          </button>
        </div>

        {/* Reports Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Published Reports & Dossiers ({filteredReports.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredReports.length} of {reports.length} generated documents
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Report Title & Code</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Project</th>
                  <th className="px-6 py-3.5">Reporting Window</th>
                  <th className="px-6 py-3.5">Generated By</th>
                  <th className="px-6 py-3.5">Format / Size</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReports.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <FileBarChart className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No reports found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search keywords.</p>
                    </td>
                  </tr>
                ) : (
                  filteredReports.map((rep) => {
                    const cStyle = categoryBadgeStyles[rep.category];

                    return (
                      <tr key={rep.id} className="hover:bg-slate-50/60 transition group">
                        {/* Title & Code */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-blue-600">{rep.code}</span>
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                              {rep.title}
                            </span>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold border ${cStyle}`}
                          >
                            {rep.category}
                          </span>
                        </td>

                        {/* Project */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                            <FolderKanban className="h-3.5 w-3.5 text-slate-400" />
                            {rep.projectName}
                          </span>
                        </td>

                        {/* Reporting Window */}
                        <td className="px-6 py-4">
                          <span className="text-xs text-slate-600 font-medium">{rep.period}</span>
                        </td>

                        {/* Generated By */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col text-xs">
                            <span className="font-semibold text-slate-800">{rep.generatedBy}</span>
                            <span className="text-slate-400 flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {rep.generatedDate}
                            </span>
                          </div>
                        </td>

                        {/* Format & Size */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                            {rep.format} · {rep.fileSize}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Preview */}
                            <button
                              type="button"
                              onClick={() => setPreviewingReport(rep)}
                              title="Preview Report Summary"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition cursor-pointer"
                            >
                              <Eye className="h-4 w-4" />
                            </button>

                            {/* Download */}
                            <button
                              type="button"
                              onClick={() => alert(`Downloading ${rep.title} (${rep.format})...`)}
                              title="Download Report"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 transition cursor-pointer"
                            >
                              <Download className="h-4 w-4" />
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

      {/* MODAL 1: Generate Report */}
      {isGenerateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Plus className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Compile & Generate Project Report</h3>
                  <p className="text-xs text-slate-500">Export audited operational data to verified PDF / Spreadsheet</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsGenerateModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateReport} className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Report Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q2 Mid-Term Field Review & Expenditure Statement"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Report Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ReportCategory)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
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
                    Target Project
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
                    Reporting Window / Period
                  </label>
                  <input
                    type="text"
                    value={newPeriod}
                    onChange={(e) => setNewPeriod(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Export Format
                  </label>
                  <select
                    value={newFormat}
                    onChange={(e) => setNewFormat(e.target.value as "PDF" | "XLSX" | "CSV")}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    <option value="PDF">PDF (Formatted Dossier)</option>
                    <option value="XLSX">Excel Spreadsheet (XLSX)</option>
                    <option value="CSV">Raw Data CSV</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Executive Abstract & Scope
                </label>
                <textarea
                  rows={3}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Outline purpose, key metrics included, and targeted audit audience..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsGenerateModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Generate Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Preview Report */}
      {previewingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <span className="text-xs font-bold text-blue-600">{previewingReport.code}</span>
                <h3 className="text-base font-bold text-slate-900">{previewingReport.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewingReport(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4 text-sm">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Executive Summary</span>
                <p className="text-slate-700 mt-1">{previewingReport.summary}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Target Project</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingReport.projectName}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Reporting Window</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingReport.period}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Generated By</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingReport.generatedBy}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Format & Size</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingReport.format} · {previewingReport.fileSize}</p>
                </div>
              </div>

              {/* Mock Document Sheet Banner */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-blue-600" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      {previewingReport.code}_{previewingReport.title.slice(0, 20)}.pdf
                    </p>
                    <p className="text-[11px] text-slate-400">Certified by Sakshya M&E Desk</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => alert(`Downloading ${previewingReport.title}...`)}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  Download
                </button>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={() => setPreviewingReport(null)}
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
