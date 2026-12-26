"use server";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signEvidenceUrlMap } from "@/lib/storage-evidence";
import {
  computeBudgetedCostPerUnit,
  computeCostPerBeneficiary,
  computeCostPerResult,
  computeTargetProgressInt,
} from "@/lib/metrics";

/* ------------------------------------------------------------------ */
/* Types (type-only exports are fine in a "use server" file)           */
/* ------------------------------------------------------------------ */

export type Sector =
  | "Education"
  | "Health"
  | "Water & Sanitation"
  | "Agriculture"
  | "Environment"
  | "Livelihood"
  | "Gender Equality"
  | "Other";

export type IndicatorStatus =
  | "Achieved"
  | "Verified"
  | "Pending Verification"
  | "Not Started";

export type EvidenceItem = {
  id: string;
  name: string;
  caption: string;
  url: string;
};

export type ImpactIndicatorRow = {
  id: string;
  code: string;
  title: string;
  description: string;
  projectId: string;
  projectName: string;
  sector: Sector;
  unit: string;
  target: number;
  verifiedActual: number; // only VERIFIED target updates count
  pendingSubmission: number; // PENDING activity updates linked to this target
  achievementPercent: number; // based on verifiedActual only
  status: IndicatorStatus;
  lastUpdated: string;
  verifiedBy: string | null;
  costPerResult: number | null; // NPR, only for the project's main target
  budgetedCostPerUnit?: number | null; // Planned project budget / target units
  evidence: EvidenceItem[];
};

export type ImpactData = {
  managerName: string;
  indicators: ImpactIndicatorRow[];
  projects: { id: string; name: string }[];
  summary: {
    trackedIndicators: number;
    targetsAchieved: number;
    verifiedAchievementPercent: number | null;
    costPerBeneficiary: number | null;
  };
  beneficiaries: {
    total: number;
    female: number;
    male: number;
    other: number;
    children: number;
    youth: number;
    adult: number;
  };
};

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const SECTOR_LABEL: Record<string, Sector> = {
  EDUCATION: "Education",
  HEALTH: "Health",
  WASH: "Water & Sanitation",
  AGRICULTURE: "Agriculture",
  ENVIRONMENT: "Environment",
  LIVELIHOOD: "Livelihood",
  GENDER_EQUALITY: "Gender Equality",
  OTHER: "Other",
};

