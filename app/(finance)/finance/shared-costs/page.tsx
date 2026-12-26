"use client";

import { useEffect, useMemo, useState } from "react";
import FinanceTopBar from "@/components/Finance/FinanceTopBar";
import StatCard from "@/components/StatCard";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import { npr as formatNPR } from "@/lib/format";
import {
  Plus,
  Search,
  Wallet,
  CheckCircle2,
  Clock,
  CircleDollarSign,
  X,
  Receipt,
  Building2,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Scale,
  Upload,
  Eye,
  Trash2,
  Edit3,
  RotateCcw,
  FileText,
  Lock,
} from "lucide-react";
import {
  getFinanceSharedCostsData,
  createFinanceSharedCost,
  updateFinanceSharedCost,
  type FinanceAllocationMethod,
  type FinanceSharedCost,
  type FinanceSharedCostProject,
} from "@/app/actions/finance/shared-costs";

const MAX_BILL_BYTES = 5 * 1024 * 1024;
const ALLOWED_BILL_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

function isPdfBill(url: string | null, fileName: string) {
  const lowerUrl = (url ?? "").split("?")[0].toLowerCase();
  const lowerName = fileName.toLowerCase();
  return lowerUrl.endsWith(".pdf") || lowerName.endsWith(".pdf");
}

const categories = [
  "Salary",
  "Office Rent",
  "Electricity",
  "Internet",
  "Utilities",
  "Office Supplies",
  "Administration",
  "Transportation",
  "Communication",
  "Equipment",
  "Other",
];

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function splitProportionally(
  total: number,
  items: { id: string; weight: number }[]
): Record<string, string> {
  if (items.length === 0 || total <= 0) return {};
  const totalWeight = items.reduce((s, i) => s + Math.max(0, i.weight), 0);
  const effective =
    totalWeight > 0
      ? items.map((i) => ({ id: i.id, weight: Math.max(0, i.weight) }))
      : items.map((i) => ({ id: i.id, weight: 1 }));
  const sumW = effective.reduce((s, i) => s + i.weight, 0);

  const result: Record<string, string> = {};
  let running = 0;
  effective.forEach((item, idx) => {
    if (idx === effective.length - 1) {
      result[item.id] = String(round2(Math.max(0, total - running)));
    } else {
      const share = round2((total * item.weight) / sumW);
      running = round2(running + share);
      result[item.id] = String(share);
    }
  });
  return result;
}

