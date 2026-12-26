"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  Plus,
  RotateCcw,
  Eye,
  Pencil,
  X,
  Check,
  MapPin,
  Calendar,
  Loader2,
  Target,
  Trash2,
  AlertTriangle,
  Scale,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import StatCard from "@/components/StatCard";
import { markManagerNotificationsReadAction } from "@/app/actions/manager/dashboard";
import {
  createManagerProjectAction,
  updateManagerProjectAction,
} from "@/app/actions/manager/project";
import { npr } from "@/lib/format";
import { getDistrictsForProvince } from "@/lib/nepal-locations";
import {
  distributeWeightsEqually,
  MASTER_TARGET_UNITS,
  MAX_MASTER_TARGETS,
  MAX_TARGET_DESCRIPTION_LENGTH,
  MAX_TARGET_TITLE_LENGTH,
  NEPAL_PROVINCES,
  PROJECT_CATEGORIES,
  validateCreateProjectPayload,
  type MasterTargetLevel,
  type MasterTargetUnit,
} from "@/lib/project-master-targets";
import type { DashboardNotice } from "@/lib/types/dashboard";
import type {
  CreateProjectInput,
  ManagerOption,
  ManagerProjectCategory,
  ManagerProjectRow,
  ManagerProjectsPageData,
  ManagerProjectStatus,
  UpdateProjectInput,
} from "@/lib/types/manager-projects";

const CATEGORIES: ManagerProjectCategory[] = [...PROJECT_CATEGORIES];

const STATUSES: ManagerProjectStatus[] = ["Ongoing", "Completed", "Delayed"];

const PROVINCES: string[] = [...NEPAL_PROVINCES];

const statusStyles: Record<
  ManagerProjectStatus,
  { badge: string; dot: string; bar: string }
> = {
  Ongoing: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  Completed: {
    badge: "bg-blue-50 text-blue-700 border-blue-200/60",
    dot: "bg-blue-500",
    bar: "bg-blue-600",
  },
  Delayed: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/60",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
  },
};

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";
const labelCls = "text-xs font-bold text-slate-700 uppercase tracking-wide";
const selectCls =
  "rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer";

function formatDate(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Modal({
  title,
  subtitle,
  eyebrow,
  icon,
  onClose,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  icon?: ReactNode;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus();
  }, []);

  function handleKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
    ).filter((el) => !el.hasAttribute("disabled"));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`flex max-h-[92vh] w-full ${
          wide ? "max-w-3xl" : "max-w-lg"
        } flex-col rounded-2xl bg-white shadow-2xl outline-none`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon}
            <div className="min-w-0">
              {eyebrow && (
                <span className="text-xs font-bold text-blue-600">{eyebrow}</span>
              )}
              <h3 id={titleId} className="text-base font-bold text-slate-900">
                {title}
              </h3>
              {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const iconBox = (bg: string, fg: string, icon: ReactNode) => (
  <span
    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${bg} ${fg}`}
  >
    {icon}
  </span>
);

type DraftMasterTarget = {
  key: string;
  title: string;
  description: string;
  level: MasterTargetLevel;
  targetValue: string;
  unit: MasterTargetUnit;
  weight: string;
  deadline: string;
};

function makeEmptyTarget(index: number, defaultDeadline: string): DraftMasterTarget {
  return {
    key: `tgt-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    title: "",
    description: "",
    level: "Output",
    targetValue: "",
    unit: "Students",
    weight: index === 0 ? "100" : "",
    deadline: defaultDeadline,
  };
}