function formatDate(d: Date) {
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Only a logged-in, active PROJECT_MANAGER that belongs to an organization may
 * read this data, and every query is scoped to that organization.
 */
async function requireManager() {
  const user = await getCurrentUser();
  if (
    !user ||
    !user.isActive ||
    user.role !== "PROJECT_MANAGER" ||
    !user.organizationId
  ) {
    return null;
  }
  return {
    organizationId: user.organizationId,
    name: user.name ?? user.email,
  };
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getImpactData(): Promise<ActionResult<ImpactData>> {
  const me = await requireManager();
  if (!me) {
    return { ok: false, error: "You are not allowed to view impact data." };
  }

  const organizationId = me.organizationId;

  try {
    const [
      targets,
      projects,
      expenseTotals,
      sharedCostTotals,
      pendingUpdates,
      beneficiarySums,
    ] = await Promise.all([
        // Each Target is one "indicator" row on the page.
        prisma.target.findMany({
          where: {
            project: { organizationId },
            status: { not: "CANCELLED" },
          },
          orderBy: [{ project: { name: "asc" } }, { code: "asc" }],
          select: {
            id: true,
            code: true,
            title: true,
            description: true,
            unit: true,
            targetValue: true,
            updatedAt: true,
            project: {
              select: { id: true, name: true, sector: true, budget: true, mainTargetId: true },
            },
            // Verified actuals (+ their photos/documents)
            updates: {
              where: { status: "VERIFIED" },
              orderBy: { updateDate: "desc" },
              select: {
                actualValue: true,
                updateDate: true,
                verifiedAt: true,
                verifiedBy: { select: { name: true } },
                evidence: {
                  select: {
                    id: true,
                    title: true,
                    caption: true,
                    location: true,
                    fileUrl: true,
                  },
                },
              },
            },
          },
        }),

        prisma.project.findMany({
          where: { organizationId },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        }),

        // Approved expenses per project (for cost per result / beneficiary)
        prisma.expense.groupBy({
          by: ["projectId"],
          where: { status: "APPROVED", project: { organizationId } },
          _sum: { amount: true },
        }),

        // Approved shared costs per project
        prisma.sharedCost.groupBy({
          by: ["projectId"],
          where: { status: "APPROVED", project: { organizationId } },
          _sum: { amount: true },
        }),

        // Field-staff submissions still waiting for PM review
        prisma.activityUpdate.findMany({
          where: {
            status: "PENDING",
            targetIncrement: { not: null },
            activity: { linkedTargetId: { not: null }, project: { organizationId } },
          },
          select: {
            targetIncrement: true,
            activity: { select: { linkedTargetId: true } },
          },
        }),

        // Verified beneficiaries
        prisma.activityUpdate.aggregate({
          where: {
            status: "VERIFIED",
            activity: { project: { organizationId } },
          },
          _sum: {
            participants: true,
            femaleCount: true,
            maleCount: true,
            otherGenderCount: true,
            childrenCount: true,
            youthCount: true,
            adultCount: true,
          },
        }),
      ]);

    const rawEvidenceUrls = targets.flatMap((t) =>
      t.updates.flatMap((u) => u.evidence.map((e) => e.fileUrl))
    );
    const signedMap = await signEvidenceUrlMap(rawEvidenceUrls);

    const expensesByProject = new Map<string, number>();
    let totalExpenses = 0;
    for (const row of [...expenseTotals, ...sharedCostTotals]) {
      const amount = Number(row._sum.amount ?? 0);
      expensesByProject.set(
        row.projectId,
        (expensesByProject.get(row.projectId) ?? 0) + amount
      );
      totalExpenses += amount;
    }

    const pendingByTarget = new Map<string, number>();
    for (const u of pendingUpdates) {
      const targetId = u.activity.linkedTargetId;
      if (!targetId) continue;
      pendingByTarget.set(
        targetId,
        (pendingByTarget.get(targetId) ?? 0) + Number(u.targetIncrement ?? 0)
      );
    }

    const indicators: ImpactIndicatorRow[] = targets.map((t) => {
      const target = Number(t.targetValue);
      const verifiedActual = t.updates.reduce(
        (sum, u) => sum + Number(u.actualValue),
        0
      );
      const pendingSubmission = pendingByTarget.get(t.id) ?? 0;
      const achievementPercent = computeTargetProgressInt(verifiedActual, target);

      const status: IndicatorStatus =
        achievementPercent >= 100
          ? "Achieved"
          : verifiedActual > 0
          ? "Verified"
          : pendingSubmission > 0
          ? "Pending Verification"
          : "Not Started";

      const latest = t.updates[0];
      const projectExpenses = expensesByProject.get(t.project.id) ?? 0;
      const projectBudget = Number(t.project.budget ?? 0);
      // Cost per result only makes sense for the project's main target.
      const costPerResult =
        t.project.mainTargetId === t.id
          ? computeCostPerResult(projectExpenses, verifiedActual)
          : null;
      const budgetedCostPerUnit =
        t.project.mainTargetId === t.id
          ? computeBudgetedCostPerUnit(projectBudget, target)
          : null;

      return {
        id: t.id,
        code: t.code,
        title: t.title,
        description: t.description ?? "",
        projectId: t.project.id,
        projectName: t.project.name,
        sector: SECTOR_LABEL[t.project.sector] ?? "Other",
        unit: t.unit,
        target,
        verifiedActual,
        pendingSubmission,
        achievementPercent,
        status,
        lastUpdated: formatDate(latest?.verifiedAt ?? latest?.updateDate ?? t.updatedAt),
        verifiedBy: latest?.verifiedBy?.name ?? null,
        costPerResult,
        budgetedCostPerUnit,
        evidence: t.updates.flatMap((u) =>
          u.evidence.map((e) => ({
            id: e.id,
            name: e.title,
            caption: e.caption ?? e.location ?? "Field evidence",
            url: signedMap.get(e.fileUrl) ?? e.fileUrl,
          }))
        ),
      };
    });

    const withVerified = indicators.filter((i) => i.verifiedActual > 0);
    const verifiedAchievementPercent =
      withVerified.length > 0
        ? Math.round(
            withVerified.reduce((s, i) => s + Math.min(i.achievementPercent, 100), 0) /
              withVerified.length
          )
        : null;

    const sums = beneficiarySums._sum;
    const beneficiaries = {
      total: sums.participants ?? 0,
      female: sums.femaleCount ?? 0,
      male: sums.maleCount ?? 0,
      other: sums.otherGenderCount ?? 0,
      children: sums.childrenCount ?? 0,
      youth: sums.youthCount ?? 0,
      adult: sums.adultCount ?? 0,
    };

    return {
      ok: true,
      data: {
        managerName: me.name,
        indicators,
        projects,
        summary: {
          trackedIndicators: indicators.length,
          targetsAchieved: indicators.filter((i) => i.status === "Achieved").length,
          verifiedAchievementPercent,
          costPerBeneficiary: computeCostPerBeneficiary(
            totalExpenses,
            beneficiaries.total
          ),
        },
        beneficiaries,
      },
    };
  } catch (e) {
    console.error("getImpactData failed", e);
    return { ok: false, error: "Could not load impact data. Please try again." };
  }
}