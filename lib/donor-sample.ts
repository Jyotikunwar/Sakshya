
// Sample data for the Donor pages. Real values will come from the database later.
// Money (budget, confirmed funding, approved spending) is read from the Finance
// sample file, so Donor and Finance pages always show the same numbers.

import {
  projects as financeProjects,
  seedExpenses,
  npr,
  pct1,
  fmtDate,
  type ProjectInfo,
} from "@/lib/finance-sample";

export { npr, pct1, fmtDate };

export const TODAY = "2026-12-03";

export const DONOR = {
  organization: "ABC Foundation",
  contactName: "Maya Shrestha",
  role: "Programme Officer",
  email: "maya@abcfoundation.org",
  phone: "+977 1-5551234",
};

export type ProjectStatus = "Planned" | "Ongoing" | "Completed";
export type TargetLevel = "Output" | "Outcome";
export type FundingStatus = "Confirmed" | "Pending" | "Disputed";

export type EvidenceItem = {
  title: string;
  date: string;
  location: string;
};

export type DonorTarget = {
  id: string;
  projectId: string;
  code: string;
  title: string;
  level: TargetLevel;
  weight: number;
  target: number;
  actual: number;
  unit: string;
  usedForCost?: boolean;
  evidence: EvidenceItem[];
};

export type DonorFundingEntry = {
  id: string;
  reference: string;
  projectId: string;
  amount: number;
  date: string;
  status: FundingStatus;
};

export type CostPerResult = {
  amount: number;
  unit: string;
  basedOn: string;
};

export type DonorProject = ProjectInfo & {
  sector: string;
  location: string;
  status: ProjectStatus;
  summary: string;
  myConfirmed: number;
  myPending: number;
  approvedSpending: number;
  progress: number;
  timePassed: number | null;
  cost: CostPerResult | null;
  targets: DonorTarget[];
};

type ProjectMetadata = {
  sector: string;
  location: string;
  status: ProjectStatus;
  summary: string;
};

const projectMeta: Record<string, ProjectMetadata> = {
  p1: {
    sector: "Education",
    location: "Bidur, Nuwakot",
    status: "Ongoing",
    summary:
      "Computer and internet skills training for students in rural schools.",
  },
  p2: {
    sector: "Health",
    location: "Pokhara, Kaski",
    status: "Planned",
    summary:
      "Health check-up camps for women in under-served wards. Starts after funding is confirmed.",
  },
  p4: {
    sector: "WASH",
    location: "Chandannath, Jumla",
    status: "Completed",
    summary:
      "Safe drinking water points for remote communities.",
  },
};

// Only Confirmed funding counts as contributed.
export const donorFunding: DonorFundingEntry[] = [
  {
    id: "f1",
    reference: "FND-001",
    projectId: "p4",
    amount: 800000,
    date: "2025-06-20",
    status: "Confirmed",
  },
  {
    id: "f2",
    reference: "FND-002",
    projectId: "p1",
    amount: 600000,
    date: "2026-01-10",
    status: "Confirmed",
  },
  {
    id: "f3",
    reference: "FND-003",
    projectId: "p2",
    amount: 200000,
    date: "2026-11-28",
    status: "Pending",
  },
];

export const donorTargets: DonorTarget[] = [
  // Rural Student Digital Literacy
  {
    id: "t1",
    projectId: "p1",
    code: "TGT-01",
    title: "Students Trained",
    level: "Output",
    weight: 40,
    target: 500,
    actual: 442,
    unit: "students",
    usedForCost: true,
    evidence: [
      {
        title: "Computer lab practice session",
        date: "2026-02-24",
        location: "Bidur, Nuwakot",
      },
      {
        title: "Signed student attendance sheet",
        date: "2026-02-24",
        location: "Nuwakot Secondary School",
      },
    ],
  },
  {
    id: "t2",
    projectId: "p1",
    code: "TGT-02",
    title: "Schools Equipped",
    level: "Output",
    weight: 20,
    target: 12,
    actual: 10,
    unit: "schools",
    evidence: [
      {
        title: "School lab server setup",
        date: "2026-02-18",
        location: "Trishuli, Nuwakot",
      },
    ],
  },
  {
    id: "t3",
    projectId: "p1",
    code: "TGT-03",
    title: "Training Sessions",
    level: "Output",
    weight: 20,
    target: 20,
    actual: 17,
    unit: "sessions",
    evidence: [],
  },
  {
    id: "t4",
    projectId: "p1",
    code: "TGT-04",
    title: "Teachers Certified",
    level: "Output",
    weight: 20,
    target: 36,
    actual: 36,
    unit: "teachers",
    evidence: [
      {
        title: "Teacher certification list",
        date: "2026-03-15",
        location: "Bidur, Nuwakot",
      },
    ],
  },

  // Women Health Camp
  {
    id: "t5",
    projectId: "p2",
    code: "TGT-05",
    title: "Women Screened",
    level: "Output",
    weight: 60,
    target: 1200,
    actual: 0,
    unit: "women",
    usedForCost: true,
    evidence: [],
  },
  {
    id: "t6",
    projectId: "p2",
    code: "TGT-06",
    title: "Community Health Volunteers Trained",
    level: "Output",
    weight: 40,
    target: 40,
    actual: 0,
    unit: "volunteers",
    evidence: [],
  },

  // Karnali Safe Drinking Water Initiative
  {
    id: "t7",
    projectId: "p4",
    code: "TGT-07",
    title: "Water Tap-Stands Constructed",
    level: "Output",
    weight: 30,
    target: 24,
    actual: 16,
    unit: "tap-stands",
    evidence: [
      {
        title: "Completed gravity tap-stand",
        date: "2026-04-18",
        location: "Surkhet, Karnali",
      },
    ],
  },
  {
    id: "t8",
    projectId: "p4",
    code: "TGT-08",
    title: "Clean Water Household Connections",
    level: "Output",
    weight: 50,
    target: 350,
    actual: 310,
    unit: "households",
    usedForCost: true,
    evidence: [
      {
        title: "Household pipe connection log",
        date: "2026-05-02",
        location: "Chandannath, Jumla",
      },
    ],
  },
  {
    id: "t9",
    projectId: "p4",
    code: "TGT-09",
    title: "Water User Committees Active",
    level: "Outcome",
    weight: 20,
    target: 8,
    actual: 6,
    unit: "committees",
    evidence: [],
  },
];

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------

