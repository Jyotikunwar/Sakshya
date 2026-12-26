"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentDonor } from "@/lib/donor-auth";
import {
  computeProjectProgress,
  selectProjectProgressTargets,
} from "@/lib/target-metrics";
import { computeCostPerResult } from "@/lib/budget-metrics";
import {
  ExpenseStatus,
  FundingStatus,
  ProjectSector,
  ProjectStatus,
  TargetStatus,
  VerificationStatus,
} from "@/app/generated/prisma/client";

/* ------------------------------------------------------------------ */
/* Types shared with app/(donor)/donor/dashboard/page.tsx              */
/* ------------------------------------------------------------------ */

export type DonorDashboardFundingStatus = "Confirmed" | "Pending" | "Disputed";

export type DonorDashboardProject = {
  id: string;
  name: string;
  organizationName: string;
  sector: string;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  budget: number;
  confirmedAllDonors: number; // aggregate project total only
  approvedSpending: number;
  progress: number; // 0-100, VERIFIED results only
  cost?: { amount: number; unit: string } | null;
};

export type DonorDashboardFunding = {
  id: string;
  projectId: string;
  label: string;
  reference: string;
  amount: number;
  date: string; // YYYY-MM-DD
  recordedBy: string;
  status: DonorDashboardFundingStatus;
  respondedAt?: string;
  myComment?: string;
};

export type DonorDashboardData = {
  donor: {
    name: string;
    organization: string;
  };
  projects: DonorDashboardProject[];
  funding: DonorDashboardFunding[];
};

const SECTOR_LABEL: Record<ProjectSector, string> = {
  EDUCATION: "Education",
  HEALTH: "Health",
  WASH: "WASH",
  AGRICULTURE: "Agriculture",
  ENVIRONMENT: "Environment",
  LIVELIHOOD: "Livelihood",
  GENDER_EQUALITY: "Gender Equality",
  OTHER: "Other",
};

const isoDay = (d: Date, timeZone = "Asia/Kathmandu") =>
  d.toLocaleDateString("en-CA", { timeZone });

/**
 * Returns read-only Donor Dashboard metrics scoped strictly to the signed-in donor.
 * Only APPROVED expenses, CONFIRMED/WAITING/DISPUTED funding of this donor,
 * aggregate project-level confirmed totals, and VERIFIED target progress are exposed.
 */
