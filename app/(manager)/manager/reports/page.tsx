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
  FileDown,
  ArrowUpDown,
  Building2,
  CheckCircle,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import StatCard from "@/components/StatCard";

export type ReportCategory =
  | "Donor Compliance"
  | "Financial & Expense"
  | "Monitoring & Evaluation (M&E)"
  | "Activity Milestone";

export type ReportFormat = "PDF" | "XLSX" | "CSV";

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
  format: ReportFormat;
  fileSize: string;
  summary: string;
  // Dynamic report details
  metrics?: { label: string; value: string; note?: string }[];
  breakdownItems?: { item: string; budget?: string; actual?: string; status: string }[];
  complianceItems?: { label: string; verified: boolean }[];
};

const initialReports: GeneratedReport[] = [
  {
    id: "rep-1",
    code: "REP-FIN-2026-Q1",
    title: "Q1 Comprehensive Financial Utilization & Audit Trail",
    category: "Financial & Expense",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    period: "Jan 2026 – Mar 2026",
    generatedDate: "31 Mar 2026",
    generatedBy: "Sita Sharma",
    format: "PDF",
    fileSize: "4.2 MB",
    summary:
      "Detailed line-item reconciliation of computer lab hardware purchases, trainer allowances, and fuel logistics against approved UNESCO grant budget.",
    metrics: [
      { label: "Total Approved Budget", value: "NPR 2,500,000", note: "Approved tranche" },
      { label: "Reconciled Expenses", value: "NPR 1,940,000", note: "Verified bills attached" },
      { label: "Remaining Balance", value: "NPR 560,000", note: "Available for Q2" },
      { label: "Audit Verification", value: "100% Passed", note: "PM signed & approved" },
    ],
    breakdownItems: [
      { item: "Computer Lab Hardware (12 units)", budget: "NPR 1,200,000", actual: "NPR 1,185,000", status: "Verified & Invoiced" },
      { item: "Digital Literacy Trainer Stipends", budget: "NPR 450,000", actual: "NPR 450,000", status: "Receipts Audited" },
      { item: "Field Transportation & Fuel Logistics", budget: "NPR 250,000", actual: "NPR 240,000", status: "Approved" },
      { item: "M&E Site Inspection & Certification", budget: "NPR 100,000", actual: "NPR 65,000", status: "Approved" },
    ],
  },
  {
    id: "rep-2",
    code: "REP-DON-UNESCO-M3",
    title: "UNESCO Milestone 2 Tranche Progress & Beneficiary Report",
    category: "Donor Compliance",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    period: "Jan 2026 – Mar 2026",
    generatedDate: "05 Apr 2026",
    generatedBy: "Sita Sharma",
    format: "PDF",
    fileSize: "6.8 MB",
    summary:
      "Includes verified participant lists, student assessment pass rates, teacher training logs, and photo verification for second tranche disbursement.",
    metrics: [
      { label: "Milestone Deliverable", value: "Tranche 2 Clearance", note: "UNESCO requirement" },
      { label: "Target Coverage", value: "442 / 500 Students", note: "88% achieved" },
      { label: "Compliance Status", value: "Fully Compliant", note: "Zero audit non-conformities" },
      { label: "Tranche Amount", value: "USD $45,000", note: "Eligible for disbursement" },
    ],
    complianceItems: [
      { label: "Biometric and signed attendance sheets for 442 students verified", verified: true },
      { label: "GPS geo-tagged photos of all 12 operational computer labs submitted", verified: true },
      { label: "Line-item expense receipts audited against procurement guidelines", verified: true },
      { label: "Equal gender participation benchmark achieved (58.4% female)", verified: true },
    ],
  },
  {
    id: "rep-3",
    code: "REP-IMP-WTR-FINAL",
    title: "Karnali Safe Drinking Water Final Evaluation & Handover Audit",
    category: "Monitoring & Evaluation (M&E)",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    period: "Aug 2025 – Feb 2026",
    generatedDate: "28 Feb 2026",
    generatedBy: "Dipendra Shahi",
    format: "PDF",
    fileSize: "8.1 MB",
    summary:
      "Complete impact measurement report with 24 laboratory water quality testing certificates, water users committee handover deeds, and household surveys.",
    metrics: [
      { label: "Households Connected", value: "362 / 350", note: "103% achieved" },
      { label: "Direct Beneficiaries", value: "2,170 People", note: "Deduplicated unique" },
      { label: "Water Quality Standard", value: "NDWQS Level 1", note: "Lab test verified" },
      { label: "Handover Status", value: "Transferred", note: "Local committee deed" },
    ],
    breakdownItems: [
      { item: "Intake Construction & Sand Filtration", budget: "NPR 3,400,000", actual: "NPR 3,380,000", status: "Completed & Verified" },
      { item: "Main Transmission Pipeline (8.4 km)", budget: "NPR 2,100,000", actual: "NPR 2,095,000", status: "Pressure Tested" },
      { item: "Distribution Tap Stands (28 stations)", budget: "NPR 950,000", actual: "NPR 940,000", status: "Functional" },
    ],
  },
  {
    id: "rep-4",
    code: "REP-ACT-HLT-02",
    title: "Maternal Health Clinic Patient Log & Consumables Ledger",
    category: "Activity Milestone",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    period: "Feb 2026 – Mar 2026",
    generatedDate: "18 Mar 2026",
    generatedBy: "Dr. Bishal Adhikari",
    format: "XLSX",
    fileSize: "1.9 MB",
    summary:
      "Spreadsheet roster containing anonymized screening data for 1,040 mothers, nutritional supplements distributed, and clinic referral records.",
    metrics: [
      { label: "Mothers Screened", value: "1,040 / 1,200", note: "87% milestone progress" },
      { label: "Supplements Distributed", value: "3,120 Packs", note: "Folic acid & iron" },
      { label: "High-Risk Referrals", value: "38 Patients", note: "District hospital link" },
      { label: "Staff Field Logs", value: "14 Verified", note: "Confirmed by PM" },
    ],
    breakdownItems: [
      { item: "Antenatal Screening Diagnostics", budget: "NPR 450,000", actual: "NPR 445,000", status: "Completed" },
      { item: "Nutrition Supplement Bundles", budget: "NPR 600,000", actual: "NPR 590,000", status: "Delivered & Confirmed" },
      { item: "Mobile Camp Logistics & Cold Chain", budget: "NPR 280,000", actual: "NPR 275,000", status: "Approved" },
    ],
  },
  {
    id: "rep-5",
    code: "REP-CLM-SDC-MID",
    title: "Agroforestry Seedling Distribution & Survival Audit",
    category: "Monitoring & Evaluation (M&E)",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    period: "Jan 2026 – Mar 2026",
    generatedDate: "08 Apr 2026",
    generatedBy: "Sunita Chaudhary",
    format: "PDF",
    fileSize: "3.5 MB",
    summary:
      "Nursery batch certification, cooperative receipt manifests, and early seedling survival counts across target riverbank areas.",
    metrics: [
      { label: "Saplings Planted", value: "9,000 / 15,000", note: "60% achieved" },
      { label: "Survival Rate Benchmark", value: "86.4%", note: "Field audit sample" },
      { label: "Farmer Cooperatives", value: "4 Groups", note: "Active partners" },
      { label: "Pending Verification", value: "160 Farmers", note: "In Activities queue" },
    ],
    breakdownItems: [
      { item: "Nursery Seedling Procurement (Batch 1)", budget: "NPR 900,000", actual: "NPR 890,000", status: "Delivered" },
      { item: "Riverbank Soil Conservation Planting", budget: "NPR 650,000", actual: "NPR 640,000", status: "Verified on Ground" },
      { item: "Farmer Community Training Modules", budget: "NPR 350,000", actual: "NPR 0", status: "160 Pending Review" },
    ],
  },
];