function CreateProjectModal({
  defaultCode,
  managers,
  defaultManagerId,
  pending,
  serverError,
  serverFieldErrors,
  serverTargetErrors,
  onClose,
  onCreate,
}: {
  defaultCode: string;
  managers: ManagerOption[];
  defaultManagerId: string;
  pending: boolean;
  serverError: string;
  serverFieldErrors: Record<string, string>;
  serverTargetErrors: Record<number, Record<string, string>>;
  onClose: () => void;
  onCreate: (input: CreateProjectInput) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ManagerProjectCategory>("Education & Literacy");
  const [location, setLocation] = useState("");
  const [province, setProvince] = useState(PROVINCES[0]);
  const [district, setDistrict] = useState<string>(
    () => getDistrictsForProvince(PROVINCES[0])[0] ?? ""
  );
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("2026-06-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [budget, setBudget] = useState("1000000");
  const [managerId, setManagerId] = useState(defaultManagerId);
  const [targets, setTargets] = useState<DraftMasterTarget[]>(() => [
    makeEmptyTarget(0, "2026-12-31"),
  ]);
  const [localError, setLocalError] = useState("");
  const [localFieldErrors, setLocalFieldErrors] = useState<Record<string, string>>({});
  const [localTargetErrors, setLocalTargetErrors] = useState<
    Record<number, Record<string, string>>
  >({});
  const submitLockRef = useRef(false);

  const provinceDistricts = useMemo(
    () => getDistrictsForProvince(province),
    [province]
  );
  const hasInvalidDateRange = Boolean(startDate && endDate && endDate <= startDate);

  useEffect(() => {
    if (!pending) {
      submitLockRef.current = false;
    }
  }, [pending]);

  const numericBudget = Number(budget);
  const totalWeight = useMemo(
    () =>
      targets.reduce((sum, t) => {
        const w = t.weight.trim() === "" ? 0 : Number(t.weight);
        return sum + (Number.isInteger(w) && w > 0 ? w : 0);
      }, 0),
    [targets]
  );
  const hasInvalidWeightValue = targets.some((t) => {
    const trimmed = t.weight.trim();
    if (!trimmed) return true;
    const w = Number(trimmed);
    return !Number.isInteger(w) || w < 1 || w > 100;
  });
  const remainingWeight = 100 - totalWeight;
  const weightIsExact = totalWeight === 100 && !hasInvalidWeightValue;

  const fieldErrors =
    Object.keys(localFieldErrors).length > 0 ? localFieldErrors : serverFieldErrors;
  const targetErrors =
    Object.keys(localTargetErrors).length > 0 ? localTargetErrors : serverTargetErrors;
  const error = localError || serverError;

  function clearErrors() {
    setLocalError("");
    setLocalFieldErrors({});
    setLocalTargetErrors({});
  }

  function handleAddTarget() {
    if (targets.length >= MAX_MASTER_TARGETS) return;
    clearErrors();
    setTargets((prev) => [...prev, makeEmptyTarget(prev.length, endDate)]);
  }

  function handleRemoveTarget(idx: number) {
    if (targets.length <= 1) return;
    clearErrors();
    setTargets((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleDistributeEqually() {
    if (targets.length === 0) return;
    clearErrors();
    const weights = distributeWeightsEqually(targets.length);
    setTargets((prev) =>
      prev.map((t, idx) => ({ ...t, weight: String(weights[idx] ?? 0) }))
    );
  }

  function updateTarget(idx: number, patch: Partial<DraftMasterTarget>) {
    clearErrors();
    setTargets((prev) =>
      prev.map((t, i) => (i === idx ? { ...t, ...patch } : t))
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending || submitLockRef.current) return;

    const validation = validateCreateProjectPayload({
      name,
      description,
      category,
      location,
      district,
      province,
      budget,
      startDate,
      endDate,
      managerId,
      targets: targets.map((t) => ({
        title: t.title,
        description: t.description,
        level: t.level,
        targetValue: t.targetValue,
        unit: t.unit,
        weight: t.weight,
        deadline: t.deadline,
      })),
    });

    if (!validation.ok) {
      setLocalError(validation.error);
      setLocalFieldErrors(validation.fieldErrors ?? {});
      setLocalTargetErrors(validation.targetErrors ?? {});
      return;
    }

    clearErrors();
    submitLockRef.current = true;
    onCreate({
      name: validation.data.name,
      description: validation.data.description,
      category: validation.data.category,
      location: validation.data.location,
      district: validation.data.district,
      province: validation.data.province,
      budget: validation.data.budget,
      startDate: validation.data.startDateIso,
      endDate: validation.data.endDateIso,
      managerId: validation.data.managerId,
      targets: validation.data.targets.map((t) => ({
        title: t.title,
        description: t.description ?? undefined,
        level: t.level,
        targetValue: t.targetValue,
        unit: t.unit,
        weight: t.weight,
        deadline: t.deadlineIso,
      })),
    });
  }

  const normalizedTitleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of targets) {
      const k = t.title.trim().toLowerCase();
      if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return counts;
  }, [targets]);

  return (
    <Modal
      wide
      title="Create New Project"
      subtitle="Define project scope, budget, manager, and weighted master targets"
      icon={iconBox("bg-blue-50", "text-blue-600", <FolderKanban className="h-4 w-4" />)}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 overflow-y-auto p-6 flex flex-col gap-6"
      >
        {/* Section 1: Project Information */}
        <section className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                1. Project Information
              </h4>
              <p className="text-[11px] text-slate-500">
                Core identification, sector classification, and intervention area
              </p>
            </div>
            <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-blue-700">
              Next Code: {defaultCode}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block">
                <span className={labelCls}>
                  Project Name <span className="text-rose-500">*</span>
                </span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rural Student Digital Literacy"
                  value={name}
                  onChange={(e) => {
                    clearErrors();
                    setName(e.target.value);
                  }}
                  className={inputCls}
                />
              </label>
              {fieldErrors.name && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label className="block">
                <span className={labelCls}>Project Code</span>
                <input
                  type="text"
                  readOnly
                  value={defaultCode}
                  aria-readonly="true"
                  className={`${inputCls} bg-slate-100 font-mono text-slate-600 cursor-not-allowed`}
                />
                <span className="text-[11px] text-slate-400 mt-0.5 block">
                  Auto-assigned atomically by server
                </span>
              </label>
            </div>
          </div>

          <label className="block">
            <span className={labelCls}>
              Project Description <span className="text-rose-500">*</span>
            </span>
            <textarea
              rows={2}
              required
              placeholder="Outline project objectives, target groups, and intended impact..."
              value={description}
              onChange={(e) => {
                clearErrors();
                setDescription(e.target.value);
              }}
              className={inputCls}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.description}</p>
            )}
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block">
              <span className={labelCls}>
                Project Category <span className="text-rose-500">*</span>
              </span>
              <select
                value={category}
                onChange={(e) => {
                  clearErrors();
                  setCategory(e.target.value as ManagerProjectCategory);
                }}
                className={`${inputCls} cursor-pointer`}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelCls}>
                Province <span className="text-rose-500">*</span>
              </span>
              <select
                value={province}
                onChange={(e) => {
                  clearErrors();
                  const nextProv = e.target.value;
                  setProvince(nextProv);
                  const nextDistricts = getDistrictsForProvince(nextProv);
                  setDistrict(nextDistricts[0] ?? "");
                }}
                className={`${inputCls} cursor-pointer`}
              >
                {PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelCls}>
                District <span className="text-rose-500">*</span>
              </span>
              <select
                value={district}
                onChange={(e) => {
                  clearErrors();
                  setDistrict(e.target.value);
                }}
                className={`${inputCls} cursor-pointer`}
              >
                {provinceDistricts.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
              {fieldErrors.district && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.district}</p>
              )}
            </label>

            <label className="block">
              <span className={labelCls}>
                Location / Municipality <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                placeholder="e.g. Bidur Municipality"
                value={location}
                onChange={(e) => {
                  clearErrors();
                  setLocation(e.target.value);
                }}
                className={inputCls}
              />
              {fieldErrors.location && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.location}</p>
              )}
            </label>
          </div>
        </section>

        {/* Section 2: Project Timeline and Budget */}
        <section className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5 flex flex-col gap-4">
          <div className="border-b border-slate-200/70 pb-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              2. Project Timeline &amp; Budget
            </h4>
            <p className="text-[11px] text-slate-500">
              All master target deadlines must fall within the project duration
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className={labelCls}>
                Approved Budget (NPR) <span className="text-rose-500">*</span>
              </span>
              <input
                type="number"
                required
                min="1"
                step="any"
                placeholder="e.g. 1000000"
                value={budget}
                onChange={(e) => {
                  clearErrors();
                  setBudget(e.target.value);
                }}
                className={inputCls}
              />
              {Number.isFinite(numericBudget) && numericBudget > 0 && (
                <span className="text-[11px] font-semibold text-emerald-600 mt-1 block">
                  {npr(numericBudget)}
                </span>
              )}
              {fieldErrors.budget && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.budget}</p>
              )}
            </label>

            <label className="block">
              <span className={labelCls}>
                Start Date <span className="text-rose-500">*</span>
              </span>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  clearErrors();
                  setStartDate(e.target.value);
                }}
                className={inputCls}
              />
              {fieldErrors.startDate && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.startDate}</p>
              )}
            </label>

            <label className="block">
              <span className={labelCls}>
                End Date <span className="text-rose-500">*</span>
              </span>
              <input
                type="date"
                required
                min={startDate || undefined}
                value={endDate}
                onChange={(e) => {
                  clearErrors();
                  setEndDate(e.target.value);
                }}
                className={inputCls}
              />
              {(fieldErrors.endDate || hasInvalidDateRange) && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.endDate ?? "Project end date must be after start date."}
                </p>
              )}
            </label>
          </div>
        </section>

        {/* Section 3: Project Manager Assignment */}
        <section className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5 flex flex-col gap-3">
          <div className="border-b border-slate-200/70 pb-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              3. Project Manager Assignment
            </h4>
            <p className="text-[11px] text-slate-500">
              Only active Project Managers within your organization can lead this project
            </p>
          </div>

          <label className="block">
            <span className={labelCls}>
              Project Manager <span className="text-rose-500">*</span>
            </span>
            <select
              value={managerId}
              onChange={(e) => {
                clearErrors();
                setManagerId(e.target.value);
              }}
              className={`${inputCls} cursor-pointer`}
            >
              {managers.map((mgr) => (
                <option key={mgr.id} value={mgr.id}>
                  {mgr.name}
                </option>
              ))}
            </select>
            {fieldErrors.managerId && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.managerId}</p>
            )}
          </label>
        </section>

        {/* Section 4: Project Master Targets */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 flex flex-col gap-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Target className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  4. Project Master Targets ({targets.length}/{MAX_MASTER_TARGETS})
                </h4>
                <p className="text-[11px] text-slate-500">
                  Define measurable Output and Outcome indicators summing to 100% weight
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDistributeEqually}
                disabled={pending || targets.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <Scale className="h-3.5 w-3.5 text-blue-600" />
                Distribute Equally
              </button>
              <button
                type="button"
                onClick={handleAddTarget}
                disabled={pending || targets.length >= MAX_MASTER_TARGETS}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Target
              </button>
            </div>
          </div>

          {/* Output vs Outcome guidance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2 text-blue-900">
              <span className="font-bold">Output Targets:</span> Directly delivered services or
              counts (allocatable across project activities later).
            </div>
            <div className="rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2 text-violet-900">
              <span className="font-bold">Outcome Targets:</span> Longer-term changes tracked at
              project level with assessments or follow-ups.
            </div>
          </div>

          {/* Total Weight & Remaining Weight Indicator */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              weightIsExact
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : totalWeight > 100
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {weightIsExact ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>
                Total Weight: <strong>{totalWeight}%</strong>
              </span>
            </div>
            <span>
              {weightIsExact
                ? "100% allocated — Ready to submit"
                : totalWeight > 100
                  ? `Exceeds 100% by ${totalWeight - 100}%`
                  : hasInvalidWeightValue
                    ? "Enter integer weights (1–100%) summing to 100%"
                    : `Remaining Weight: ${remainingWeight}%`}
            </span>
          </div>

          {fieldErrors.targets && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {fieldErrors.targets}
            </p>
          )}

          {/* Repeatable Target Cards */}
          <div className="flex flex-col gap-3.5">
            {targets.map((tgt, idx) => {
              const tErr = targetErrors[idx] ?? {};
              const normalized = tgt.title.trim().toLowerCase();
              const isLiveDuplicate =
                normalized.length > 0 && (normalizedTitleCounts.get(normalized) ?? 0) > 1;
              const isDeadlineOutside =
                Boolean(tgt.deadline) &&
                Boolean(startDate) &&
                Boolean(endDate) &&
                (tgt.deadline < startDate || tgt.deadline > endDate);

              return (
                <div
                  key={tgt.key}
                  className={`rounded-xl border p-4 transition ${
                    tgt.level === "Outcome"
                      ? "border-violet-200/80 bg-violet-50/20"
                      : "border-slate-200 bg-slate-50/50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        Master Target #{idx + 1}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold border ${
                          tgt.level === "Outcome"
                            ? "border-violet-200 bg-violet-100 text-violet-700"
                            : "border-blue-200 bg-blue-100 text-blue-700"
                        }`}
                      >
                        {tgt.level}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveTarget(idx)}
                      disabled={pending || targets.length <= 1}
                      aria-label={`Remove target ${idx + 1}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block">
                        <span className={labelCls}>
                          Target Title / Indicator <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="text"
                          required
                          maxLength={MAX_TARGET_TITLE_LENGTH}
                          placeholder={
                            tgt.level === "Output"
                              ? "e.g. Students Trained in Digital Literacy"
                              : "e.g. Participants Improved Literacy Skills"
                          }
                          value={tgt.title}
                          onChange={(e) => updateTarget(idx, { title: e.target.value })}
                          className={inputCls}
                        />
                      </label>
                      {(tErr.title || isLiveDuplicate) && (
                        <p className="mt-1 text-xs font-medium text-rose-600">
                          {tErr.title ?? "Duplicate target title within the same project."}
                        </p>
                      )}
                    </div>

                    <div>
                      <span className={labelCls}>
                        Target Level <span className="text-rose-500">*</span>
                      </span>
                      <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
                        {(["Output", "Outcome"] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => updateTarget(idx, { level: lvl })}
                            className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                              tgt.level === lvl
                                ? lvl === "Outcome"
                                  ? "bg-violet-600 text-white shadow-2xs"
                                  : "bg-blue-600 text-white shadow-2xs"
                                : "text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                      {tErr.level && (
                        <p className="mt-1 text-xs font-medium text-rose-600">{tErr.level}</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block">
                      <span className={labelCls}>Description (Optional)</span>
                      <input
                        type="text"
                        maxLength={MAX_TARGET_DESCRIPTION_LENGTH}
                        placeholder="Clarify measurement definition or verification scope..."
                        value={tgt.description}
                        onChange={(e) => updateTarget(idx, { description: e.target.value })}
                        className={inputCls}
                      />
                    </label>
                    {tErr.description && (
                      <p className="mt-1 text-xs font-medium text-rose-600">{tErr.description}</p>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block">
                        <span className={labelCls}>
                          Target Value <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="number"
                          required
                          min="0.01"
                          step="any"
                          placeholder="e.g. 100"
                          value={tgt.targetValue}
                          onChange={(e) => updateTarget(idx, { targetValue: e.target.value })}
                          className={inputCls}
                        />
                      </label>
                      {tErr.targetValue && (
                        <p className="mt-1 text-xs font-medium text-rose-600">{tErr.targetValue}</p>
                      )}
                    </div>

                    <div>
                      <label className="block">
                        <span className={labelCls}>
                          Unit <span className="text-rose-500">*</span>
                        </span>
                        <select
                          value={tgt.unit}
                          onChange={(e) =>
                            updateTarget(idx, { unit: e.target.value as MasterTargetUnit })
                          }
                          className={`${inputCls} cursor-pointer`}
                        >
                          {MASTER_TARGET_UNITS.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </select>
                      </label>
                      {tErr.unit && (
                        <p className="mt-1 text-xs font-medium text-rose-600">{tErr.unit}</p>
                      )}
                    </div>

                    <div>
                      <label className="block">
                        <span className={labelCls}>
                          Weight (%) <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="number"
                          required
                          min="1"
                          max="100"
                          step="1"
                          placeholder="e.g. 50"
                          value={tgt.weight}
                          onChange={(e) => updateTarget(idx, { weight: e.target.value })}
                          className={inputCls}
                        />
                      </label>
                      {tErr.weight && (
                        <p className="mt-1 text-xs font-medium text-rose-600">{tErr.weight}</p>
                      )}
                    </div>

                    <div>
                      <label className="block">
                        <span className={labelCls}>
                          Deadline <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="date"
                          required
                          min={startDate || undefined}
                          max={endDate || undefined}
                          value={tgt.deadline}
                          onChange={(e) => updateTarget(idx, { deadline: e.target.value })}
                          className={inputCls}
                        />
                      </label>
                      {(tErr.deadline || isDeadlineOutside) && (
                        <p className="mt-1 text-xs font-medium text-rose-600">
                          {tErr.deadline ??
                            "Deadline must fall within the project start and end dates."}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
          >
            {error}
          </div>
        )}

        {/* Section 5: Submit / Cancel */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <span className="text-xs text-slate-500">
            {weightIsExact
              ? "Project and all master targets will be saved atomically."
              : "Master target weights must sum to exactly 100% before creating."}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending || !weightIsExact || targets.length === 0}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {pending ? "Creating Project..." : "Create Project"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function EditProjectModal({
  project,
  pending,
  serverError,
  onClose,
  onSave,
}: {
  project: ManagerProjectRow;
  pending: boolean;
  serverError: string;
  onClose: () => void;
  onSave: (input: UpdateProjectInput) => void;
}) {
  const [name, setName] = useState(project.name);
  const [status, setStatus] = useState<ManagerProjectStatus>(project.status);
  const [budget, setBudget] = useState(String(project.budget));
  const [location, setLocation] = useState(project.location);
  const [district, setDistrict] = useState(
    project.district && project.district !== "—" ? project.district : ""
  );
  const [endDate, setEndDate] = useState(project.endDate);
  const [description, setDescription] = useState(project.description);
  const [localError, setLocalError] = useState("");
  const editDistricts = useMemo(
    () => getDistrictsForProvince(project.province),
    [project.province]
  );

  const error = localError || serverError;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;

    const numericBudget = Number(budget);
    if (!name.trim()) return setLocalError("Project title is required.");
    if (!location.trim()) return setLocalError("Location is required.");
    if (editDistricts.length > 0 && !district.trim()) {
      return setLocalError("District is required.");
    }
    if (!endDate || endDate <= project.startDate) {
      return setLocalError("Target completion date must be after the project start date.");
    }
    if (!(numericBudget > 0)) return setLocalError("Budget must be greater than 0 NPR.");

    setLocalError("");
    onSave({
      id: project.id,
      name: name.trim(),
      status,
      budget: numericBudget,
      location: location.trim(),
      ...(district.trim() ? { district: district.trim() } : {}),
      endDate,
      description: description.trim(),
    });
  }

  return (
    <Modal
      wide
      eyebrow={project.code}
      title={`Edit ${project.name}`}
      subtitle="Update execution status, budget, location, and timeline"
      icon={iconBox("bg-blue-50", "text-blue-600", <Pencil className="h-4 w-4" />)}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-6 flex flex-col gap-4"
      >
        {!project.hasMasterTargets && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <span>
              Legacy project without Master Targets configured. 100% master target weight
              validation is not enforced when editing this project.
            </span>
          </div>
        )}

        <label className="block">
          <span className={labelCls}>Project Title</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              setLocalError("");
              setName(e.target.value);
            }}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>Project Status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ManagerProjectStatus)}
              className={`${inputCls} cursor-pointer`}
            >
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>Target Progress (%)</span>
            <input
              type="text"
              readOnly
              value={`${project.progress}%`}
              className={`${inputCls} bg-slate-50 text-slate-600`}
            />
            <span className="mt-0.5 block text-[11px] text-slate-400">
              Calculated from verified project targets.
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>Approved Budget (NPR)</span>
            <input
              type="number"
              min="1"
              step="any"
              value={budget}
              onChange={(e) => {
                setLocalError("");
                setBudget(e.target.value);
              }}
              className={inputCls}
            />
          </label>

          <label className="block">
            <span className={labelCls}>Location</span>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => {
                setLocalError("");
                setLocation(e.target.value);
              }}
              className={inputCls}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelCls}>District</span>
            {editDistricts.length > 0 ? (
              <select
                value={district}
                onChange={(e) => {
                  setLocalError("");
                  setDistrict(e.target.value);
                }}
                className={`${inputCls} cursor-pointer`}
              >
                <option value="">Select district</option>
                {editDistricts.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder="e.g. Nuwakot"
                value={district}
                onChange={(e) => {
                  setLocalError("");
                  setDistrict(e.target.value);
                }}
                className={inputCls}
              />
            )}
          </label>

          <label className="block">
            <span className={labelCls}>Target Completion Date</span>
            <input
              type="date"
              required
              min={project.startDate || undefined}
              value={endDate}
              onChange={(e) => {
                setLocalError("");
                setEndDate(e.target.value);
              }}
              className={inputCls}
            />
          </label>
        </div>

        <label className="block">
          <span className={labelCls}>Description</span>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputCls}
          />
        </label>

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
          <button
            type="button"
            disabled={pending}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:opacity-60"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {pending ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function ManagerProjectsClient({
  initialData,
}: {
  initialData: ManagerProjectsPageData;
}) {
  const statusFilterId = useId();
  const categoryFilterId = useId();

  const [data, setData] = useState<ManagerProjectsPageData>(initialData);
  const [notices, setNotices] = useState<DashboardNotice[]>(initialData.notices);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"All" | ManagerProjectStatus>("All");
  const [selectedCategory, setSelectedCategory] = useState<"All" | ManagerProjectCategory>("All");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ManagerProjectRow | null>(null);
  const [modalError, setModalError] = useState("");
  const [modalFieldErrors, setModalFieldErrors] = useState<Record<string, string>>({});
  const [modalTargetErrors, setModalTargetErrors] = useState<
    Record<number, Record<string, string>>
  >({});
  const [successMessage, setSuccessMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const createInFlightRef = useRef(false);

  const { projects, managers, manager } = data;

  const totalProjects = projects.length;
  const ongoingProjects = projects.filter((p) => p.status === "Ongoing").length;
  const completedProjects = projects.filter((p) => p.status === "Completed").length;
  const delayedProjects = projects.filter((p) => p.status === "Delayed").length;

  const query = searchQuery.trim().toLowerCase();
  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchesSearch =
        query === "" ||
        p.name.toLowerCase().includes(query) ||
        p.code.toLowerCase().includes(query) ||
        p.location.toLowerCase().includes(query) ||
        p.district.toLowerCase().includes(query) ||
        p.province.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.projectManager.toLowerCase().includes(query);

      const matchesStatus = selectedStatus === "All" || p.status === selectedStatus;
      const matchesCategory = selectedCategory === "All" || p.category === selectedCategory;

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [projects, query, selectedStatus, selectedCategory]);

  function handleCreateProject(input: CreateProjectInput) {
    if (createInFlightRef.current) return;
    createInFlightRef.current = true;
    setModalError("");
    setModalFieldErrors({});
    setModalTargetErrors({});
    startTransition(async () => {
      try {
        const result = await createManagerProjectAction(input);
        if (!result.ok) {
          setModalError(result.error);
          setModalFieldErrors(result.fieldErrors ?? {});
          setModalTargetErrors(result.targetErrors ?? {});
          return;
        }
        setData(result.data);
        setNotices(result.data.notices);
        setSuccessMessage(
          `Project ${result.createdProject.code} · ${result.createdProject.name} created with ${result.createdProject.targetCount} master target${
            result.createdProject.targetCount === 1 ? "" : "s"
          }.`
        );
        setIsCreateOpen(false);
      } catch {
        setModalError(
          "Network or server error while creating project. Your entered form values have been preserved."
        );
      } finally {
        createInFlightRef.current = false;
      }
    });
  }

  function handleSaveEdit(input: UpdateProjectInput) {
    setModalError("");
    startTransition(async () => {
      const result = await updateManagerProjectAction(input);
      if (!result.ok) {
        setModalError(result.error);
        return;
      }
      setData(result.data);
      setNotices(result.data.notices);
      setEditingProject(null);
    });
  }

  function handleMarkAllRead() {
    setNotices((prev) => prev.map((n) => ({ ...n, read: true })));
    void markManagerNotificationsReadAction();
  }

  return (
    <>
      <ManagerTopBar
        title="Projects"
        subtitle="Manage and monitor all your organization's projects."
        searchPlaceholder="Search projects by name, code, location..."
        onSearch={setSearchQuery}
        managerName={manager.name}
        managerRole={manager.role}
        managerInitials={manager.initials}
        managerAvatarUrl={manager.avatarUrl}
        notices={notices}
        onMarkAllRead={handleMarkAllRead}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {successMessage && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 shadow-2xs"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMessage("")}
              aria-label="Dismiss success message"
              className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Projects"
            value={totalProjects}
            note="Active organization portfolio"
            icon={<FolderKanban className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="Ongoing"
            value={ongoingProjects}
            note="Active in execution"
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Completed"
            value={completedProjects}
            note="Goals verified & closed"
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="Delayed"
            value={delayedProjects}
            note="Awaiting attention & resources"
            icon={<Clock className="h-5 w-5" />}
            tone="rose"
            danger={delayedProjects > 0}
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor={statusFilterId} className="text-xs font-semibold text-slate-500">
                Status:
              </label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as "All" | ManagerProjectStatus)}
                className={selectCls}
              >
                <option value="All">All Statuses</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Delayed">Delayed</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor={categoryFilterId} className="text-xs font-semibold text-slate-500">
                Category:
              </label>
              <select
                id={categoryFilterId}
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(e.target.value as "All" | ManagerProjectCategory)
                }
                className={`${selectCls} max-w-[200px] truncate`}
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {(selectedStatus !== "All" || selectedCategory !== "All" || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedStatus("All");
                  setSelectedCategory("All");
                  setSearchQuery("");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setModalError("");
              setModalFieldErrors({});
              setModalTargetErrors({});
              setIsCreateOpen(true);
            }}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Create Project
          </button>
        </div>

        {/* Projects Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">
              All Projects ({filteredProjects.length})
            </h2>
            <span className="text-xs text-slate-500">
              Showing {filteredProjects.length} of {projects.length} records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Project Name &amp; Code</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Budget (NPR)</th>
                  <th className="px-6 py-3.5">Progress</th>
                  <th className="px-6 py-3.5">Timeline</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <FolderKanban className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-medium text-slate-700">No projects found</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {projects.length === 0
                          ? "Create your first project to get started."
                          : "Try adjusting your filters or search keywords."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredProjects.map((proj) => {
                    const st = statusStyles[proj.status];
                    return (
                      <tr key={proj.id} className="hover:bg-slate-50/60 transition group">
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-blue-600">{proj.code}</span>
                              {proj.hasMasterTargets ? (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  {proj.masterTargetCount} master target
                                  {proj.masterTargetCount === 1 ? "" : "s"}
                                </span>
                              ) : (
                                <span
                                  title="Legacy project without master targets; 100% master weight validation is not enforced."
                                  className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700"
                                >
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                  Legacy
                                </span>
                              )}
                            </div>
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                              {proj.name}
                            </span>
                            <span className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3 text-slate-400" />
                              {proj.location}
                              {proj.district && proj.district !== "—"
                                ? `, ${proj.district}`
                                : ""}{" "}
                              · {proj.province}
                            </span>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800">
                            {proj.category}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-slate-900">
                              {npr(proj.budget)}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {npr(proj.spent)} spent
                            </span>
                          </div>
                        </td>

                        <td className="px-6 py-4 min-w-[180px]">
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-xs font-semibold">
                              <span className="text-slate-700">{proj.progress}%</span>
                              <span className="text-[11px] text-slate-400">
                                {proj.progress >= 80
                                  ? "On Track"
                                  : proj.progress >= 40
                                    ? "Active"
                                    : "Initial Stage"}
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${st.bar}`}
                                style={{ width: `${Math.min(100, proj.progress)}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-xs text-slate-600 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span>
                              {formatDate(proj.startDate)} – {formatDate(proj.endDate)}
                            </span>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {proj.status}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/manager/projects/${proj.code}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-400" />
                              View Details
                            </Link>

                            <button
                              type="button"
                              onClick={() => {
                                setModalError("");
                                setEditingProject(proj);
                              }}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                              title="Edit project"
                              aria-label={`Edit ${proj.code}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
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

      {isCreateOpen && (
        <CreateProjectModal
          defaultCode={data.nextProjectCodePreview}
          managers={managers}
          defaultManagerId={manager.id}
          pending={isPending}
          serverError={modalError}
          serverFieldErrors={modalFieldErrors}
          serverTargetErrors={modalTargetErrors}
          onClose={() => {
            if (!isPending) setIsCreateOpen(false);
          }}
          onCreate={handleCreateProject}
        />
      )}

      {editingProject && (
        <EditProjectModal
          project={editingProject}
          pending={isPending}
          serverError={modalError}
          onClose={() => setEditingProject(null)}
          onSave={handleSaveEdit}
        />
      )}
    </>
  );
}
