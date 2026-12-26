"use server";

// Donor: My Projects (backend).
//
// Two lists:
//  - supported: projects this donor has funding in (any entry that is not withdrawn).
//               Full details: approved spending, verified targets, cost per result, my funding.
//  - explore:   other projects from approved organizations.
//               Basic information only: name, organization, sector, location, status,
//               description, and start/end dates. No budget, spending, targets,
//               progress, or cost per result.
//
// Rules:
// - Read only. A donor cannot change anything here.
// - Spending counts only APPROVED expenses (and APPROVED shared costs).
// - Progress counts only VERIFIED target updates (summed per target).

import { prisma } from "@/lib/prisma";
import { getCurrentDonor } from "@/lib/donor-auth";
import {
  computeProjectProgress,
  selectProjectProgressTargets,
} from "@/lib/target-metrics";
import {
  ExpenseStatus,
  FundingStatus,
  OrganizationStatus,
  ProjectSector,
  ProjectStatus,
  TargetStatus,
  VerificationStatus,
  type Prisma,
} from "@/app/generated/prisma/client";

/* ------------------------------------------------------------------ */
/* Types shared with page.tsx                                          */
/* ------------------------------------------------------------------ */

export type DonorProjectStatus =
  | "Planned"
  | "Ongoing"
  | "Completed"
  | "On Hold"
  | "Cancelled";

export type DonorProject = {
  id: string;
  name: string;
  organizationName: string;
  sector: string;
  location: string;
  status: DonorProjectStatus;
  summary: string;
  budget: number | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  progress: number | null; // 0 to 100 for supported projects, null for explore
  timePassed: number | null; // 0 to 100, null when the project has not started
  isSupported: boolean;
  myConfirmedFunding: number;
  myWaitingFunding: number;
  approvedSpending: number | null;
  cost: { amount: number; unit: string; basedOn: string } | null;
  targets: {
    id: string;
    title: string;
    actual: number;
    target: number;
    unit: string;
  }[];
};