export async function getDonorDashboardData(): Promise<DonorDashboardData> {
  const donor = await getCurrentDonor();
  if (!donor) throw new Error("Not allowed");

  const donorInfo = {
    name: donor.name,
    organization: donor.organizationName,
  };

  if (!donor.donorId) {
    return { donor: donorInfo, projects: [], funding: [] };
  }

  const fundingRows = await prisma.fundingRecord.findMany({
    where: {
      donorId: donor.donorId,
      status: { not: FundingStatus.WITHDRAWN },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      projectId: true,
      referenceNo: true,
      description: true,
      paymentReference: true,
      amount: true,
      receivedDate: true,
      createdAt: true,
      status: true,
      confirmedAt: true,
      disputedAt: true,
      donorResponse: true,
      createdBy: { select: { name: true } },
    },
  });

  const counters = new Map<string, number>();
  const funding: DonorDashboardFunding[] = fundingRows.map((r) => {
    const n = (counters.get(r.projectId) ?? 0) + 1;
    counters.set(r.projectId, n);

    const status: DonorDashboardFundingStatus =
      r.status === FundingStatus.CONFIRMED
        ? "Confirmed"
        : r.status === FundingStatus.DISPUTED
        ? "Disputed"
        : "Pending";
    const responded = r.confirmedAt ?? r.disputedAt;

    return {
      id: r.id,
      projectId: r.projectId,
      label: `Tranche ${n}`,
      reference: r.paymentReference?.trim() || r.description?.trim() || "",
      amount: Number(r.amount),
      date: r.receivedDate ? isoDay(r.receivedDate, "UTC") : isoDay(r.createdAt),
      recordedBy: r.createdBy.name ?? "Project team",
      status,
      respondedAt: responded ? isoDay(responded) : undefined,
      myComment:
        status === "Disputed" ? (r.donorResponse ?? undefined) : undefined,
    };
  });

  const supportedIds = [...new Set(funding.map((f) => f.projectId))];
  if (supportedIds.length === 0) {
    return { donor: donorInfo, projects: [], funding };
  }

  const [projectRows, allConfirmedSums, expenseSums, sharedSums] =
    await Promise.all([
      prisma.project.findMany({
        where: {
          id: { in: supportedIds },
          status: { not: ProjectStatus.CANCELLED },
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          sector: true,
          startDate: true,
          endDate: true,
          budget: true,
          mainTargetId: true,
          organization: { select: { name: true } },
          targets: {
            where: { status: { not: TargetStatus.CANCELLED } },
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              unit: true,
              weight: true,
              isMaster: true,
              targetValue: true,
              updates: {
                where: { status: VerificationStatus.VERIFIED },
                select: { actualValue: true },
              },
            },
          },
        },
      }),
      prisma.fundingRecord.groupBy({
        by: ["projectId"],
        where: {
          projectId: { in: supportedIds },
          status: FundingStatus.CONFIRMED,
        },
        _sum: { amount: true },
      }),
      prisma.expense.groupBy({
        by: ["projectId"],
        where: {
          projectId: { in: supportedIds },
          status: ExpenseStatus.APPROVED,
        },
        _sum: { amount: true },
      }),
      prisma.sharedCost.groupBy({
        by: ["projectId"],
        where: {
          projectId: { in: supportedIds },
          status: ExpenseStatus.APPROVED,
        },
        _sum: { amount: true },
      }),
    ]);

  const confirmedByProj = new Map(
    allConfirmedSums.map((r) => [r.projectId, Number(r._sum.amount ?? 0)])
  );
  const spentByProj = new Map<string, number>();
  for (const r of expenseSums) {
    spentByProj.set(
      r.projectId,
      (spentByProj.get(r.projectId) ?? 0) + Number(r._sum.amount ?? 0)
    );
  }
  for (const r of sharedSums) {
    spentByProj.set(
      r.projectId,
      (spentByProj.get(r.projectId) ?? 0) + Number(r._sum.amount ?? 0)
    );
  }

  const projects: DonorDashboardProject[] = projectRows.map((p) => {
    const targetViews = p.targets.map((t) => ({
      id: t.id,
      unit: t.unit,
      weight: t.weight,
      isMaster: t.isMaster,
      targetValue: Number(t.targetValue),
      verifiedActual: t.updates.reduce(
        (sum, u) => sum + Number(u.actualValue),
        0
      ),
    }));
    const progress = computeProjectProgress(selectProjectProgressTargets(targetViews));
    const approvedSpending = spentByProj.get(p.id) ?? 0;
    const mainTarget =
      (p.mainTargetId
        ? targetViews.find((t) => t.id === p.mainTargetId)
        : undefined) ??
      targetViews[0] ??
      null;
    const costAmount = mainTarget
      ? computeCostPerResult(approvedSpending, mainTarget.verifiedActual)
      : null;

    return {
      id: p.id,
      name: p.name,
      organizationName: p.organization.name,
      sector: SECTOR_LABEL[p.sector],
      start: p.startDate.toISOString().slice(0, 10),
      end: p.endDate.toISOString().slice(0, 10),
      budget: Number(p.budget),
      confirmedAllDonors: confirmedByProj.get(p.id) ?? 0,
      approvedSpending,
      progress,
      cost:
        costAmount !== null && mainTarget
          ? { amount: costAmount, unit: mainTarget.unit }
          : null,
    };
  });

  return {
    donor: donorInfo,
    projects,
    funding,
  };
}