const categoryBadgeStyles: Record<ReportCategory, string> = {
  "Donor Compliance": "bg-purple-50 text-purple-700 border-purple-200",
  "Financial & Expense": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Monitoring & Evaluation (M&E)": "bg-blue-50 text-blue-700 border-blue-200",
  "Activity Milestone": "bg-amber-50 text-amber-700 border-amber-200",
};

const defaultProjects = [
  "Rural Student Digital Literacy",
  "Karnali Safe Drinking Water Initiative",
  "Community Health & Nutrition Camp",
  "Community Climate Resilient Farming",
];

const categoryList: ReportCategory[] = [
  "Donor Compliance",
  "Financial & Expense",
  "Monitoring & Evaluation (M&E)",
  "Activity Milestone",
];

// Helper to generate genuine downloadable text/csv/xml files
function downloadReportFile(report: GeneratedReport) {
  let content = "";
  let mimeType = "text/plain;charset=utf-8";
  let extension = "txt";

  if (report.format === "CSV") {
    mimeType = "text/csv;charset=utf-8;";
    extension = "csv";
    const rows = [
      ["SAKSHYA - VERIFIED PROJECT REPORT"],
      ["Report Code", report.code],
      ["Report Title", report.title],
      ["Category", report.category],
      ["Project", report.projectName],
      ["Reporting Period", report.period],
      ["Generated By", report.generatedBy],
      ["Generated Date", report.generatedDate],
      ["Executive Summary", `"${report.summary.replace(/"/g, '""')}"`],
      [],
      ["KEY PERFORMANCE METRICS"],
      ["Metric", "Value", "Note"],
    ];

    if (report.metrics) {
      report.metrics.forEach((m) => {
        rows.push([m.label, m.value, m.note || ""]);
      });
    }

    if (report.breakdownItems && report.breakdownItems.length > 0) {
      rows.push([]);
      rows.push(["LINE ITEM BREAKDOWN"]);
      rows.push(["Item / Deliverable", "Budget", "Actual / Reconciled", "Verification Status"]);
      report.breakdownItems.forEach((b) => {
        rows.push([b.item, b.budget || "-", b.actual || "-", b.status]);
      });
    }

    if (report.complianceItems && report.complianceItems.length > 0) {
      rows.push([]);
      rows.push(["DONOR COMPLIANCE VERIFICATION CHECKLIST"]);
      rows.push(["Requirement", "Audit Status"]);
      report.complianceItems.forEach((c) => {
        rows.push([c.label, c.verified ? "VERIFIED & AUDITED" : "PENDING"]);
      });
    }

    content = rows.map((r) => r.join(",")).join("\n");
  } else if (report.format === "XLSX") {
    mimeType = "application/vnd.ms-excel;charset=utf-8;";
    extension = "xls";
    // Valid HTML-based Excel workbook that opens directly in Microsoft Excel / Sheets
    content = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Report_${report.code}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
        <meta http-equiv="content-type" content="text/plain; charset=UTF-8"/>
      </head>
      <body>
        <table border="1">
          <tr style="background-color: #1e3a8a; color: #ffffff; font-weight: bold;">
            <th colspan="4" style="font-size: 14pt; padding: 10px;">SAKSHYA PROJECT REPORT - ${report.code}</th>
          </tr>
          <tr><td><strong>Report Title:</strong></td><td colspan="3">${report.title}</td></tr>
          <tr><td><strong>Category:</strong></td><td>${report.category}</td><td><strong>Project:</strong></td><td>${report.projectName}</td></tr>
          <tr><td><strong>Reporting Period:</strong></td><td>${report.period}</td><td><strong>Generated By:</strong></td><td>${report.generatedBy} (${report.generatedDate})</td></tr>
          <tr><td><strong>Summary:</strong></td><td colspan="3">${report.summary}</td></tr>
          <tr><td colspan="4"></td></tr>
          <tr style="background-color: #f1f5f9; font-weight: bold;">
            <th colspan="4">METRICS & INDICATORS</th>
          </tr>
          ${(report.metrics || [])
            .map(
              (m) =>
                `<tr><td><strong>${m.label}</strong></td><td>${m.value}</td><td colspan="2">${m.note || ""}</td></tr>`
            )
            .join("")}
          ${
            report.breakdownItems && report.breakdownItems.length > 0
              ? `
            <tr><td colspan="4"></td></tr>
            <tr style="background-color: #f1f5f9; font-weight: bold;">
              <th>Item / Deliverable</th>
              <th>Budget</th>
              <th>Actual</th>
              <th>Status</th>
            </tr>
            ${report.breakdownItems
              .map(
                (b) =>
                  `<tr><td>${b.item}</td><td>${b.budget || "-"}</td><td>${b.actual || "-"}</td><td>${b.status}</td></tr>`
              )
              .join("")}
          `
              : ""
          }
        </table>
      </body>
      </html>
    `;
  } else {
    // PDF / Official Text Document Export
    mimeType = "text/plain;charset=utf-8";
    extension = "txt";
    content = [
      "=======================================================================",
      "               SAKSHYA MONITORING & EVALUATION SYSTEM                  ",
      "                     OFFICIAL AUDITED REPORT                           ",
      "=======================================================================",
      "",
      `REPORT CODE   : ${report.code}`,
      `REPORT TITLE  : ${report.title}`,
      `CATEGORY      : ${report.category}`,
      `PROJECT       : ${report.projectName} (${report.projectCode})`,
      `PERIOD        : ${report.period}`,
      `GENERATED BY  : ${report.generatedBy}`,
      `GENERATED DATE: ${report.generatedDate}`,
      `FORMAT & SIZE : ${report.format} · ${report.fileSize}`,
      `SECURITY HASH : SHA256-VFD-${report.id.toUpperCase()}-VERIFIED`,
      "",
      "-----------------------------------------------------------------------",
      "EXECUTIVE SUMMARY",
      "-----------------------------------------------------------------------",
      report.summary,
      "",
      "-----------------------------------------------------------------------",
      "KEY PERFORMANCE METRICS",
      "-----------------------------------------------------------------------",
      ...(report.metrics || []).map(
        (m) => `• ${m.label.padEnd(30, " ")}: ${m.value.padEnd(20, " ")} (${m.note || "Verified"})`
      ),
      "",
      ...(report.breakdownItems && report.breakdownItems.length > 0
        ? [
            "-----------------------------------------------------------------------",
            "OPERATIONAL DELIVERABLES & EXPENDITURE RECONCILIATION",
            "-----------------------------------------------------------------------",
            ...report.breakdownItems.map(
              (b) =>
                `• ${b.item}\n  Budget: ${b.budget || "-"} | Reconciled: ${b.actual || "-"} | Status: ${b.status}`
            ),
            "",
          ]
        : []),
      ...(report.complianceItems && report.complianceItems.length > 0
        ? [
            "-----------------------------------------------------------------------",
            "DONOR COMPLIANCE VERIFICATION AUDIT",
            "-----------------------------------------------------------------------",
            ...report.complianceItems.map(
              (c) => `[${c.verified ? "X" : " "}] ${c.label} (VERIFIED BY PM)`
            ),
            "",
          ]
        : []),
      "-----------------------------------------------------------------------",
      "CERTIFICATION & SIGN-OFF",
      "This document was compiled from verified field submissions, signed rosters,",
      "and audited expense vouchers stored within the Sakshya platform.",
      "",
      "Verified by: Sita Sharma, Project Manager",
      "Date       : " + report.generatedDate,
      "=======================================================================",
    ].join("\n");
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${report.code}_${report.title.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30)}.${extension}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const categoryFilterId = useId();
  const projectFilterId = useId();
  const sortFilterId = useId();

  const [reports, setReports] = useState<GeneratedReport[]>(initialReports);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | ReportCategory>("All");
  const [selectedProject, setSelectedProject] = useState("All");
  const [selectedSort, setSelectedSort] = useState<"newest" | "oldest" | "title">("newest");

  // Modals & Feedback
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [previewingReport, setPreviewingReport] = useState<GeneratedReport | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form State: Generate Report
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<ReportCategory>("Donor Compliance");
  const [newProject, setNewProject] = useState(defaultProjects[0]);
  const [newPeriodFrom, setNewPeriodFrom] = useState("Jan 2026");
  const [newPeriodTo, setNewPeriodTo] = useState("Mar 2026");
  const [newFormat, setNewFormat] = useState<ReportFormat>("PDF");
  const [newSummary, setNewSummary] = useState("");

  // Counts for 4 Summary StatCards
  const totalReportsCount = reports.length;
  const donorReportsCount = reports.filter((r) => r.category === "Donor Compliance").length;
  const financialReportsCount = reports.filter((r) => r.category === "Financial & Expense").length;
  const impactReportsCount = reports.filter((r) => r.category === "Monitoring & Evaluation (M&E)").length;

  // Filtered & Sorted Reports
  const filteredReports = reports
    .filter((rep) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        q === "" ||
        rep.title.toLowerCase().includes(q) ||
        rep.code.toLowerCase().includes(q) ||
        rep.projectName.toLowerCase().includes(q) ||
        rep.generatedBy.toLowerCase().includes(q);

      const matchesCategory = selectedCategory === "All" || rep.category === selectedCategory;
      const matchesProject = selectedProject === "All" || rep.projectName === selectedProject;

      return matchesSearch && matchesCategory && matchesProject;
    })
    .sort((a, b) => {
      if (selectedSort === "newest") {
        return b.id.localeCompare(a.id);
      }
      if (selectedSort === "oldest") {
        return a.id.localeCompare(b.id);
      }
      if (selectedSort === "title") {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });

  // Handle Trigger Download with Toast
  function handleDownload(report: GeneratedReport) {
    downloadReportFile(report);
    setToastMessage(`Downloaded ${report.code} (${report.format}) successfully.`);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }

  // Handle Generate Report
  function handleGenerateReport(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const categoryPrefixMap: Record<ReportCategory, string> = {
      "Donor Compliance": "DON",
      "Financial & Expense": "FIN",
      "Monitoring & Evaluation (M&E)": "MNE",
      "Activity Milestone": "ACT",
    };

    const newCode = `REP-${categoryPrefixMap[newCategory]}-2026-0${reports.length + 1}`;
    const periodRange = `${newPeriodFrom.trim()} – ${newPeriodTo.trim()}`;

    // Sample dynamic category data based on form selection
    let sampleMetrics: { label: string; value: string; note?: string }[] = [];
    let sampleBreakdown: { item: string; budget?: string; actual?: string; status: string }[] = [];
    let sampleCompliance: { label: string; verified: boolean }[] = [];

    if (newCategory === "Financial & Expense") {
      sampleMetrics = [
        { label: "Approved Budget", value: "NPR 1,800,000", note: "Reconciled ledger" },
        { label: "Verified Expenses", value: "NPR 1,620,000", note: "Audited receipts" },
        { label: "Variance / Balance", value: "NPR 180,000", note: "Under budget" },
        { label: "Voucher Audit", value: "100% Passed", note: "PM verified" },
      ];
      sampleBreakdown = [
        { item: "Operational Deliverables & Procurement", budget: "NPR 1,200,000", actual: "NPR 1,180,000", status: "Verified" },
        { item: "Field Staff Allowances & Logistics", budget: "NPR 400,000", actual: "NPR 395,000", status: "Receipts Audited" },
        { item: "Monitoring & Supervision Travel", budget: "NPR 200,000", actual: "NPR 45,000", status: "Approved" },
      ];
    } else if (newCategory === "Monitoring & Evaluation (M&E)") {
      sampleMetrics = [
        { label: "Target Achievement", value: "88%", note: "Verified indicators" },
        { label: "Unique Beneficiaries", value: "15,420 Reached", note: "Deduplicated count" },
        { label: "Targets Met", value: "2 Indicators Met", note: "Exceeded targets" },
        { label: "Cost per Beneficiary", value: "NPR 2,000", note: "Approved expenses ÷ reach" },
      ];
      sampleBreakdown = [
        { item: "Target Indicators Verified", budget: "5 Indicators", actual: "5 Verified", status: "Confirmed" },
        { item: "Field Submission Reviews", budget: "100%", actual: "100% Verified", status: "Signed Off" },
      ];
    } else if (newCategory === "Donor Compliance") {
      sampleMetrics = [
        { label: "Compliance Benchmark", value: "100% Met", note: "All deliverables audited" },
        { label: "Tranche Eligibility", value: "Approved", note: "Ready for disbursement" },
        { label: "Documentation Seal", value: "Verified", note: "Geo-tagged photo evidence" },
        { label: "Risk Assessment", value: "Low Risk", note: "No non-conformances" },
      ];
      sampleCompliance = [
        { label: "Verified attendance sheets and participant rosters confirmed by PM", verified: true },
        { label: "Expense vouchers matched against approved donor budget lines", verified: true },
        { label: "Milestone completion report prepared per donor reporting guidelines", verified: true },
      ];
    } else {
      sampleMetrics = [
        { label: "Activities Completed", value: "16 / 18", note: "Operational deliverables" },
        { label: "Staff Submissions", value: "34 Updates", note: "Confirmed in Activities" },
        { label: "Timeline Status", value: "On Schedule", note: "Zero overdue tasks" },
      ];
      sampleBreakdown = [
        { item: "Field Operational Milestone Execution", budget: "100%", actual: "92%", status: "On Track" },
        { item: "Community Engagement & Workshop Sessions", budget: "12 Sessions", actual: "12 Completed", status: "Verified" },
      ];
    }

    const generated: GeneratedReport = {
      id: `rep-${Date.now()}`,
      code: newCode,
      title: newTitle.trim(),
      category: newCategory,
      projectName: newProject,
      projectCode: "PRJ-00" + (defaultProjects.indexOf(newProject) + 1 || "1"),
      period: periodRange,
      generatedDate: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      generatedBy: "Sita Sharma",
      format: newFormat,
      fileSize: newFormat === "PDF" ? "3.8 MB" : newFormat === "XLSX" ? "1.4 MB" : "420 KB",
      summary:
        newSummary.trim() ||
        `Automated comprehensive ${newCategory} report generated from verified operational records and PM confirmations in Sakshya.`,
      metrics: sampleMetrics,
      breakdownItems: sampleBreakdown,
      complianceItems: sampleCompliance,
    };

    setReports([generated, ...reports]);
    setIsGenerateModalOpen(false);
    setNewTitle("");
    setNewSummary("");
    setToastMessage(`Report ${newCode} generated and added to archive.`);
    setTimeout(() => setToastMessage(null), 3500);
  }

  return (
    <>
      <ManagerTopBar
        title="Reports"
        subtitle="Generate project reports, financial summaries, and audit logs"
        searchPlaceholder="Search reports by title, code, project..."
        onSearch={setSearchQuery}
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Summary Cards - Aligned with StatCard */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Reports"
            value={totalReportsCount}
            subtitle="Available in archive"
            icon={<FileBarChart className="h-5 w-5" />}
            tone="blue"
          />

          <StatCard
            label="Donor Compliance"
            value={donorReportsCount}
            subtitle="Grant & tranche ready"
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="purple"
          />

          <StatCard
            label="Financial Audits"
            value={financialReportsCount}
            subtitle="Reconciled with receipts"
            icon={<FileSpreadsheet className="h-5 w-5" />}
            tone="emerald"
          />

          <StatCard
            label="Impact Evaluations"
            value={impactReportsCount}
            subtitle="Verified field validations"
            icon={<Clock className="h-5 w-5" />}
            tone="indigo"
          />
        </div>

        {/* Action Toolbar: Search, Category Filter, Project Filter, Sort, and Generate Button */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search reports by title, code, or project..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor={categoryFilterId} className="text-xs font-semibold text-slate-500 whitespace-nowrap">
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
              <label htmlFor={projectFilterId} className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                Project:
              </label>
              <select
                id={projectFilterId}
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                aria-label="Filter reports by project"
                className="max-w-[200px] truncate rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Projects</option>
                {defaultProjects.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor={sortFilterId} className="text-xs font-semibold text-slate-500 flex items-center gap-1 whitespace-nowrap">
                <ArrowUpDown className="h-3 w-3 text-slate-400" />
                Sort:
              </label>
              <select
                id={sortFilterId}
                value={selectedSort}
                onChange={(e) => setSelectedSort(e.target.value as "newest" | "oldest" | "title")}
                aria-label="Sort reports"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="title">Title (A – Z)</option>
              </select>
            </div>

            {/* Reset Filter Button */}
            {(searchQuery || selectedCategory !== "All" || selectedProject !== "All" || selectedSort !== "newest") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("All");
                  setSelectedProject("All");
                  setSelectedSort("newest");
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
            Generate New Report
          </button>
        </div>

        {/* Published Reports Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Published Reports ({filteredReports.length})
              </h2>
              <p className="text-xs text-slate-500">
                Audited project deliverables, financial vouchers, and M&amp;E performance records
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              Showing {filteredReports.length} of {reports.length} generated documents
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Report Title &amp; Code</th>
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
                      <p className="font-semibold text-slate-800">No reports found</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Try adjusting your keywords, category, or project filter.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredReports.map((rep) => {
                    const cStyle = categoryBadgeStyles[rep.category] || "bg-slate-50 text-slate-700 border-slate-200";

                    return (
                      <tr key={rep.id} className="hover:bg-slate-50/70 transition group">
                        {/* Title & Code */}
                        <td className="px-6 py-4 max-w-xs">
                          <div className="flex flex-col">
                            <span className="text-xs font-mono font-bold text-blue-600">{rep.code}</span>
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition truncate">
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
                            <FolderKanban className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <span className="max-w-[200px] truncate">{rep.projectName}</span>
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
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-md">
                            {rep.format === "PDF" && <FileText className="h-3.5 w-3.5 text-rose-500" />}
                            {rep.format === "XLSX" && <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />}
                            {rep.format === "CSV" && <FileDown className="h-3.5 w-3.5 text-blue-600" />}
                            {rep.format} · {rep.fileSize}
                          </span>
                        </td>

                        {/* Actions: View & Download */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* View Report Button */}
                            <button
                              type="button"
                              onClick={() => setPreviewingReport(rep)}
                              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition cursor-pointer shadow-2xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </button>

                            {/* Download Report Button */}
                            <button
                              type="button"
                              onClick={() => handleDownload(rep)}
                              title={`Download ${rep.title} (${rep.format})`}
                              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer shadow-2xs"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Download</span>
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
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                  <Plus className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Generate New Project Report</h3>
                  <p className="text-xs text-slate-500">
                    Export verified project metrics, financial vouchers, or compliance records
                  </p>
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

            <form onSubmit={handleGenerateReport} className="p-6 flex flex-col gap-4 overflow-y-auto">
              {/* Report Title */}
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

              {/* Category and Project */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Report Category <span className="text-rose-500">*</span>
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
                    Project <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newProject}
                    onChange={(e) => setNewProject(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {defaultProjects.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Reporting Period & Format */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Reporting Period (From – To)
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="e.g. Jan 2026"
                      value={newPeriodFrom}
                      onChange={(e) => setNewPeriodFrom(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                    <span className="text-xs font-medium text-slate-400">–</span>
                    <input
                      type="text"
                      placeholder="e.g. Jun 2026"
                      value={newPeriodTo}
                      onChange={(e) => setNewPeriodTo(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Report Format <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newFormat}
                    onChange={(e) => setNewFormat(e.target.value as ReportFormat)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    <option value="PDF">PDF (Formatted Official Report)</option>
                    <option value="XLSX">Excel Workbook (XLSX Spreadsheet)</option>
                    <option value="CSV">Raw Data CSV (Auditable)</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Report Description &amp; Scope <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <textarea
                  rows={3}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Outline purpose, key metrics included, and targeted audit audience..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Category Hint */}
              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-800">
                <span className="font-bold">Dynamic compilation: </span>
                {newCategory === "Financial & Expense" &&
                  "Extracts verified bills, vouchers, and tranche burn rates from the Expenses ledger."}
                {newCategory === "Donor Compliance" &&
                  "Aggregates signed rosters, geo-tagged photos, and grant milestone deliverables."}
                {newCategory === "Monitoring & Evaluation (M&E)" &&
                  "Extracts confirmed target vs actual achievement rates and beneficiary coverage."}
                {newCategory === "Activity Milestone" &&
                  "Summarizes completed operational tasks and verified staff field submissions."}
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

      {/* MODAL 2: View Report Details & Preview */}
      {previewingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-blue-600">{previewingReport.code}</span>
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold border ${
                      categoryBadgeStyles[previewingReport.category]
                    }`}
                  >
                    {previewingReport.category}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">{previewingReport.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewingReport(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 flex flex-col gap-5 overflow-y-auto text-sm">
              {/* Metadata Details Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <span className="text-slate-400">Target Project</span>
                  <p className="font-semibold text-slate-900 mt-0.5 truncate">{previewingReport.projectName}</p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <span className="text-slate-400">Reporting Window</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingReport.period}</p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <span className="text-slate-400">Generated By</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingReport.generatedBy}</p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <span className="text-slate-400">Format &amp; Size</span>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {previewingReport.format} · {previewingReport.fileSize}
                  </p>
                </div>
              </div>

              {/* Description / Executive Summary */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                  Executive Abstract &amp; Scope
                </span>
                <p className="text-slate-700 mt-1 text-xs leading-relaxed">{previewingReport.summary}</p>
              </div>

              {/* Metrics Section */}
              {previewingReport.metrics && previewingReport.metrics.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2.5">
                    Key Performance Metrics
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {previewingReport.metrics.map((m, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs">
                        <span className="text-[11px] font-medium text-slate-500 block truncate">{m.label}</span>
                        <span className="text-base font-extrabold text-slate-900 block mt-0.5">{m.value}</span>
                        {m.note && <span className="text-[10px] text-blue-600 font-medium block mt-0.5">{m.note}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Line Item Breakdown or Compliance Checklist */}
              {previewingReport.breakdownItems && previewingReport.breakdownItems.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                    Verified Deliverables &amp; Expenditure Breakdown
                  </h4>
                  <div className="overflow-hidden rounded-xl border border-slate-200/80">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200/80">
                        <tr>
                          <th className="px-3.5 py-2">Item / Deliverable</th>
                          <th className="px-3.5 py-2">Budget</th>
                          <th className="px-3.5 py-2">Actual / Spent</th>
                          <th className="px-3.5 py-2 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {previewingReport.breakdownItems.map((b, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="px-3.5 py-2.5 font-medium text-slate-900">{b.item}</td>
                            <td className="px-3.5 py-2.5 text-slate-600">{b.budget || "-"}</td>
                            <td className="px-3.5 py-2.5 font-semibold text-slate-800">{b.actual || "-"}</td>
                            <td className="px-3.5 py-2.5 text-right">
                              <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                                {b.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {previewingReport.complianceItems && previewingReport.complianceItems.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                    Donor Compliance Verification Checklist
                  </h4>
                  <div className="flex flex-col gap-2">
                    {previewingReport.complianceItems.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 text-xs text-slate-800"
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span className="font-medium">{c.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Certified Official Banner */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {previewingReport.code}_{previewingReport.title.slice(0, 24)}.{previewingReport.format.toLowerCase()}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Certified by Sita Sharma · Project Manager · Sakshya Platform
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownload(previewingReport)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition cursor-pointer shadow-xs shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Document</span>
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4 bg-slate-50/50">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 text-slate-500" />
                <span>Print Report</span>
              </button>

              <div className="flex items-center gap-2">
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
        </div>
      )}
    </>
  );
}