export default function SharedCostsPage() {
  const [costs, setCosts] = useState<FinanceSharedCost[]>([]);
  const [projects, setProjects] = useState<FinanceSharedCostProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("All Projects");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [showForm, setShowForm] = useState(false);
  const [formMode, setFormMode] = useState<"new" | "edit" | "fix">("new");
  const [editingCostId, setEditingCostId] = useState<string | null>(null);
  const [resubmittingFromCode, setResubmittingFromCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modal fields
  const [splitScope, setSplitScope] = useState<"projects" | "activities">("projects");
  const [allocationMethod, setAllocationMethod] =
    useState<FinanceAllocationMethod>("Equal");
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [projectAllocations, setProjectAllocations] = useState<Record<string, string>>({});
  const [category, setCategory] = useState("Office Rent");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [allocations, setAllocations] = useState<Record<string, string>>({});

  // Mandatory Bill Upload & Preview
  const [billFile, setBillFile] = useState<File | null>(null);
  const [billPreviewUrl, setBillPreviewUrl] = useState<string | null>(null);
  const [existingBillUrl, setExistingBillUrl] = useState<string | null>(null);
  const [existingBillName, setExistingBillName] = useState<string | null>(null);
  const [viewBill, setViewBill] = useState<{
    title: string;
    code: string;
    fileName: string;
    url: string;
  } | null>(null);

  const loadData = async () => {
    const result = await getFinanceSharedCostsData();
    if (result.ok) {
      setCosts(result.data.costs);
      setProjects(result.data.projects);
      setLoadError(null);
    } else {
      setLoadError(result.error);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    getFinanceSharedCostsData().then((result) => {
      if (!active) return;
      if (result.ok) {
        setCosts(result.data.costs);
        setProjects(result.data.projects);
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

  useEffect(() => {
    return () => {
      if (billPreviewUrl) URL.revokeObjectURL(billPreviewUrl);
    };
  }, [billPreviewUrl]);

  const totalAmount = round2(costs.reduce((sum, cost) => sum + cost.amount, 0));
  const approvedAmount = round2(
    costs
      .filter((c) => c.status === "Approved")
      .reduce((sum, c) => sum + c.amount, 0)
  );
  const pendingCosts = costs.filter((cost) => cost.status === "Pending Approval");
  const pendingAmount = round2(
    pendingCosts.reduce((sum, cost) => sum + cost.amount, 0)
  );
  const rejectedCount = costs.filter((c) => c.status === "Rejected").length;

  const filteredCosts = useMemo(() => {
    return costs.filter((cost) => {
      const matchesProject =
        projectFilter === "All Projects" ||
        cost.project === projectFilter ||
        cost.projectShares.some((s) => s.projectName === projectFilter);

      const matchesStatus =
        statusFilter === "All Statuses" || cost.status === statusFilter;

      const matchesSearch =
        cost.title.toLowerCase().includes(search.toLowerCase()) ||
        cost.code.toLowerCase().includes(search.toLowerCase()) ||
        cost.category.toLowerCase().includes(search.toLowerCase());

      return matchesProject && matchesStatus && matchesSearch;
    });
  }, [costs, projectFilter, statusFilter, search]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === projectId),
    [projects, projectId]
  );
  const selectedActivities = useMemo(
    () => selectedProject?.activities ?? [],
    [selectedProject]
  );

  const enteredAmount = round2(Number(amount || 0));

  const projectSplitTotal = round2(
    selectedProjectIds.reduce(
      (sum, id) => sum + Number(projectAllocations[id] || 0),
      0
    )
  );
  const activitySplitTotal = round2(
    selectedActivities.reduce(
      (sum, a) => sum + Number(allocations[a.id] || 0),
      0
    )
  );

  const activeAllocatedTotal =
    splitScope === "projects" ? projectSplitTotal : activitySplitTotal;

  const overrunWarnings = useMemo(() => {
    const warnings: string[] = [];
    if (splitScope === "projects") {
      for (const pid of selectedProjectIds) {
        const share = round2(Number(projectAllocations[pid] || 0));
        if (share <= 0) continue;
        const proj = projects.find((p) => p.id === pid);
        if (proj && proj.budget > 0 && share > proj.remainingBudget) {
          warnings.push(
            `${proj.code} (${proj.name}): split ${formatNPR(share)} exceeds remaining budget (${formatNPR(proj.remainingBudget)}).`
          );
        }
      }
    } else if (selectedProject) {
      if (
        selectedProject.budget > 0 &&
        enteredAmount > selectedProject.remainingBudget
      ) {
        warnings.push(
          `${selectedProject.code}: total ${formatNPR(enteredAmount)} exceeds project remaining budget (${formatNPR(selectedProject.remainingBudget)}).`
        );
      }
      for (const act of selectedActivities) {
        const share = round2(Number(allocations[act.id] || 0));
        if (share <= 0) continue;
        if (act.allocatedBudget > 0 && share > act.remainingBudget) {
          warnings.push(
            `${act.code} (${act.title}): split ${formatNPR(share)} exceeds activity remaining budget (${formatNPR(act.remainingBudget)}).`
          );
        }
      }
    }
    return warnings;
  }, [
    splitScope,
    selectedProjectIds,
    projectAllocations,
    projects,
    selectedProject,
    selectedActivities,
    allocations,
    enteredAmount,
  ]);

  const applyAutoSplit = (
    nextScope: "projects" | "activities",
    nextMethod: FinanceAllocationMethod,
    totalVal: number,
    nextProjIds: string[],
    singleProjId: string
  ) => {
    if (nextMethod === "Manual" || totalVal <= 0) return;

    if (nextScope === "projects") {
      const chosen = projects.filter((p) => nextProjIds.includes(p.id));
      const items = chosen.map((p) => ({
        id: p.id,
        weight:
          nextMethod === "Equal"
            ? 1
            : p.allocatedBudget > 0
            ? p.allocatedBudget
            : p.budget,
      }));
      setProjectAllocations(splitProportionally(totalVal, items));
    } else {
      const proj = projects.find((p) => p.id === singleProjId);
      const acts = proj?.activities ?? [];
      const items = acts.map((a) => ({
        id: a.id,
        weight: nextMethod === "Equal" ? 1 : a.allocatedBudget,
      }));
      setAllocations(splitProportionally(totalVal, items));
    }
  };

  const resetForm = () => {
    setTitle("");
    setProjectId("");
    setSelectedProjectIds([]);
    setProjectAllocations({});
    setSplitScope("projects");
    setAllocationMethod("Equal");
    setCategory("Office Rent");
    setAmount("");
    setDate("");
    setNotes("");
    setAllocations({});
    if (billPreviewUrl) URL.revokeObjectURL(billPreviewUrl);
    setBillFile(null);
    setBillPreviewUrl(null);
    setExistingBillUrl(null);
    setExistingBillName(null);
    setFormMode("new");
    setEditingCostId(null);
    setResubmittingFromCode(null);
    setFormError(null);
    setShowForm(false);
  };

  const populateFormFromCost = (cost: FinanceSharedCost) => {
    setTitle(cost.title);
    setCategory(cost.category || "Office Rent");
    setAmount(String(cost.amount));
    setDate(cost.date);
    setNotes(cost.notes || "");
    setAllocationMethod(cost.allocationMethod);
    if (billPreviewUrl) URL.revokeObjectURL(billPreviewUrl);
    setBillFile(null);
    setBillPreviewUrl(null);
    setExistingBillUrl(cost.billUrl);
    setExistingBillName(cost.billUrl ? cost.billFile : null);

    if (cost.allocations.length > 0) {
      setSplitScope("activities");
      setProjectId(cost.projectId);
      const actMap: Record<string, string> = {};
      for (const a of cost.allocations) {
        actMap[a.activityId] = String(a.amount);
      }
      setAllocations(actMap);
      setSelectedProjectIds([]);
      setProjectAllocations({});
    } else {
      setSplitScope("projects");
      setProjectId("");
      setAllocations({});
      const projIds = cost.projectShares.map((s) => s.projectId);
      const projMap: Record<string, string> = {};
      for (const s of cost.projectShares) {
        projMap[s.projectId] = String(s.amount);
      }
      setSelectedProjectIds(projIds);
      setProjectAllocations(projMap);
    }
    setFormError(null);
    setShowForm(true);
  };

  const openNewCostModal = () => {
    resetForm();
    setFormMode("new");
    setShowForm(true);
  };

  const openEditCostModal = (cost: FinanceSharedCost) => {
    populateFormFromCost(cost);
    setFormMode("edit");
    setEditingCostId(cost.id);
    setResubmittingFromCode(null);
  };

  const openFixResubmitModal = (cost: FinanceSharedCost) => {
    populateFormFromCost(cost);
    setFormMode("fix");
    setEditingCostId(null);
    setResubmittingFromCode(cost.code);
  };

  const handleBillFileChange = (file: File | null) => {
    if (!file) return;
    const typeOk =
      ALLOWED_BILL_TYPES.has(file.type.toLowerCase()) ||
      /\.(pdf|jpe?g|png|webp)$/i.test(file.name);
    if (!typeOk) {
      setFormError("Please upload a PDF, JPG, JPEG, PNG, or WebP supporting bill.");
      return;
    }
    if (file.size <= 0 || file.size > MAX_BILL_BYTES) {
      setFormError("Bill file must be greater than 0 bytes and under 5 MB.");
      return;
    }
    setFormError(null);
    if (billPreviewUrl) URL.revokeObjectURL(billPreviewUrl);
    setBillFile(file);
    setBillPreviewUrl(URL.createObjectURL(file));
  };

  const toggleProjectChoice = (id: string) => {
    const next = selectedProjectIds.includes(id)
      ? selectedProjectIds.filter((x) => x !== id)
      : [...selectedProjectIds, id];
    setSelectedProjectIds(next);
    if (allocationMethod !== "Manual" && enteredAmount > 0) {
      applyAutoSplit("projects", allocationMethod, enteredAmount, next, projectId);
    }
  };

  const handleAddCost = async () => {
    setFormError(null);

    if (!title.trim() || !amount || !date || enteredAmount <= 0) {
      setFormError("Please enter title, amount, and date.");
      return;
    }

    if (!billFile && !existingBillUrl) {
      setFormError(
        "Supporting bill / receipt (PDF, JPG, PNG, or WebP) is required before submitting."
      );
      return;
    }

    const fd = new FormData();
    fd.append("title", title.trim());
    fd.append("category", category);
    fd.append("amount", String(enteredAmount));
    fd.append("date", date);
    fd.append("notes", notes.trim());
    fd.append("allocationMethod", allocationMethod);
    if (billFile) {
      fd.append("billFile", billFile);
    }
    if (existingBillUrl) {
      fd.append("reuseExistingBill", "true");
    }

    if (splitScope === "projects") {
      const chosen = selectedProjectIds
        .map((id) => ({
          projectId: id,
          amount: round2(Number(projectAllocations[id] || 0)),
        }))
        .filter((x) => x.amount > 0);

      if (chosen.length === 0) {
        setFormError("Select at least one project and enter an amount.");
        return;
      }
      const total = round2(chosen.reduce((s, x) => s + x.amount, 0));
      if (total !== enteredAmount) {
        setFormError(
          `Allocation total (${formatNPR(total)}) must equal original amount (${formatNPR(enteredAmount)}).`
        );
        return;
      }
      fd.append("projectAllocations", JSON.stringify(chosen));
    } else {
      if (!projectId) {
        setFormError("Select a project first.");
        return;
      }
      const selectedAllocations = selectedActivities
        .filter((activity) => Number(allocations[activity.id]) > 0)
        .map((activity) => ({
          activityId: activity.id,
          amount: round2(Number(allocations[activity.id])),
        }));

      if (selectedAllocations.length === 0) {
        setFormError("Please allocate the cost to at least one activity.");
        return;
      }
      const total = round2(
        selectedAllocations.reduce((s, x) => s + x.amount, 0)
      );
      if (total !== enteredAmount) {
        setFormError(
          "Activity allocation total must equal the shared cost amount."
        );
        return;
      }
      fd.append("projectId", projectId);
      fd.append("allocations", JSON.stringify(selectedAllocations));
    }

    setSubmitting(true);
    let result;
    if (formMode === "edit" && editingCostId) {
      fd.append("id", editingCostId);
      result = await updateFinanceSharedCost(fd);
    } else {
      if (formMode === "fix" && resubmittingFromCode) {
        fd.append("resubmittedFromCode", resubmittingFromCode);
      }
      result = await createFinanceSharedCost(fd);
    }

    if (!result.ok) {
      setFormError(result.error);
      setSubmitting(false);
      return;
    }

    await loadData();
    setSubmitting(false);
    resetForm();
  };

  return (
    <>
      <FinanceTopBar
        title="Shared Costs"
        subtitle="Record shared overhead costs (salary, rent, electricity, internet) across projects or activities for PM approval."
        searchPlaceholder="Search shared costs, categories, or pages..."
        onSearch={setSearch}
        rightAction={
          <button
            type="button"
            onClick={openNewCostModal}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Plus size={15} />
            Add Shared Expense
          </button>
        }
      />
      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        <div className="w-full space-y-6">

        {loading && <PortalPageSkeleton cards={4} rows={1} />}

        {!loading && loadError && (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 shrink-0" size={18} />
            <div>
              <p className="font-semibold">Could not load shared costs</p>
              <p className="mt-1">{loadError}</p>
            </div>
          </div>
        )}

        {!loading && !loadError && (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total Shared Costs"
                value={formatNPR(totalAmount)}
                note={`${costs.length} shared cost submissions`}
                icon={<Wallet size={20} />}
                tone="indigo"
              />
              <StatCard
                label="Approved Shared Spending"
                value={formatNPR(approvedAmount)}
                note="Counted in project spending"
                icon={<CheckCircle2 size={20} />}
                tone="emerald"
              />
              <StatCard
                label="Pending PM Approval"
                value={formatNPR(pendingAmount)}
                note={`${pendingCosts.length} waiting for PM review`}
                icon={<Clock size={20} />}
                tone="amber"
                highlight={pendingCosts.length > 0}
              />
              <StatCard
                label="Rejected Entries"
                value={`${rejectedCount}`}
                note="Excluded from project spending"
                icon={<CircleDollarSign size={20} />}
                tone="rose"
                danger={rejectedCount > 0}
              />
            </div>

            {/* Information */}
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
              <div className="flex gap-3">
                <Receipt className="mt-0.5 shrink-0 text-blue-600" size={20} />
                <div>
                  <p className="text-sm font-semibold text-blue-900">
                    Shared cost governance
                  </p>
                  <p className="mt-1 text-sm text-blue-800">
                    Split common costs across multiple projects or a single project&apos;s activities using{" "}
                    <strong>Equal</strong>, <strong>Proportional</strong>, or <strong>Manual</strong> allocation.
                    Allocated amounts must match the original amount, and only PM-approved allocations count toward spending.
                  </p>
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-3 md:flex-row">
                <div className="relative flex-1">
                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search cost title, ID, category..."
                    className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <select
                  value={projectFilter}
                  onChange={(event) => setProjectFilter(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                >
                  <option>All Projects</option>
                  {projects.map((item) => (
                    <option key={item.id}>{item.name}</option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                >
                  <option>All Statuses</option>
                  <option>Pending Approval</option>
                  <option>Approved</option>
                  <option>Rejected</option>
                </select>
              </div>
            </div>

            {/* Shared Cost Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 p-5">
                <h2 className="font-semibold text-slate-900">
                  Shared Cost Records
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  View allocations, supporting bills, and Project Manager approval status. Approved records cannot be edited.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[1060px] text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Cost Details</th>
                      <th className="px-5 py-3">Category & Method</th>
                      <th className="px-5 py-3">Allocation Breakdown</th>
                      <th className="px-5 py-3">Bill</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredCosts.map((cost) => (
                      <tr
                        key={cost.id}
                        className="align-top transition hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-900">
                            {cost.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs text-indigo-600">
                              {cost.code}
                            </span>
                            {cost.resubmittedFrom && (
                              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700">
                                Resubmission of {cost.resubmittedFrom}
                              </span>
                            )}
                            {cost.resubmittedAs && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                Fixed in {cost.resubmittedAs}
                              </span>
                            )}
                          </div>
                          {cost.reviewNote && (
                            <p className="mt-1.5 rounded bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700">
                              PM Note: {cost.reviewNote}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <span className="inline-block rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {cost.category}
                          </span>
                          <p className="mt-1 text-xs text-slate-500">
                            Method: {cost.allocationMethod}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-xs text-slate-700">
                          <div className="space-y-1">
                            {cost.projectShares.map((share) => (
                              <div key={share.projectId} className="flex items-center justify-between gap-3">
                                <span className="font-medium text-slate-800">{share.projectName}</span>
                                <span className="font-mono font-semibold">{formatNPR(share.amount)}</span>
                              </div>
                            ))}
                            {cost.allocations.length > 0 && (
                              <p className="pt-1 text-[11px] text-slate-500">
                                Activities: {cost.allocations.map((a) => `${a.activityCode} (${formatNPR(a.amount)})`).join(", ")}
                              </p>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-xs">
                          {cost.billUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setViewBill({
                                  title: cost.title,
                                  code: cost.code,
                                  fileName: cost.billFile,
                                  url: cost.billUrl!,
                                })
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                            >
                              <Eye size={13} />
                              View bill
                            </button>
                          ) : (
                            <span className="text-slate-400">No bill</span>
                          )}
                        </td>

                        <td className="px-5 py-4 font-mono text-sm font-semibold text-slate-900 whitespace-nowrap">
                          {formatNPR(cost.amount)}
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge status={cost.status} />
                        </td>

                        <td className="px-5 py-4 text-sm text-slate-500 whitespace-nowrap">
                          {cost.date}
                        </td>

                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          {cost.status === "Pending Approval" && cost.isMine && (
                            <button
                              type="button"
                              onClick={() => openEditCostModal(cost)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 size={13} />
                              Edit
                            </button>
                          )}
                          {cost.status === "Rejected" && !cost.resubmittedAs && (
                            <button
                              type="button"
                              onClick={() => openFixResubmitModal(cost)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                            >
                              <RotateCcw size={13} />
                              Fix & Resubmit
                            </button>
                          )}
                          {cost.status === "Approved" && (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                              <Lock size={12} />
                              Locked
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {filteredCosts.length === 0 && (
                  <div className="p-12 text-center">
                    <Building2
                      className="mx-auto mb-3 text-slate-300"
                      size={32}
                    />
                    <p className="font-medium text-slate-700">
                      No shared costs found
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Try another search or add a shared expense.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add Shared Expense Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {formMode === "edit"
                    ? "Edit Pending Shared Expense"
                    : formMode === "fix"
                    ? `Fix & Resubmit (${resubmittingFromCode ?? "Rejected"})`
                    : "Add Shared Expense"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Distribute common costs across projects or activities with supporting bill for PM approval.
                </p>
              </div>

              <button
                onClick={resetForm}
                className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Expense Title *
                  </label>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g. Monthly Office Rent & Utilities"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  >
                    {categories.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Total Amount (NPR) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={amount}
                    onChange={(event) => {
                      const val = event.target.value;
                      setAmount(val);
                      applyAutoSplit(
                        splitScope,
                        allocationMethod,
                        round2(Number(val || 0)),
                        selectedProjectIds,
                        projectId
                      );
                    }}
                    placeholder="Enter total amount"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Expense Date *
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Scope & Method */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Split Across
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSplitScope("projects");
                        applyAutoSplit(
                          "projects",
                          allocationMethod,
                          enteredAmount,
                          selectedProjectIds,
                          projectId
                        );
                      }}
                      className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold ${
                        splitScope === "projects"
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      Multiple Projects
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSplitScope("activities");
                        applyAutoSplit(
                          "activities",
                          allocationMethod,
                          enteredAmount,
                          selectedProjectIds,
                          projectId
                        );
                      }}
                      className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold ${
                        splitScope === "activities"
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      Project Activities
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Allocation Method
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(["Equal", "Proportional", "Manual"] as FinanceAllocationMethod[]).map(
                      (m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setAllocationMethod(m);
                            applyAutoSplit(
                              splitScope,
                              m,
                              enteredAmount,
                              selectedProjectIds,
                              projectId
                            );
                          }}
                          className={`cursor-pointer rounded-lg border px-2 py-2 text-xs font-semibold ${
                            allocationMethod === m
                              ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {m}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Allocation Editor */}
              {splitScope === "projects" ? (
                <div className="rounded-lg border border-slate-200 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h3 className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <Scale size={16} className="text-indigo-600" />
                        Select Projects & Allocation Amounts
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {allocationMethod === "Proportional"
                          ? "Auto-split proportionally by each project's allocated budget."
                          : allocationMethod === "Equal"
                          ? "Auto-split equally across all selected projects."
                          : "Enter exact NPR shares manually for each selected project."}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                      {selectedProjectIds.length} selected
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {projects.map((proj) => {
                      const checked = selectedProjectIds.includes(proj.id);
                      const enteredShare = round2(Number(projectAllocations[proj.id] || 0));
                      const shareExceeds =
                        checked &&
                        enteredShare > 0 &&
                        proj.budget > 0 &&
                        enteredShare > proj.remainingBudget;
                      return (
                        <div
                          key={proj.id}
                          className={`grid gap-2 rounded-lg border p-2.5 sm:grid-cols-[1fr_160px] sm:items-center ${
                            shareExceeds
                              ? "border-amber-300 bg-amber-50/50"
                              : checked
                              ? "border-indigo-200 bg-indigo-50/40"
                              : "border-slate-200"
                          }`}
                        >
                          <label className="flex cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleProjectChoice(proj.id)}
                              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                            />
                            <div>
                              <p className="text-sm font-medium text-slate-800">
                                {proj.code} · {proj.name}
                              </p>
                              <p className="text-xs text-slate-500">
                                Budget: {formatNPR(proj.budget)} · Remaining: {formatNPR(proj.remainingBudget)}
                              </p>
                              {shareExceeds && (
                                <p className="mt-0.5 text-[11px] font-medium text-amber-700">
                                  Exceeds project remaining budget by {formatNPR(round2(enteredShare - proj.remainingBudget))}
                                </p>
                              )}
                            </div>
                          </label>

                          <input
                            type="number"
                            min="0"
                            disabled={!checked}
                            value={checked ? projectAllocations[proj.id] || "" : ""}
                            onChange={(event) => {
                              setAllocationMethod("Manual");
                              setProjectAllocations((prev) => ({
                                ...prev,
                                [proj.id]: event.target.value,
                              }));
                            }}
                            placeholder="Amount (NPR)"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 disabled:bg-slate-100"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 p-4 space-y-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Project *
                    </label>
                    <select
                      value={projectId}
                      onChange={(event) => {
                        const nextId = event.target.value;
                        setProjectId(nextId);
                        setAllocations({});
                        applyAutoSplit(
                          "activities",
                          allocationMethod,
                          enteredAmount,
                          selectedProjectIds,
                          nextId
                        );
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="">Select project</option>
                      {projects.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.code} · {item.name} (Remaining: {formatNPR(item.remainingBudget)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {projectId && selectedActivities.length === 0 && (
                    <p className="text-sm text-slate-500">
                      No activities available for this project.
                    </p>
                  )}

                  <div className="space-y-3">
                    {selectedActivities.map((activity) => {
                      const actShare = round2(Number(allocations[activity.id] || 0));
                      const actExceeds =
                        actShare > 0 &&
                        activity.allocatedBudget > 0 &&
                        actShare > activity.remainingBudget;
                      return (
                        <div
                          key={activity.id}
                          className={`grid gap-2 rounded-lg border p-2.5 sm:grid-cols-[1fr_160px] sm:items-center ${
                            actExceeds ? "border-amber-300 bg-amber-50/50" : "border-slate-200"
                          }`}
                        >
                          <div>
                            <p className="text-xs font-medium text-indigo-600">
                              {activity.code}
                            </p>
                            <p className="text-sm text-slate-700">
                              {activity.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Allocated: {formatNPR(activity.allocatedBudget)} · Remaining: {formatNPR(activity.remainingBudget)}
                            </p>
                            {actExceeds && (
                              <p className="mt-0.5 text-[11px] font-medium text-amber-700">
                                Exceeds activity remaining budget by {formatNPR(round2(actShare - activity.remainingBudget))}
                              </p>
                            )}
                          </div>

                          <input
                            type="number"
                            min="0"
                            value={allocations[activity.id] || ""}
                            onChange={(event) => {
                              setAllocationMethod("Manual");
                              setAllocations((previous) => ({
                                ...previous,
                                [activity.id]: event.target.value,
                              }));
                            }}
                            placeholder="Amount (NPR)"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Allocation Summary */}
              <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Allocation Summary Total</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatNPR(activeAllocatedTotal)}
                  </span>
                </div>

                <div className="mt-1.5 flex items-center justify-between text-sm">
                  <span className="text-slate-600">Original Expense Amount</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatNPR(enteredAmount)}
                  </span>
                </div>

                <div className="mt-2.5 border-t border-slate-200 pt-2.5">
                  {activeAllocatedTotal === enteredAmount && enteredAmount > 0 ? (
                    <p className="flex items-center gap-2 text-xs font-medium text-emerald-600">
                      <CheckCircle2 size={15} />
                      Allocation total matches the original expense amount.
                    </p>
                  ) : (
                    <p className="text-xs font-medium text-amber-600">
                      Difference remaining:{" "}
                      {formatNPR(round2(enteredAmount - activeAllocatedTotal))}
                    </p>
                  )}
                </div>
              </div>

              {overrunWarnings.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle size={15} className="text-amber-600" />
                    Budget Overrun Warning
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4">
                    {overrunWarnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-[11px] text-amber-800">
                    The Project Manager will be required to explicitly acknowledge this overrun before approving.
                  </p>
                </div>
              )}

              {/* Mandatory Supporting Bill / Receipt */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Supporting Bill / Receipt *
                </label>

                {!billFile && !existingBillUrl ? (
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30">
                    <Upload size={22} className="mb-1.5 text-indigo-600" />
                    <span className="text-sm font-medium text-slate-800">
                      Upload Shared Cost Bill or Receipt
                    </span>
                    <span className="mt-1 text-xs text-slate-500">
                      PDF · JPG · PNG · WebP · Max 5 MB
                    </span>
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      onChange={(event) => {
                        handleBillFileChange(event.target.files?.[0] ?? null);
                        event.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      {billPreviewUrl && !isPdfBill(billPreviewUrl, billFile?.name ?? "") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={billPreviewUrl}
                          alt="Bill preview"
                          className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover bg-white"
                        />
                      ) : existingBillUrl && !billFile && !isPdfBill(existingBillUrl, existingBillName ?? "") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={existingBillUrl}
                          alt="Existing bill preview"
                          className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover bg-white"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-600">
                          <FileText size={22} />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {billFile?.name || existingBillName || "Supporting bill"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {billFile
                            ? `${(billFile.size / 1024).toFixed(0)} KB · Ready to upload`
                            : "Previously attached bill"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(billPreviewUrl || existingBillUrl) && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewBill({
                              title: title || "Shared Cost Bill",
                              code: editingCostId || resubmittingFromCode || "Preview",
                              fileName: billFile?.name || existingBillName || "Supporting bill",
                              url: (billPreviewUrl || existingBillUrl)!,
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye size={13} />
                          Preview
                        </button>
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50">
                        <Upload size={13} />
                        Replace
                        <input
                          type="file"
                          accept=".pdf,image/jpeg,image/png,image/webp"
                          onChange={(event) => {
                            handleBillFileChange(event.target.files?.[0] ?? null);
                            event.target.value = "";
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          if (billPreviewUrl) URL.revokeObjectURL(billPreviewUrl);
                          setBillFile(null);
                          setBillPreviewUrl(null);
                          setExistingBillUrl(null);
                          setExistingBillName(null);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 size={13} />
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Add invoice, month, or rationale details..."
                  rows={2}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  <AlertCircle className="mt-0.5 shrink-0" size={16} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                This allocation will be submitted for Project Manager approval before counting as project spending.
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 p-5">
              <button
                onClick={resetForm}
                disabled={submitting}
                className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>

              <button
                onClick={handleAddCost}
                disabled={submitting}
                className="flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting && <Loader2 className="animate-spin" size={16} />}
                {formMode === "edit"
                  ? "Save Pending Changes"
                  : formMode === "fix"
                  ? "Resubmit for PM Approval"
                  : "Submit for PM Approval"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bill Preview Modal */}
      {viewBill && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {viewBill.code} · {viewBill.title}
                </h3>
                <p className="text-xs text-slate-500">{viewBill.fileName}</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={viewBill.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Open in new tab
                </a>
                <button
                  type="button"
                  onClick={() => setViewBill(null)}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 p-4">
              {isPdfBill(viewBill.url, viewBill.fileName) ? (
                <iframe
                  src={viewBill.url}
                  title={viewBill.fileName}
                  className="h-[70vh] w-full rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={viewBill.url}
                  alt={viewBill.fileName}
                  className="mx-auto max-h-[70vh] rounded-lg border border-slate-200 bg-white object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </main>
    </>
  );
}

function StatusBadge({
  status,
}: {
  status: FinanceSharedCost["status"];
}) {
  const styles: Record<FinanceSharedCost["status"], string> = {
    "Pending Approval": "bg-amber-50 text-amber-700",
    Approved: "bg-emerald-50 text-emerald-700",
    Rejected: "bg-rose-50 text-rose-700",
    Withdrawn: "bg-slate-100 text-slate-600",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {status}
    </span>
  );
}
