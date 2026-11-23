"use client";

import { useId, useState } from "react";
import {
  Target,
  Users,
  Award,
  ShieldCheck,
  TrendingUp,
  Search,
  RotateCcw,
  Plus,
  Edit3,
  Eye,
  X,
  Check,
  FolderKanban,
  FileCheck2,
  BarChart3,
  PieChart,
  Layers,
  Sparkles,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

export type IndicatorCategory =
  | "Education & Skills"
  | "Health & Nutrition"
  | "Water & Sanitation"
  | "Climate & Agriculture";

export type VerificationLevel = "Audited & Verified" | "Field Verified" | "Pending Field Audit";

export type ImpactIndicator = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  projectCode: string;
  category: IndicatorCategory;
  baseline: number;
  target: number;
  actual: number;
  unit: string;
  verificationLevel: VerificationLevel;
  beneficiariesWomen: number;
  beneficiariesMen: number;
  beneficiariesYouth: number;
  donorFundedBy: string;
  costPerBeneficiaryNPR: number;
  lastVerifiedDate: string;
  notes: string;
};

const initialIndicators: ImpactIndicator[] = [
  {
    id: "ind-1",
    code: "IND-EDU-01",
    title: "Rural Secondary Students Certified in Digital Literacy",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    category: "Education & Skills",
    baseline: 0,
    target: 500,
    actual: 442,
    unit: "students",
    verificationLevel: "Audited & Verified",
    beneficiariesWomen: 260,
    beneficiariesMen: 182,
    beneficiariesYouth: 442,
    donorFundedBy: "UNESCO Education Fund",
    costPerBeneficiaryNPR: 1920,
    lastVerifiedDate: "28 Feb 2026",
    notes: "Assessed via practical typing, internet research, and Python scratch logic exams.",
  },
  {
    id: "ind-2",
    code: "IND-EDU-02",
    title: "Public School Computer Labs Fully Equipped & Functional",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    category: "Education & Skills",
    baseline: 0,
    target: 12,
    actual: 12,
    unit: "schools",
    verificationLevel: "Audited & Verified",
    beneficiariesWomen: 1200,
    beneficiariesMen: 1100,
    beneficiariesYouth: 2300,
    donorFundedBy: "UNESCO Education Fund",
    costPerBeneficiaryNPR: 430,
    lastVerifiedDate: "28 Feb 2026",
    notes: "Direct school committee handover agreements signed with local ward chairpersons.",
  },
  {
    id: "ind-3",
    code: "IND-HLT-01",
    title: "Mothers & Infants Receiving Nutritional Health Screening",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    category: "Health & Nutrition",
    baseline: 50,
    target: 1200,
    actual: 1040,
    unit: "mothers & infants",
    verificationLevel: "Field Verified",
    beneficiariesWomen: 820,
    beneficiariesMen: 220,
    beneficiariesYouth: 380,
    donorFundedBy: "UNICEF Maternal Care Grant",
    costPerBeneficiaryNPR: 817,
    lastVerifiedDate: "16 Mar 2026",
    notes: "Includes clinical diagnostic tracking cards, weight monitoring, and iron tablet distribution registers.",
  },
  {
    id: "ind-4",
    code: "IND-WTR-01",
    title: "Households Gaining Year-round Clean Potable Water Access",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    category: "Water & Sanitation",
    baseline: 0,
    target: 350,
    actual: 362,
    unit: "households",
    verificationLevel: "Audited & Verified",
    beneficiariesWomen: 950,
    beneficiariesMen: 880,
    beneficiariesYouth: 610,
    donorFundedBy: "Global Water Trust",
    costPerBeneficiaryNPR: 4088,
    lastVerifiedDate: "20 Feb 2026",
    notes: "Total 24 community tap-stands constructed with gravity filter station in Jumla.",
  },
  {
    id: "ind-5",
    code: "IND-CLM-01",
    title: "Drought-Resilient Agroforestry Saplings Planted & Surviving",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    category: "Climate & Agriculture",
    baseline: 0,
    target: 15000,
    actual: 9000,
    unit: "saplings",
    verificationLevel: "Field Verified",
    beneficiariesWomen: 310,
    beneficiariesMen: 240,
    beneficiariesYouth: 120,
    donorFundedBy: "Swiss Agency for Development (SDC)",
    costPerBeneficiaryNPR: 133,
    lastVerifiedDate: "05 Apr 2026",
    notes: "Riverbank stabilization and fruit seedling distribution for smallholder farmer cooperatives.",
  },
  {
    id: "ind-6",
    code: "IND-CLM-02",
    title: "Smallholder Farmers Trained in Organic Composting",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    category: "Climate & Agriculture",
    baseline: 20,
    target: 300,
    actual: 160,
    unit: "farmers",
    verificationLevel: "Pending Field Audit",
    beneficiariesWomen: 105,
    beneficiariesMen: 55,
    beneficiariesYouth: 40,
    donorFundedBy: "Swiss Agency for Development (SDC)",
    costPerBeneficiaryNPR: 1850,
    lastVerifiedDate: "02 Apr 2026",
    notes: "Phase 1 master trainer certification completed; phase 2 village demo plots in progress.",
  },
];

