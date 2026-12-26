"use server";

// Donor: Project Reports (backend).
//
// Builds the data for the donor's reports:
//  - summary: one row per supported project (budget, my confirmed funding,
//             approved spending, progress, cost per result)
//  - funding: the donor's own funding entries (not withdrawn)
//  - results: targets with PM-verified actual achievements only
//
// Rules:
// - Read only. A donor cannot change anything here.
// - Scoped to projects with this donor's funding in them.
// - Spending counts only APPROVED expenses and APPROVED shared costs.
// - Progress and actual results count only VERIFIED target updates.

import { prisma } from "@/lib/prisma";
import { getCurrentDonor } from "@/lib/donor-auth";
import {
  computeProjectProgress,
  selectProjectProgressTargets,
} from "@/lib/target-metrics";
import {
  ExpenseStatus,
  FundingStatus,
  ProjectSector,
  ProjectStatus,
  TargetStatus,
  VerificationStatus,
} from "@/app/generated/prisma/client";

/* ------------------------------------------------------------------ */
/* Types shared with page.tsx                                          */
/* ------------------------------------------------------------------ */

export type DonorReportProjectStatus =
  | "Planned"
  | "Ongoing"
  | "Completed"
  | "On Hold"
  | "Cancelled";

export type DonorReportTarget = {
  id: string;
  code: string;
  title: string;
  level: "Output" | "Outcome";
  target: number;
  actual: number;
  unit: string;
  achievementPct: number;
};

export type DonorReportCost = {
  amount: number;
  unit: string;
  basedOn: string;
};

export type DonorReportProject = {
  id: string;
  name: string;
  sector: string;
  status: DonorReportProjectStatus;
  budget: number;
  myConfirmedFunding: number;
  approvedSpending: number;
  progress: number;
  cost: DonorReportCost | null;
  targets: DonorReportTarget[];
};

export type DonorReportFundingStatus = "Confirmed" | "Pending" | "Disputed";

export type DonorReportFundingEntry = {
  id: string;
  reference: string;
  projectId: string;
  date: string; // YYYY-MM-DD
  amount: number;
  status: DonorReportFundingStatus;
};

export type DonorReportsData = {
  donor: { name: string; organizationName: string };
  today: string; // YYYY-MM-DD (Nepal time)
  projects: DonorReportProject[];
  funding: DonorReportFundingEntry[];
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const STATUS_LABEL: Record<ProjectStatus, DonorReportProjectStatus> = {
  PLANNED: "Planned",
  ONGOING: "Ongoing",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
  CANCELLED: "Cancelled",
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

const round1 = (n: number) => Math.round(n * 10) / 10;

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

// "en-CA" gives YYYY-MM-DD. Nepal time so a late-night entry shows the right day.
const isoDay = (d: Date, timeZone = "Asia/Kathmandu") =>
  d.toLocaleDateString("en-CA", { timeZone });

const SUPPORTED_FUNDING = [
  FundingStatus.WAITING,
  FundingStatus.CONFIRMED,
  FundingStatus.DISPUTED,
];

function fundingStatus(s: FundingStatus): DonorReportFundingStatus {
  if (s === FundingStatus.CONFIRMED) return "Confirmed";
  if (s === FundingStatus.DISPUTED) return "Disputed";
  return "Pending";
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getDonorReportsData(): Promise<DonorReportsData> {
  const donor = await getCurrentDonor();
  if (!donor) throw new Error("Not allowed");

  const donorMeta = {
    name: donor.name,
    organizationName: donor.organizationName,
  };
  const today = isoDay(new Date());

  if (!donor.donorId) {
    return { donor: donorMeta, today, projects: [], funding: [] };
  }

  const fundingRows = await prisma.fundingRecord.findMany({
    where: {
      donorId: donor.donorId,
      status: { in: SUPPORTED_FUNDING },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      projectId: true,
      referenceNo: true,
      amount: true,
      receivedDate: true,
      createdAt: true,
      status: true,
    },
  });

  const funding: DonorReportFundingEntry[] = fundingRows.map((f) => ({
    id: f.id,
    reference: f.referenceNo,
    projectId: f.projectId,
    date: f.receivedDate ? isoDate(f.receivedDate) : isoDay(f.createdAt),
    amount: Number(f.amount),
    status: fundingStatus(f.status),
  }));

  const supportedIds = [...new Set(fundingRows.map((f) => f.projectId))];
  if (supportedIds.length === 0) {
    return { donor: donorMeta, today, projects: [], funding };
  }

  const confirmedByProject = new Map<string, number>();
  for (const f of fundingRows) {
    if (f.status !== FundingStatus.CONFIRMED) continue;
    confirmedByProject.set(
      f.projectId,
      (confirmedByProject.get(f.projectId) ?? 0) + Number(f.amount)
    );
  }

  const [projectRows, expenseSums, sharedSums] = await Promise.all([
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
        status: true,
        budget: true,
        mainTargetId: true,
        targets: {
          where: { status: { not: TargetStatus.CANCELLED } },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            code: true,
            title: true,
            level: true,
            weight: true,
            isMaster: true,
            targetValue: true,
            unit: true,
            updates: {
              where: { status: VerificationStatus.VERIFIED },
              select: { actualValue: true },
            },
          },
        },
      },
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

  const spentByProject = new Map<string, number>();
  for (const row of [...expenseSums, ...sharedSums]) {
    spentByProject.set(
      row.projectId,
      (spentByProject.get(row.projectId) ?? 0) + Number(row._sum.amount ?? 0)
    );
  }

  const projects: DonorReportProject[] = projectRows.map((p) => {
    const targets: DonorReportTarget[] = p.targets.map((t) => {
      const target = Number(t.targetValue);
      const actual = t.updates.reduce(
        (sum, u) => sum + Number(u.actualValue),
        0
      );
      return {
        id: t.id,
        code: t.code,
        title: t.title,
        level: t.level === "OUTCOME" ? "Outcome" : "Output",
        target,
        actual,
        unit: t.unit,
        achievementPct: target > 0 ? round1((actual / target) * 100) : 0,
      };
    });

    const progressTargets = selectProjectProgressTargets(p.targets);
    const progress = Math.round(
      computeProjectProgress(
        progressTargets.map((pt) => {
          const match = targets.find((x) => x.id === pt.id);
          return {
            weight: pt.weight,
            targetValue: match?.target ?? Number(pt.targetValue),
            verifiedActual: match?.actual ?? 0,
          };
        })
      )
    );

    const spent = spentByProject.get(p.id) ?? 0;
    const confirmed = confirmedByProject.get(p.id) ?? 0;

    const main =
      (p.mainTargetId
        ? targets.find((t) => t.id === p.mainTargetId)
        : undefined) ??
      targets[0] ??
      null;
    const cost: DonorReportCost | null =
      main && main.actual > 0 && spent > 0
        ? {
            amount: Math.round(spent / main.actual),
            unit: main.unit,
            basedOn: main.title,
          }
        : null;

    return {
      id: p.id,
      name: p.name,
      sector: SECTOR_LABEL[p.sector],
      status: STATUS_LABEL[p.status],
      budget: Number(p.budget),
      myConfirmedFunding: confirmed,
      approvedSpending: spent,
      progress,
      cost,
      targets,
    };
  });

  return { donor: donorMeta, today, projects, funding };
}