export type DonorProjectsData = {
  donor?: { name: string; organizationName: string };
  supported: DonorProject[];
  explore: DonorProject[];
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const EXPLORE_LIMIT = 60;
const INCLUDE_SHARED_COSTS = true;

const STATUS_LABEL: Record<ProjectStatus, DonorProjectStatus> = {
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

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

const exploreProjectSelect = {
  id: true,
  name: true,
  sector: true,
  status: true,
  description: true,
  location: true,
  municipality: true,
  district: true,
  province: true,
  startDate: true,
  endDate: true,
  organization: { select: { name: true } },
} as const;

const projectSelect = {
  ...exploreProjectSelect,
  budget: true,
  mainTargetId: true,
  targets: {
    where: { status: { not: TargetStatus.CANCELLED } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      title: true,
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
} as const;

type ExploreProjectRow = Prisma.ProjectGetPayload<{ select: typeof exploreProjectSelect }>;
type ProjectRow = Prisma.ProjectGetPayload<{ select: typeof projectSelect }>;

function locationOf(p: Pick<ExploreProjectRow, "location" | "municipality" | "district" | "province">) {
  const own = p.location?.trim();
  if (own) return own;
  const parts = [p.municipality, p.district, p.province].filter(
    (x): x is string => !!x && x.trim() !== ""
  );
  return parts.length > 0 ? parts.join(", ") : "Location not set";
}

function targetViews(p: ProjectRow) {
  return p.targets.map((t) => ({
    id: t.id,
    title: t.title,
    weight: t.weight,
    isMaster: t.isMaster,
    actual: t.updates.reduce((sum, u) => sum + Number(u.actualValue), 0),
    target: Number(t.targetValue),
    unit: t.unit,
  }));
}

function progressOf(targets: ReturnType<typeof targetViews>) {
  return Math.round(
    computeProjectProgress(
      selectProjectProgressTargets(targets).map((t) => ({
        weight: t.weight,
        targetValue: t.target,
        verifiedActual: t.actual,
      }))
    )
  );
}

function timePassedOf(start: Date, end: Date, now: number): number | null {
  if (now < start.getTime()) return null;
  const span = end.getTime() - start.getTime();
  if (span <= 0) return 100;
  return Math.min(100, Math.round(((now - start.getTime()) / span) * 100));
}

type Money = { confirmed: number; waiting: number; spent: number };

function toView(
  p: ProjectRow,
  money: Money,
  now: number
): DonorProject {
  const targets = targetViews(p);
  const progress = progressOf(targets);

  let cost: DonorProject["cost"] = null;
  if (p.mainTargetId) {
    const main = targets.find((t) => t.id === p.mainTargetId);
    if (main && main.actual > 0 && money.spent > 0) {
      cost = {
        amount: Math.round(money.spent / main.actual),
        unit: main.unit,
        basedOn: main.title,
      };
    }
  }

  return {
    id: p.id,
    name: p.name,
    organizationName: p.organization.name,
    sector: SECTOR_LABEL[p.sector],
    location: locationOf(p),
    status: STATUS_LABEL[p.status],
    summary: p.description?.trim() ?? "",
    budget: Number(p.budget),
    startDate: isoDate(p.startDate),
    endDate: isoDate(p.endDate),
    progress,
    timePassed: timePassedOf(p.startDate, p.endDate, now),
    isSupported: true,
    myConfirmedFunding: money.confirmed,
    myWaitingFunding: money.waiting,
    approvedSpending: money.spent,
    cost,
    targets: targets.map(({ id, title, actual, target, unit }) => ({
      id,
      title,
      actual,
      target,
      unit,
    })),
  };
}

function toExploreView(p: ExploreProjectRow, now: number): DonorProject {
  return {
    id: p.id,
    name: p.name,
    organizationName: p.organization.name,
    sector: SECTOR_LABEL[p.sector],
    location: locationOf(p),
    status: STATUS_LABEL[p.status],
    summary: p.description?.trim() ?? "",
    budget: null,
    startDate: isoDate(p.startDate),
    endDate: isoDate(p.endDate),
    progress: null,
    timePassed: timePassedOf(p.startDate, p.endDate, now),
    isSupported: false,
    myConfirmedFunding: 0,
    myWaitingFunding: 0,
    approvedSpending: null,
    cost: null,
    targets: [],
  };
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getDonorProjects(): Promise<DonorProjectsData> {
  const donor = await getCurrentDonor();
  if (!donor) throw new Error("Not allowed");

  const funding = donor.donorId
    ? await prisma.fundingRecord.findMany({
        where: {
          donorId: donor.donorId,
          status: {
            in: [
              FundingStatus.WAITING,
              FundingStatus.CONFIRMED,
              FundingStatus.DISPUTED,
            ],
          },
        },
        select: { projectId: true, status: true, amount: true },
      })
    : [];

  const myMoney = new Map<string, { confirmed: number; waiting: number }>();
  for (const f of funding) {
    const m = myMoney.get(f.projectId) ?? { confirmed: 0, waiting: 0 };
    if (f.status === FundingStatus.CONFIRMED) m.confirmed += Number(f.amount);
    if (f.status === FundingStatus.WAITING) m.waiting += Number(f.amount);
    myMoney.set(f.projectId, m);
  }
  const supportedIds = [...myMoney.keys()];

  const [supportedRows, exploreRows, expenseSums, sharedSums] =
    await Promise.all([
      supportedIds.length === 0
        ? Promise.resolve([] as ProjectRow[])
        : prisma.project.findMany({
            where: {
              id: { in: supportedIds },
              status: { not: ProjectStatus.CANCELLED },
            },
            select: projectSelect,
          }),
      prisma.project.findMany({
        where: {
          ...(supportedIds.length > 0 ? { id: { notIn: supportedIds } } : {}),
          status: { not: ProjectStatus.CANCELLED },
          organization: { status: OrganizationStatus.APPROVED },
        },
        orderBy: { createdAt: "desc" },
        take: EXPLORE_LIMIT,
        select: exploreProjectSelect,
      }),
      supportedIds.length === 0
        ? Promise.resolve([])
        : prisma.expense.groupBy({
            by: ["projectId"],
            where: {
              projectId: { in: supportedIds },
              status: ExpenseStatus.APPROVED,
            },
            _sum: { amount: true },
          }),
      supportedIds.length === 0 || !INCLUDE_SHARED_COSTS
        ? Promise.resolve([])
        : prisma.sharedCost.groupBy({
            by: ["projectId"],
            where: {
              projectId: { in: supportedIds },
              status: ExpenseStatus.APPROVED,
            },
            _sum: { amount: true },
          }),
    ]);

  const spent = new Map<string, number>();
  for (const row of expenseSums) {
    spent.set(
      row.projectId,
      (spent.get(row.projectId) ?? 0) + Number(row._sum.amount ?? 0)
    );
  }
  for (const row of sharedSums) {
    spent.set(
      row.projectId,
      (spent.get(row.projectId) ?? 0) + Number(row._sum.amount ?? 0)
    );
  }

  const now = Date.now();

  return {
    donor: { name: donor.name, organizationName: donor.organizationName },
    supported: supportedRows.map((p) => {
      const mine = myMoney.get(p.id) ?? { confirmed: 0, waiting: 0 };
      return toView(p, { ...mine, spent: spent.get(p.id) ?? 0 }, now);
    }),
    explore: exploreRows.map((p) => toExploreView(p, now)),
  };
}