const verificationStyles: Record<VerificationLevel, { badge: string; dot: string }> = {
  "Audited & Verified": {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
  },
  "Field Verified": {
    badge: "bg-blue-50 text-blue-700 border-blue-200/60",
    dot: "bg-blue-600",
  },
  "Pending Field Audit": {
    badge: "bg-amber-50 text-amber-700 border-amber-200/60",
    dot: "bg-amber-500",
  },
};

const npr = (v: number) => `NPR ${v.toLocaleString("en-IN")}`;

export default function ImpactMonitoringPage() {
  const categoryFilterId = useId();
  const projectFilterId = useId();

  const [indicators, setIndicators] = useState<ImpactIndicator[]>(initialIndicators);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | IndicatorCategory>("All");
  const [selectedProject, setSelectedProject] = useState("All");

  // Modals
  const [updatingIndicator, setUpdatingIndicator] = useState<ImpactIndicator | null>(null);
  const [newActualValue, setNewActualValue] = useState<number>(0);
  const [newVerificationLevel, setNewVerificationLevel] = useState<VerificationLevel>("Field Verified");
  const [updateNotes, setUpdateNotes] = useState("");

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<IndicatorCategory>("Education & Skills");
  const [newProject, setNewProject] = useState("Rural Student Digital Literacy");
  const [newTarget, setNewTarget] = useState<number>(100);
  const [newUnit, setNewUnit] = useState("beneficiaries");
  const [newDonor, setNewDonor] = useState("UNESCO Education Fund");

  // Summary Metrics
  const totalTargetBeneficiaries = 18500;
  const actualBeneficiariesReached = 15420;
  const overallAchievementPercent = ((actualBeneficiariesReached / totalTargetBeneficiaries) * 100).toFixed(1);

  const totalIndicatorsCount = indicators.length;
  const verifiedCount = indicators.filter((i) => i.verificationLevel === "Audited & Verified").length;
  const verificationRate = ((verifiedCount / totalIndicatorsCount) * 100).toFixed(0);

  // Filter options
  const projectOptions = Array.from(new Set(indicators.map((i) => i.projectName)));
  const categoryOptions: IndicatorCategory[] = [
    "Education & Skills",
    "Health & Nutrition",
    "Water & Sanitation",
    "Climate & Agriculture",
  ];

  // Filtered Indicators
  const filteredIndicators = indicators.filter((ind) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      ind.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ind.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ind.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ind.donorFundedBy.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategory === "All" || ind.category === selectedCategory;
    const matchesProject = selectedProject === "All" || ind.projectName === selectedProject;

    return matchesSearch && matchesCategory && matchesProject;
  });

  // Handle Update Indicator Achievement
  function handleSaveAchievement(e: React.FormEvent) {
    e.preventDefault();
    if (!updatingIndicator) return;

    setIndicators((prev) =>
      prev.map((ind) =>
        ind.id === updatingIndicator.id
          ? {
              ...ind,
              actual: Number(newActualValue),
              verificationLevel: newVerificationLevel,
              notes: updateNotes ? `${ind.notes} | Update: ${updateNotes}` : ind.notes,
              lastVerifiedDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
            }
          : ind
      )
    );

    setUpdatingIndicator(null);
  }

  // Handle Add Indicator
  function handleAddIndicator(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || newTarget <= 0) return;

    const newCode = `IND-${newCategory.slice(0, 3).toUpperCase()}-0${indicators.length + 1}`;
    const newInd: ImpactIndicator = {
      id: `ind-${Date.now()}`,
      code: newCode,
      title: newTitle.trim(),
      projectName: newProject,
      projectCode: "PRJ-001",
      category: newCategory,
      baseline: 0,
      target: Number(newTarget),
      actual: 0,
      unit: newUnit.trim() || "beneficiaries",
      verificationLevel: "Pending Field Audit",
      beneficiariesWomen: Math.round(newTarget * 0.55),
      beneficiariesMen: Math.round(newTarget * 0.45),
      beneficiariesYouth: Math.round(newTarget * 0.4),
      donorFundedBy: newDonor,
      costPerBeneficiaryNPR: 1250,
      lastVerifiedDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      notes: "Newly established monitoring framework indicator.",
    };

    setIndicators([newInd, ...indicators]);
    setIsAddModalOpen(false);
    setNewTitle("");
    setNewTarget(100);
  }

  return (
    <>
      <ManagerTopBar
        title="Impact, Monitoring & Beneficiary Outcomes"
        subtitle="Sakshya's verified M&E framework: track indicator goals, beneficiary demographics, and evidence"
        searchPlaceholder="Search indicators by name, code, donor, project..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Top 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Beneficiaries Reached */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Beneficiaries Reached</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                {actualBeneficiariesReached.toLocaleString()}
              </span>
              <span className="text-xs text-emerald-600 font-medium">
                {overallAchievementPercent}% of {totalTargetBeneficiaries.toLocaleString()} target
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Users className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Tracked Indicators */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">M&E Indicators</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{totalIndicatorsCount}</span>
              <span className="text-xs text-slate-400">Target metrics active in field</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <Target className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Verification Rate */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Evidence Verified</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{verificationRate}%</span>
              <span className="text-xs text-blue-600 font-medium">Backed by signed field audits</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <ShieldCheck className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Social Impact Rating */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Social Efficiency</span>
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">High (A+)</span>
              <span className="text-xs text-purple-600 font-medium">Avg NPR 1,220 / beneficiary</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-700 border border-purple-100">
              <Sparkles className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Beneficiary Demographics Spotlight Card */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Gender Inclusivity</span>
              <h3 className="text-base font-bold text-slate-900 mt-1">Female Participation</h3>
              <p className="text-xs text-slate-500 mt-0.5">Disaggregated field beneficiary counts</p>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <span className="text-2xl font-bold text-slate-900">58.4%</span>
                <span className="text-xs text-emerald-600 block font-medium">9,005 Women & Girls</span>
              </div>
              <div className="text-right">
                <span className="text-xl font-bold text-slate-600">41.6%</span>
                <span className="text-xs text-slate-400 block font-medium">6,415 Men & Boys</span>
              </div>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden mt-3 flex">
              <div className="h-full bg-blue-600 w-[58%]" />
              <div className="h-full bg-slate-300 w-[42%]" />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Age Demographics</span>
              <h3 className="text-base font-bold text-slate-900 mt-1">Youth & Child Focus</h3>
              <p className="text-xs text-slate-500 mt-0.5">Empowerment of future generations</p>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 p-2">
                <span className="text-xs text-slate-400 block">Children (0-14)</span>
                <span className="text-sm font-bold text-slate-800">35%</span>
              </div>
              <div className="rounded-xl bg-blue-50 p-2">
                <span className="text-xs text-blue-600 block">Youth (15-24)</span>
                <span className="text-sm font-bold text-blue-700">42%</span>
              </div>
              <div className="rounded-xl bg-slate-50 p-2">
                <span className="text-xs text-slate-400 block">Adults (25+)</span>
                <span className="text-sm font-bold text-slate-800">23%</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-3">Targeted priority on vulnerable school youth and mothers</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Donor Transparency</span>
              <h3 className="text-base font-bold text-slate-900 mt-1">Audited Compliance</h3>
              <p className="text-xs text-slate-500 mt-0.5">Aligned with UN SDG 4, 3, 6 & 13</p>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                SDG 4: Quality Education
              </span>
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 border border-blue-200">
                SDG 6: Clean Water
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-3">Every beneficiary achievement is verified with evidence files</p>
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
                placeholder="Search indicator, project, donor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor={categoryFilterId} className="text-xs font-semibold text-slate-500">
                Sector:
              </label>
              <select
                id={categoryFilterId}
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as "All" | IndicatorCategory)}
                aria-label="Filter indicators by category"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="All">All Sectors</option>
                {categoryOptions.map((cat) => (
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
                aria-label="Filter indicators by project"
                className="max-w-[180px] truncate rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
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

          {/* Add Indicator Button */}
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            + Define New Indicator
          </button>
        </div>

        {/* Indicators Target vs Actual Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Impact Indicators & Target vs Actual Progress ({filteredIndicators.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredIndicators.length} of {indicators.length} monitored indicators
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Indicator & Code</th>
                  <th className="px-6 py-3.5">Project & Donor</th>
                  <th className="px-6 py-3.5">Target</th>
                  <th className="px-6 py-3.5">Actual Reached</th>
                  <th className="px-6 py-3.5">Achievement %</th>
                  <th className="px-6 py-3.5">Verification</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredIndicators.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <Target className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No impact indicators found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search keywords.</p>
                    </td>
                  </tr>
                ) : (
                  filteredIndicators.map((ind) => {
                    const vst = verificationStyles[ind.verificationLevel];
                    const achievePercent =
                      ind.target > 0 ? Math.round((ind.actual / ind.target) * 100) : 0;

                    let barColor = "bg-blue-600";
                    if (achievePercent >= 100) barColor = "bg-emerald-500";
                    else if (achievePercent < 60) barColor = "bg-amber-500";

                    return (
                      <tr key={ind.id} className="hover:bg-slate-50/60 transition group">
                        {/* Indicator & Code */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-blue-600">{ind.code}</span>
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                              {ind.title}
                            </span>
                            <span className="text-xs text-slate-400 mt-0.5">{ind.category}</span>
                          </div>
                        </td>

                        {/* Project & Donor */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                              <FolderKanban className="h-3 w-3 text-slate-400" />
                              {ind.projectName}
                            </span>
                            <span className="text-[11px] text-slate-400">Funded by: {ind.donorFundedBy}</span>
                          </div>
                        </td>

                        {/* Target */}
                        <td className="px-6 py-4">
                          <span className="font-bold text-slate-700 text-sm">
                            {ind.target.toLocaleString()} {ind.unit}
                          </span>
                        </td>

                        {/* Actual */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-extrabold text-blue-600 text-sm">
                              {ind.actual.toLocaleString()} {ind.unit}
                            </span>
                            <span className="text-[11px] text-slate-400">Verified {ind.lastVerifiedDate}</span>
                          </div>
                        </td>

                        {/* Achievement Bar */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1.5 w-32">
                            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                              <span>{achievePercent}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                                style={{ width: `${Math.min(achievePercent, 100)}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Verification */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${vst.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${vst.dot}`} />
                            {ind.verificationLevel}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setUpdatingIndicator(ind);
                              setNewActualValue(ind.actual);
                              setNewVerificationLevel(ind.verificationLevel);
                              setUpdateNotes("");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition shadow-2xs cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Update Field Data
                          </button>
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

      {/* MODAL 1: Update Field Data */}
      {updatingIndicator && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <span className="text-xs font-bold text-blue-600">{updatingIndicator.code}</span>
                <h3 className="text-base font-bold text-slate-900">Update Field Achievement Count</h3>
              </div>
              <button
                type="button"
                onClick={() => setUpdatingIndicator(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAchievement} className="p-6 flex flex-col gap-4">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                <span className="text-slate-400">Indicator:</span>
                <p className="font-bold text-slate-900 mt-0.5">{updatingIndicator.title}</p>
                <p className="text-slate-500 mt-1">
                  Target: <strong>{updatingIndicator.target} {updatingIndicator.unit}</strong> ({updatingIndicator.projectName})
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Actual Reached Count ({updatingIndicator.unit}) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={newActualValue}
                  onChange={(e) => setNewActualValue(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Verification Quality Level
                </label>
                <select
                  value={newVerificationLevel}
                  onChange={(e) => setNewVerificationLevel(e.target.value as VerificationLevel)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                >
                  <option value="Audited & Verified">Audited & Verified (with external documents)</option>
                  <option value="Field Verified">Field Verified (by project manager & staff)</option>
                  <option value="Pending Field Audit">Pending Field Audit</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Monitoring Notes / Evidence References
                </label>
                <textarea
                  rows={2}
                  value={updateNotes}
                  onChange={(e) => setUpdateNotes(e.target.value)}
                  placeholder="e.g. Field verification conducted across Nuwakot schools with signed rosters..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setUpdatingIndicator(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Save Field Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Add New Indicator */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Plus className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Define New Impact Indicator</h3>
                  <p className="text-xs text-slate-500">Configure target indicator in M&E logical framework</p>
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

            <form onSubmit={handleAddIndicator} className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Indicator Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Farmers Adopting Climate Smart Seed Varieties"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Sector Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as IndicatorCategory)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Project
                  </label>
                  <select
                    value={newProject}
                    onChange={(e) => setNewProject(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    {projectOptions.map((p) => (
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
                    Target Goal Count <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newTarget}
                    onChange={(e) => setNewTarget(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Measurement Unit
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. farmers, students, households"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Donor Funding Partner
                </label>
                <input
                  type="text"
                  value={newDonor}
                  onChange={(e) => setNewDonor(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Save Indicator
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
