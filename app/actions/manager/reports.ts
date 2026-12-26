"use server";

// Project Manager: Reports (backend).
// Reports are stored in the Report table. Each row is built from live project data:
// funding, approved expenses, targets and activities of the signed-in manager's organization.

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import type { Prisma, ReportType } from "@/app/generated/prisma/client";
import {
  computeBudgetedCostPerUnit,
  computeCostPerResult,
  computeProjectProgressInt,
  computeRemainingCash,
  round2,
  selectProjectProgressTargets,
  summarizeTargetsByUnit,
} from "@/lib/metrics";

/* ------------------------------------------------------------------ */
/* Types (shared with page.tsx)                                        */
/* ------------------------------------------------------------------ */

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
  generatedAtIso: string;
  generatedBy: string;
  format: ReportFormat;
  fileSize: string;
  summary: string;
  metrics?: { label: string; value: string; note?: string }[];
  breakdownItems?: { item: string; budget?: string; actual?: string; status: string }[];
  complianceItems?: { label: string; verified: boolean }[];
};

export type ReportProjectOption = { id: string; name: string; code: string };

export type ManagerReportsData = {
  reports: GeneratedReport[];
  projects: ReportProjectOption[];
};

export type ReportsResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type NewReportInput = {
  title: string;
  category: ReportCategory;
  projectId: string;
  format: ReportFormat;
  summary: string;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type ManagerUser = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  organizationId: string | null;
};

const CATEGORIES: ReportCategory[] = [
  "Donor Compliance",
  "Financial & Expense",
  "Monitoring & Evaluation (M&E)",
  "Activity Milestone",
];

const CATEGORY_TYPE: Record<ReportCategory, ReportType> = {
  "Donor Compliance": "FUNDING",
  "Financial & Expense": "FINANCIAL",
  "Monitoring & Evaluation (M&E)": "IMPACT",
  "Activity Milestone": "PROJECT_SUMMARY",
};

const TYPE_CATEGORY: Record<string, ReportCategory> = {
  FUNDING: "Donor Compliance",
  FINANCIAL: "Financial & Expense",
  IMPACT: "Monitoring & Evaluation (M&E)",
  RESULTS: "Monitoring & Evaluation (M&E)",
  PROJECT_SUMMARY: "Activity Milestone",
};

const TYPE_PREFIX: Record<ReportCategory, string> = {
  "Donor Compliance": "DON",
  "Financial & Expense": "FIN",
  "Monitoring & Evaluation (M&E)": "MNE",
  "Activity Milestone": "ACT",
};

const FORMATS: ReportFormat[] = ["PDF", "XLSX", "CSV"];

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });

const fmtMonth = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });

const nprFmt = (n: number) => `NPR ${Math.round(n).toLocaleString("en-IN")}`;

function scopeOf(user: ManagerUser): Prisma.ProjectWhereInput {
  return user.role === "SUPER_ADMIN"
    ? {}
    : { organizationId: user.organizationId ?? "__none__" };
}

function formatFromFileUrl(url: string | null): ReportFormat {
  if (!url) return "PDF";
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (ext === "xls" || ext === "xlsx") return "XLSX";
  if (ext === "csv") return "CSV";
  return "PDF";
}

function codeFor(type: ReportType, date: Date, id: string): string {
  const category = TYPE_CATEGORY[type] ?? "Activity Milestone";
  return `REP-${TYPE_PREFIX[category]}-${date.getFullYear()}-${id.slice(-4).toUpperCase()}`;
}

async function requireManager(): Promise<
  { ok: true; user: ManagerUser } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user || !user.isActive) {
    return { ok: false, error: "You must be signed in." };
  }
  if (user.role !== "PROJECT_MANAGER" && user.role !== "SUPER_ADMIN") {
    return { ok: false, error: "Only a Project Manager can use reports." };
  }
  if (user.role !== "SUPER_ADMIN" && !user.organizationId) {
    return { ok: false, error: "Your account is not linked to an organization." };
  }
  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Live figures per project                                            */
/* ------------------------------------------------------------------ */

type ProjectTargetFigure = {
  id: string;
  title: string;
  unit: string;
  weight: number;
  isMaster: boolean;
  targetValue: number;
  verifiedActual: number;
};

type ProjectFigures = {
  budget: number;
  allocated: number;
  approvedExpenses: number;
  pendingExpenses: number;
  confirmedFunding: number;
  confirmedFundingCount: number;
  mainTargetId: string | null;
  targetsTotal: number;
  targetsAchieved: number;
  targets: ProjectTargetFigure[];
  verifiedUpdates: number;
  activitiesTotal: number;
  activitiesCompleted: number;
  activitiesInProgress: number;
  activitiesPending: number;
};

