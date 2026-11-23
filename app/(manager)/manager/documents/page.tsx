"use client";

import { useId, useState } from "react";
import {
  Files,
  FileText,
  FileCheck2,
  FileSpreadsheet,
  Download,
  Calendar,
  Search,
  RotateCcw,
  Plus,
  Eye,
  X,
  Check,
  FolderKanban,
  CheckCircle2,
  Tag,
  ShieldCheck,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

export type DocumentCategory =
  | "Grant & Legal Agreements"
  | "Financial & Invoices"
  | "Field Verification & Evidence"
  | "Technical & Engineering Plans";

export type ProjectDoc = {
  id: string;
  title: string;
  fileName: string;
  category: DocumentCategory;
  projectName: string;
  projectCode: string;
  uploadedDate: string;
  uploadedBy: string;
  fileSize: string;
  fileFormat: "PDF" | "XLSX" | "ZIP" | "DOCX";
  isVerified: boolean;
  description: string;
};

const initialDocuments: ProjectDoc[] = [
  {
    id: "doc-1",
    title: "UNESCO Bilateral Project Grant Agreement (Signed)",
    fileName: "UNESCO_Grant_Agreement_2026_Signed.pdf",
    category: "Grant & Legal Agreements",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    uploadedDate: "05 Jan 2026",
    uploadedBy: "Sita Sharma",
    fileSize: "4.8 MB",
    fileFormat: "PDF",
    isVerified: true,
    description: "Official bilateral contract signed by UNESCO country director and Sakshya organization president.",
  },
  {
    id: "doc-2",
    title: "School Lab Hardware Inspection & Delivery Note",
    fileName: "Nuwakot_Hardware_Delivery_Receipt.pdf",
    category: "Financial & Invoices",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    uploadedDate: "14 Jan 2026",
    uploadedBy: "Ramesh Thapa",
    fileSize: "2.1 MB",
    fileFormat: "PDF",
    isVerified: true,
    description: "Vendor VAT bill and signed delivery challan from headmasters of 12 schools in Nuwakot.",
  },
  {
    id: "doc-3",
    title: "Jumla Gravity Flow Intake Structural Engineering Drawing",
    fileName: "Jumla_Water_Pipeline_Schematic_Rev3.pdf",
    category: "Technical & Engineering Plans",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    uploadedDate: "12 Aug 2025",
    uploadedBy: "Dipendra Shahi",
    fileSize: "12.4 MB",
    fileFormat: "PDF",
    isVerified: true,
    description: "CAD-generated topographic elevation and gravity distribution hydraulic plan stamped by certified engineer.",
  },
  {
    id: "doc-4",
    title: "Bacteriological Water Quality Lab Test Certificates",
    fileName: "Water_Quality_Lab_Report_Jumla_Feb2026.pdf",
    category: "Field Verification & Evidence",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    uploadedDate: "20 Feb 2026",
    uploadedBy: "Dipendra Shahi",
    fileSize: "3.6 MB",
    fileFormat: "PDF",
    isVerified: true,
    description: "Independent municipal lab test certifying zero E.coli pathogens across 24 installed community taps.",
  },
  {
    id: "doc-5",
    title: "Maternal Health Screening Participant Ledger",
    fileName: "Pokhara_Screening_Clinic_Roster_Q1.xlsx",
    category: "Field Verification & Evidence",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    uploadedDate: "18 Mar 2026",
    uploadedBy: "Dr. Bishal Adhikari",
    fileSize: "1.8 MB",
    fileFormat: "XLSX",
    isVerified: true,
    description: "Anonymized diagnostic field register with maternal blood pressure and iron supplement disbursement counts.",
  },
  {
    id: "doc-6",
    title: "SDC Agroforestry Saplings High-Res Field Photos",
    fileName: "Sapling_Nursery_Field_Photos_Batch1.zip",
    category: "Field Verification & Evidence",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    uploadedDate: "05 Apr 2026",
    uploadedBy: "Sunita Chaudhary",
    fileSize: "28.5 MB",
    fileFormat: "ZIP",
    isVerified: false,
    description: "Archive of geotagged field photos showcasing newly sprouted seedlings in Nawalparasi riverbank cooperatives.",
  },
];

const categoryBadgeStyles: Record<DocumentCategory, string> = {
  "Grant & Legal Agreements": "bg-purple-50 text-purple-700 border-purple-200",
  "Financial & Invoices": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Field Verification & Evidence": "bg-blue-50 text-blue-700 border-blue-200",
  "Technical & Engineering Plans": "bg-amber-50 text-amber-700 border-amber-200",
};

export default function DocumentsPage() {
  const categoryFilterId = useId();
  const projectFilterId = useId();

  const [documents, setDocuments] = useState<ProjectDoc[]>(initialDocuments);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | DocumentCategory>("All");
  const [selectedProject, setSelectedProject] = useState("All");

  // Modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [previewingDoc, setPreviewingDoc] = useState<ProjectDoc | null>(null);

  // Form State: Upload Doc
  const [newTitle, setNewTitle] = useState("");
  const [newFileName, setNewFileName] = useState("");
  const [newCategory, setNewCategory] = useState<DocumentCategory>("Field Verification & Evidence");
  const [newProject, setNewProject] = useState("Rural Student Digital Literacy");
  const [newFormat, setNewFormat] = useState<"PDF" | "XLSX" | "ZIP" | "DOCX">("PDF");
  const [newDescription, setNewDescription] = useState("");

  // Counts
  const totalDocsCount = documents.length;
  const legalDocsCount = documents.filter((d) => d.category === "Grant & Legal Agreements").length;
  const financialDocsCount = documents.filter((d) => d.category === "Financial & Invoices").length;
  const evidenceDocsCount = documents.filter((d) => d.category === "Field Verification & Evidence").length;

  const projectList = Array.from(new Set(documents.map((d) => d.projectName)));
  const categoryList: DocumentCategory[] = [
    "Grant & Legal Agreements",
    "Financial & Invoices",
    "Field Verification & Evidence",
    "Technical & Engineering Plans",
  ];

  // Filtered List
  const filteredDocs = documents.filter((doc) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.uploadedBy.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategory === "All" || doc.category === selectedCategory;
    const matchesProject = selectedProject === "All" || doc.projectName === selectedProject;

    return matchesSearch && matchesCategory && matchesProject;
  });

  // Handle Upload Document
  function handleUploadDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newFileName.trim()) return;

    const created: ProjectDoc = {
      id: `doc-${Date.now()}`,
      title: newTitle.trim(),
      fileName: newFileName.trim().endsWith(`.${newFormat.toLowerCase()}`)
        ? newFileName.trim()
        : `${newFileName.trim()}.${newFormat.toLowerCase()}`,
      category: newCategory,
      projectName: newProject,
      projectCode: "PRJ-001",
      uploadedDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      uploadedBy: "Project Manager",
      fileSize: "2.5 MB",
      fileFormat: newFormat,
      isVerified: true,
      description: newDescription.trim() || "Uploaded to Sakshya project digital document vault.",
    };

    setDocuments([created, ...documents]);
    setIsUploadModalOpen(false);
    setNewTitle("");
    setNewFileName("");
    setNewDescription("");
  }

  return (
    <>
      <ManagerTopBar
        title="Project Documents & Document Vault"
        subtitle="Secure repository for signed donor agreements, engineering plans, vouchers, and audit files"
        searchPlaceholder="Search files by name, type, uploader, project..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Documents */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Vault Files</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{totalDocsCount}</span>
              <span className="text-xs text-slate-400">Encrypted cloud repository</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Files className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Legal MOUs */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Legal & MOUs</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{legalDocsCount}</span>
              <span className="text-xs text-purple-600 font-medium">Bilateral donor contracts</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
              <FileCheck2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Financial Vouchers */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Invoices & Bills</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{financialDocsCount}</span>
              <span className="text-xs text-emerald-600 font-medium">VAT & PAN verified</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Field Evidence */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Field Evidence</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{evidenceDocsCount}</span>
              <span className="text-xs text-blue-600 font-medium">Rosters & lab reports</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <ShieldCheck className="h-5 w-5" />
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
                placeholder="Search files by name, type, uploader..."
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
                onChange={(e) => setSelectedCategory(e.target.value as "All" | DocumentCategory)}
                aria-label="Filter documents by category"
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
                aria-label="Filter documents by project"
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

          {/* Upload Button */}
          <button
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            + Upload Document
          </button>
        </div>

        {/* Documents Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Vault Files & Compliance Attachments ({filteredDocs.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredDocs.length} of {documents.length} verified documents
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Document Title & Filename</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Project</th>
                  <th className="px-6 py-3.5">Uploaded By</th>
                  <th className="px-6 py-3.5">File Size</th>
                  <th className="px-6 py-3.5">Verification</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDocs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <Files className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No documents found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search keywords.</p>
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map((doc) => {
                    const cStyle = categoryBadgeStyles[doc.category];

                    return (
                      <tr key={doc.id} className="hover:bg-slate-50/60 transition group">
                        {/* Title & Filename */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 font-bold text-xs uppercase">
                              {doc.fileFormat}
                            </span>
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                                {doc.title}
                              </span>
                              <span className="text-xs text-slate-400 font-mono">{doc.fileName}</span>
                            </div>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold border ${cStyle}`}
                          >
                            {doc.category}
                          </span>
                        </td>

                        {/* Project */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                            <FolderKanban className="h-3.5 w-3.5 text-slate-400" />
                            {doc.projectName}
                          </span>
                        </td>

                        {/* Uploaded By */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col text-xs">
                            <span className="font-semibold text-slate-800">{doc.uploadedBy}</span>
                            <span className="text-slate-400 flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {doc.uploadedDate}
                            </span>
                          </div>
                        </td>

                        {/* Size */}
                        <td className="px-6 py-4">
                          <span className="text-xs font-semibold text-slate-700">{doc.fileSize}</span>
                        </td>

                        {/* Verification */}
                        <td className="px-6 py-4">
                          {doc.isVerified ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                              <Check className="h-3 w-3" />
                              Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 border border-amber-200">
                              Pending
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Preview */}
                            <button
                              type="button"
                              onClick={() => setPreviewingDoc(doc)}
                              title="Preview Document Details"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition cursor-pointer"
                            >
                              <Eye className="h-4 w-4" />
                            </button>

                            {/* Download */}
                            <button
                              type="button"
                              onClick={() => alert(`Downloading ${doc.fileName}...`)}
                              title="Download File"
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

      {/* MODAL 1: Upload Document */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Plus className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Upload New File to Vault</h3>
                  <p className="text-xs text-slate-500">Attach legal, financial, or field audit files</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUploadDocument} className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Document Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ward Sanitation Committee MOU Agreement"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    File Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="MOU_Sanitation_Signed.pdf"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    File Format
                  </label>
                  <select
                    value={newFormat}
                    onChange={(e) => setNewFormat(e.target.value as "PDF" | "XLSX" | "ZIP" | "DOCX")}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    <option value="PDF">PDF Document</option>
                    <option value="XLSX">Excel Spreadsheet</option>
                    <option value="ZIP">ZIP Archive (Photos)</option>
                    <option value="DOCX">Word Document</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Vault Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as DocumentCategory)}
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
                    Designated Project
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

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Description & Context
                </label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Notes about signatories, field verification, or audit purpose..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Save to Vault
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Document Preview */}
      {previewingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <span className="text-xs font-bold text-blue-600">{previewingDoc.category}</span>
                <h3 className="text-base font-bold text-slate-900">{previewingDoc.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewingDoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4 text-sm">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Vault Metadata</span>
                <p className="text-slate-700 mt-1">{previewingDoc.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Project Designated</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingDoc.projectName}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Uploaded By</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingDoc.uploadedBy}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">Date Added</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingDoc.uploadedDate}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <span className="text-slate-400">File Size & Format</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewingDoc.fileFormat} · {previewingDoc.fileSize}</p>
                </div>
              </div>

              {/* Download banner */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-blue-600" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">{previewingDoc.fileName}</p>
                    <p className="text-[11px] text-slate-400">Audited Sakshya Vault Document</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => alert(`Downloading ${previewingDoc.fileName}...`)}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  Download
                </button>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={() => setPreviewingDoc(null)}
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