const round1 = (n: number) => Math.round(n * 10) / 10;

const singular = (unit: string) =>
  unit.endsWith("s") ? unit.slice(0, -1) : unit;

// Approved expenses only count as actual spending.
export const approvedSpending = (projectId: string): number =>
  seedExpenses
    .filter(
      (expense) =>
        expense.projectId === projectId &&
        expense.status === "Approved"
    )
    .reduce((total, expense) => total + expense.amount, 0);

// Confirmed funding only counts as donor contribution.
export const myConfirmed = (projectId: string): number =>
  donorFunding
    .filter(
      (funding) =>
        funding.projectId === projectId &&
        funding.status === "Confirmed"
    )
    .reduce((total, funding) => total + funding.amount, 0);

export const myPending = (projectId: string): number =>
  donorFunding
    .filter(
      (funding) =>
        funding.projectId === projectId &&
        funding.status === "Pending"
    )
    .reduce((total, funding) => total + funding.amount, 0);

export const targetsFor = (projectId: string): DonorTarget[] =>
  donorTargets.filter((target) => target.projectId === projectId);

// Raw percentage can be above 100%.
export const targetPct = (target: DonorTarget): number =>
  target.target > 0
    ? round1((target.actual / target.target) * 100)
    : 0;

// Overall progress: weighted average, with each target capped at 100%.
export function overallProgress(list: DonorTarget[]): number {
  const totalWeight = list.reduce(
    (total, target) => total + target.weight,
    0
  );

  if (totalWeight === 0) return 0;

  const weightedTotal = list.reduce((total, target) => {
    const achievement =
      target.target > 0
        ? Math.min(target.actual / target.target, 1)
        : 0;

    return total + target.weight * achievement;
  }, 0);

  return round1((weightedTotal / totalWeight) * 100);
}

export function timePassed(
  project: ProjectInfo,
  status: ProjectStatus
): number | null {
  if (status === "Planned") return null;

  const start = Date.parse(project.startDate);
  const end = Date.parse(project.endDate);
  const today = Date.parse(TODAY);

  if (
    Number.isNaN(start) ||
    Number.isNaN(end) ||
    Number.isNaN(today)
  ) {
    return 0;
  }

  if (end <= start) return 0;

  const percentage = ((today - start) / (end - start)) * 100;

  return Math.round(Math.max(0, Math.min(100, percentage)));
}

export function costPerResult(
  projectId: string
): CostPerResult | null {
  const mainTarget = targetsFor(projectId).find(
    (target) => target.usedForCost
  );

  const spending = approvedSpending(projectId);

  if (!mainTarget || mainTarget.actual <= 0 || spending <= 0) {
    return null;
  }

  return {
    amount: Math.round(spending / mainTarget.actual),
    unit: singular(mainTarget.unit),
    basedOn: mainTarget.title,
  };
}

// Get only projects supported by this donor.
export function getDonorProjects(): DonorProject[] {
  const supportedProjectIds = new Set(
    donorFunding.map((funding) => funding.projectId)
  );

  return financeProjects
    .filter((project) => supportedProjectIds.has(project.id))
    .map((project): DonorProject => {
      // Prevent undefined metadata errors.
      const meta = projectMeta[project.id];

      if (!meta) {
        throw new Error(
          `Donor project metadata is missing for project ID: ${project.id}`
        );
      }

      const targets = targetsFor(project.id);

      return {
        ...project,
        sector: meta.sector,
        location: meta.location,
        status: meta.status,
        summary: meta.summary,
        myConfirmed: myConfirmed(project.id),
        myPending: myPending(project.id),
        approvedSpending: approvedSpending(project.id),
        progress: overallProgress(targets),
        timePassed: timePassed(project, meta.status),
        cost: costPerResult(project.id),
        targets,
      };
    });
}