const emptyFigures = (): ProjectFigures => ({
  budget: 0,
  allocated: 0,
  approvedExpenses: 0,
  pendingExpenses: 0,
  confirmedFunding: 0,
  confirmedFundingCount: 0,
  mainTargetId: null,
  targetsTotal: 0,
  targetsAchieved: 0,
  targets: [],
  verifiedUpdates: 0,
  activitiesTotal: 0,
  activitiesCompleted: 0,
  activitiesInProgress: 0,
  activitiesPending: 0,
});

function metricsFor(
  category: ReportCategory,
  f: ProjectFigures
): Pick<GeneratedReport, "metrics" | "breakdownItems" | "complianceItems"> {
  const remaining = round2(f.allocated - f.approvedExpenses);
  const remainingCash = computeRemainingCash(
    f.confirmedFunding,
    f.approvedExpenses
  );
  const utilization =
    f.allocated > 0 ? Math.round((f.approvedExpenses / f.allocated) * 100) : 0;

  const progressTargets = selectProjectProgressTargets(f.targets);
  const achievement = computeProjectProgressInt(progressTargets);

  const mainTarget =
    (f.mainTargetId
      ? f.targets.find((t) => t.id === f.mainTargetId)
      : undefined) ?? null;

  const unitSummary = summarizeTargetsByUnit(
    f.targets.map((t) => ({
      unit: t.unit,
      target: t.targetValue,
      actual: t.verifiedActual,
    }))
  );

  // Never sum mismatched units (e.g. "Units" + "Students"). Use the project's
  // main target if set, or aggregate only when all targets share one unit.
  const costTargetVal = mainTarget
    ? mainTarget.targetValue
    : unitSummary.singleUnitTotals?.target ?? 0;
  const costActualVal = mainTarget
    ? mainTarget.verifiedActual
    : unitSummary.singleUnitTotals?.actual ?? 0;
  const costUnitNote = unitSummary.hasMixedUnits && !mainTarget
    ? "Multiple target units"
    : "Verified results only";

  const actualCostPerUnit = computeCostPerResult(f.approvedExpenses, costActualVal);
  const budgetedCostPerUnit = computeBudgetedCostPerUnit(f.budget, costTargetVal);

  if (category === "Financial & Expense") {
    return {
      metrics: [
        { label: "Confirmed Funding", value: nprFmt(f.confirmedFunding), note: `Remaining cash: ${nprFmt(remainingCash)}` },
        { label: "Approved Expenses", value: nprFmt(f.approvedExpenses), note: "Bills & shared costs approved" },
        { label: "Actual Cost / Unit", value: actualCostPerUnit !== null ? nprFmt(actualCostPerUnit) : "N/A", note: budgetedCostPerUnit !== null ? `Budgeted: ${nprFmt(budgetedCostPerUnit)}` : costUnitNote },
        { label: "Remaining Cash", value: nprFmt(remainingCash), note: `Budget left: ${nprFmt(remaining)} (${utilization}% used)` },
      ],
      breakdownItems: [
        {
          item: "Planned project budget",
          budget: nprFmt(f.budget),
          actual: nprFmt(f.allocated),
          status: "Allocated",
        },
        {
          item: "Approved expenses (incl. shared)",
          budget: nprFmt(f.confirmedFunding),
          actual: nprFmt(f.approvedExpenses),
          status: `Remaining cash: ${nprFmt(remainingCash)}`,
        },
        {
          item: "Expenses waiting for review",
          budget: "-",
          actual: nprFmt(f.pendingExpenses),
          status: "Pending PM approval",
        },
      ],
    };
  }

  if (category === "Monitoring & Evaluation (M&E)") {
    const targetBreakdown: NonNullable<GeneratedReport["breakdownItems"]> =
      f.targets.length > 0
        ? f.targets.map((t) => ({
            item: `${t.title} (${t.unit})`,
            budget: `${t.targetValue.toLocaleString()} ${t.unit}`,
            actual: `${t.verifiedActual.toLocaleString()} ${t.unit}`,
            status:
              t.targetValue > 0 && t.verifiedActual >= t.targetValue
                ? "Target met"
                : "In progress",
          }))
        : [
            {
              item: "Targets",
              budget: "0",
              actual: "0",
              status: "No targets",
            },
          ];

    return {
      metrics: [
        { label: "Project Progress", value: `${achievement}%`, note: "Weighted verified progress" },
        { label: "Targets Achieved", value: `${f.targetsAchieved} / ${f.targetsTotal}`, note: "Active project targets" },
        { label: "Cost per Result", value: actualCostPerUnit !== null ? nprFmt(actualCostPerUnit) : "N/A", note: budgetedCostPerUnit !== null ? `Budgeted: ${nprFmt(budgetedCostPerUnit)}` : costUnitNote },
        { label: "Verified Field Updates", value: String(f.verifiedUpdates), note: `${f.activitiesInProgress} activities running` },
      ],
      breakdownItems: [
        ...targetBreakdown,
        {
          item: "Activities completed",
          budget: String(f.activitiesTotal),
          actual: String(f.activitiesCompleted),
          status: "PM verified",
        },
      ],
    };
  }

  if (category === "Donor Compliance") {
    return {
      metrics: [
        { label: "Confirmed Funding", value: nprFmt(f.confirmedFunding), note: "Confirmed by donors" },
        { label: "Remaining Cash", value: nprFmt(remainingCash), note: "Confirmed − approved expenses" },
        { label: "Budget Utilization", value: `${utilization}%`, note: "Approved ÷ allocated" },
        { label: "Verified Updates", value: String(f.verifiedUpdates), note: "Evidence confirmed" },
      ],
      complianceItems: [
        { label: "Donor confirmed the funding records of this project", verified: f.confirmedFundingCount > 0 },
        { label: "Approved expenses stay inside the allocated budget", verified: f.approvedExpenses <= f.allocated },
        { label: "Field targets have verified progress", verified: f.targets.some((t) => t.verifiedActual > 0) },
        { label: "Activities have been completed and confirmed", verified: f.activitiesCompleted > 0 },
      ],
    };
  }

  return {
    metrics: [
      { label: "Activities", value: `${f.activitiesCompleted} / ${f.activitiesTotal}`, note: "Completed" },
      { label: "In Progress", value: String(f.activitiesInProgress), note: "Field work running" },
      { label: "Not Started", value: String(f.activitiesPending), note: "Planned activities" },
      { label: "Verified Field Updates", value: String(f.verifiedUpdates), note: "Confirmed by PM" },
    ],
    breakdownItems: [
      {
        item: "Activity completion",
        budget: String(f.activitiesTotal),
        actual: String(f.activitiesCompleted),
        status: f.activitiesTotal > 0 && f.activitiesCompleted >= f.activitiesTotal ? "Complete" : "On track",
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getManagerReports(): Promise<ReportsResult<ManagerReportsData>> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;
    const scope = scopeOf(me);

    const [
      reportRows,
      projectRows,
      fundingRows,
      expenseRows,
      sharedCostRows,
      activityRows,
      targetRows,
    ] = await Promise.all([
        prisma.report.findMany({
          where: {
            OR: [{ project: scope }, { projectId: null, createdById: me.id }],
          },
          orderBy: { generatedAt: "desc" },
          include: {
            project: { select: { name: true, code: true, startDate: true, endDate: true } },
            createdBy: { select: { name: true, email: true } },
          },
        }),
        prisma.project.findMany({
          where: scope,
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            code: true,
            budget: true,
            allocatedBudget: true,
            mainTargetId: true,
            startDate: true,
            endDate: true,
          },
        }),
        prisma.fundingRecord.groupBy({
          by: ["projectId"],
          where: { status: "CONFIRMED", project: scope },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        prisma.expense.groupBy({
          by: ["projectId", "status"],
          where: { project: scope, status: { not: "WITHDRAWN" } },
          _sum: { amount: true },
        }),
        prisma.sharedCost.groupBy({
          by: ["projectId", "status"],
          where: { project: scope, status: { not: "WITHDRAWN" } },
          _sum: { amount: true },
        }),
        prisma.activity.groupBy({
          by: ["projectId", "status"],
          where: { project: scope },
          _count: { _all: true },
        }),
        prisma.target.findMany({
          where: { project: scope, status: { not: "CANCELLED" } },
          select: {
            id: true,
            projectId: true,
            title: true,
            unit: true,
            weight: true,
            isMaster: true,
            targetValue: true,
            status: true,
            updates: {
              where: { status: "VERIFIED" },
              select: { actualValue: true },
            },
          },
        }),
      ]);

    const figures = new Map<string, ProjectFigures>();
    const figuresFor = (projectId: string) => {
      let f = figures.get(projectId);
      if (!f) {
        f = emptyFigures();
        figures.set(projectId, f);
      }
      return f;
    };

    for (const p of projectRows) {
      const f = figuresFor(p.id);
      f.budget = Number(p.budget);
      f.allocated = Number(p.allocatedBudget);
      f.mainTargetId = p.mainTargetId;
    }

    for (const row of fundingRows) {
      const f = figuresFor(row.projectId);
      f.confirmedFunding = Number(row._sum.amount ?? 0);
      f.confirmedFundingCount = row._count._all;
    }

    for (const row of [...expenseRows, ...sharedCostRows]) {
      const f = figuresFor(row.projectId);
      const amount = Number(row._sum.amount ?? 0);
      if (row.status === "APPROVED") f.approvedExpenses += amount;
      else if (row.status === "PENDING") f.pendingExpenses += amount;
    }

    for (const row of activityRows) {
      const f = figuresFor(row.projectId);
      const count = row._count._all;
      f.activitiesTotal += count;
      if (row.status === "COMPLETED" || row.status === "VERIFIED") {
        f.activitiesCompleted += count;
      } else if (row.status === "IN_PROGRESS" || row.status === "PENDING_REVIEW") {
        f.activitiesInProgress += count;
      } else if (row.status === "PLANNED") {
        f.activitiesPending += count;
      }
    }

    for (const t of targetRows) {
      const f = figuresFor(t.projectId);
      const verifiedActual = t.updates.reduce(
        (sum, u) => sum + Number(u.actualValue),
        0
      );
      const targetValue = Number(t.targetValue);
      f.targetsTotal += 1;
      if (t.status === "ACHIEVED" || (targetValue > 0 && verifiedActual >= targetValue)) {
        f.targetsAchieved += 1;
      }
      f.verifiedUpdates += t.updates.length;
      f.targets.push({
        id: t.id,
        title: t.title,
        unit: t.unit,
        weight: t.weight,
        isMaster: t.isMaster,
        targetValue,
        verifiedActual,
      });
    }

    const reports: GeneratedReport[] = reportRows.map((r) => {
      const category = TYPE_CATEGORY[r.type] ?? "Activity Milestone";
      const f = r.projectId ? figures.get(r.projectId) ?? emptyFigures() : emptyFigures();
      const details = metricsFor(category, f);
      const hasFile = Boolean(r.fileUrl) && !r.fileUrl?.startsWith("pending-upload://");

      return {
        id: r.id,
        code: codeFor(r.type, r.generatedAt, r.id),
        title: r.title,
        category,
        projectName: r.project?.name ?? "All projects",
        projectCode: r.project?.code ?? "-",
        period: r.project
          ? `${fmtMonth(r.project.startDate)} – ${fmtMonth(r.project.endDate)}`
          : "Organization wide",
        generatedDate: fmtDate(r.generatedAt),
        generatedAtIso: r.generatedAt.toISOString(),
        generatedBy: r.createdBy.name ?? r.createdBy.email,
        format: formatFromFileUrl(r.fileUrl),
        fileSize: hasFile ? "Stored file" : "Not uploaded",
        summary:
          r.description ??
          `${category} report built from the verified records of this project.`,
        ...details,
      };
    });

    return {
      ok: true,
      data: {
        reports,
        projects: projectRows.map((p) => ({ id: p.id, name: p.name, code: p.code })),
      },
    };
  } catch (e) {
    console.error("getManagerReports", e);
    return { ok: false, error: "Could not load reports. Please try again." };
  }
}

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */

export async function createManagerReport(
  input: NewReportInput
): Promise<ReportsResult<{ code: string; title: string }>> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;

    const title = String(input.title ?? "").trim();
    if (!title) return { ok: false, error: "Report title is required." };
    if (title.length > 200) return { ok: false, error: "Report title is too long." };

    const category = CATEGORIES.includes(input.category)
      ? input.category
      : "Activity Milestone";
    const type = CATEGORY_TYPE[category];
    const format: ReportFormat = FORMATS.includes(input.format) ? input.format : "PDF";
    const summary = String(input.summary ?? "").trim();
    if (summary.length > 2000) {
      return { ok: false, error: "The description must be 2000 characters or less." };
    }

    const projectId = String(input.projectId ?? "").trim();
    if (!projectId) return { ok: false, error: "Choose a project." };

    const project = await prisma.project.findFirst({
      where: { id: projectId, ...scopeOf(me) },
      select: { id: true, name: true },
    });
    if (!project) return { ok: false, error: "Project not found." };

    const ext = format === "XLSX" ? "xlsx" : format === "CSV" ? "csv" : "pdf";
    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.report.create({
        data: {
          projectId: project.id,
          createdById: me.id,
          title,
          type,
          // The file is built in the browser. The placeholder keeps the chosen format
          // until a real file is uploaded (same idea as organization registration docs).
          fileUrl: `pending-upload://${encodeURIComponent(title.slice(0, 60))}.${ext}`,
          description: summary || null,
          generatedAt: new Date(),
        },
        select: { id: true, generatedAt: true, type: true },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "CREATE_REPORT",
          module: "REPORT",
          recordId: row.id,
          details: JSON.stringify({
            title,
            category,
            project: project.name,
            format,
          }),
        },
      });

      return row;
    });

    revalidatePath("/manager/reports");
    revalidatePath("/donor/reports");

    return {
      ok: true,
      data: {
        code: codeFor(created.type, created.generatedAt, created.id),
        title,
      },
    };
  } catch (e) {
    console.error("createManagerReport", e);
    return { ok: false, error: "Could not create the report. Please try again." };
  }
}
