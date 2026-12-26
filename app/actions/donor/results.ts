"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentDonor } from "@/lib/donor-auth";
import { signEvidenceUrlMap } from "@/lib/storage-evidence";
import {
  computeProjectProgress,
  computeTargetMetrics,
  selectProjectProgressTargets,
  type TargetDynamicStatus,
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
/* Types shared with app/(donor)/donor/results/page.tsx                */
/* ------------------------------------------------------------------ */

export type DonorResultProjectStatus =
  | "Planned"
  | "Ongoing"
  | "Completed"
  | "On Hold"
  | "Cancelled";

export type DonorTargetLevel = "Output" | "Outcome";

export type DonorVisibleEvidence = {
  id: string;
  title: string;
  caption: string;
  url: string;
  fileType: "PHOTO" | "VIDEO" | "DOCUMENT" | "RECEIPT" | "OTHER";
  date: string; // YYYY-MM-DD
  location: string;
  containsFaces?: boolean;
  faceConsentGranted?: boolean;
};

export type DonorVerifiedTarget = {
  id: string;
  projectId: string;
  code: string;
  title: string;
  level: DonorTargetLevel;
  weight: number;
  isMaster?: boolean;
  target: number;
  actual: number;
  remaining: number;
  achievementPct: number;
  unit: string;
  status: TargetDynamicStatus;
  deadline: string | null; // YYYY-MM-DD
  evidence: DonorVisibleEvidence[];
};

export type DonorVerifiedActivity = {
  id: string;
  code: string;
  title: string;
  location: string;
  photos: DonorVisibleEvidence[];
  documents: DonorVisibleEvidence[];
};

export type DonorResultsProject = {
  id: string;
  name: string;
  organizationName: string;
  sector: string;
  location: string;
  status: DonorResultProjectStatus;
  progress: number;
  timePassed: number | null;
  verifiedCostPerResult?: { amount: number; unit: string } | null;
  targets: DonorVerifiedTarget[];
  activities: DonorVerifiedActivity[];
};

export type DonorResultsData = {
  donor: {
    name: string;
    organizationName: string;
  };
  projects: DonorResultsProject[];
};

const STATUS_LABEL: Record<ProjectStatus, DonorResultProjectStatus> = {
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

function timePassedOf(start: Date, end: Date, now: number): number | null {
  if (now < start.getTime()) return null;
  const span = end.getTime() - start.getTime();
  if (span <= 0) return 100;
  return Math.min(100, Math.round(((now - start.getTime()) / span) * 100));
}

/**
 * Returns Manager-verified targets, verified actual achievements, and verified
 * donor-visible evidence ONLY for projects the signed-in donor supports.
 * Pending/rejected submissions, beneficiary PII, and other donors' data are never included.
 */
export async function getDonorResultsData(): Promise<DonorResultsData> {
  const donor = await getCurrentDonor();
  if (!donor) throw new Error("Not allowed");

  const donorMeta = {
    name: donor.name,
    organizationName: donor.organizationName,
  };

  if (!donor.donorId) {
    return { donor: donorMeta, projects: [] };
  }

  const fundingLinks = await prisma.fundingRecord.findMany({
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
    select: { projectId: true },
    distinct: ["projectId"],
  });

  const supportedIds = fundingLinks.map((f) => f.projectId);
  if (supportedIds.length === 0) {
    return { donor: donorMeta, projects: [] };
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
        location: true,
        municipality: true,
        district: true,
        province: true,
        startDate: true,
        endDate: true,
        mainTargetId: true,
        organization: { select: { name: true } },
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
          deadline: true,
          status: true,
          // Strictly VERIFIED updates only (never PENDING or REJECTED)
          updates: {
            where: { status: VerificationStatus.VERIFIED },
            orderBy: { updateDate: "desc" },
            select: {
              actualValue: true,
              updateDate: true,
              evidence: {
                select: {
                  id: true,
                  title: true,
                  caption: true,
                  fileUrl: true,
                  fileType: true,
                  location: true,
                  takenAt: true,
                  containsFaces: true,
                  faceConsentGranted: true,
                  createdAt: true,
                },
              },
              evidenceFiles: {
                where: { status: VerificationStatus.VERIFIED },
                select: {
                  id: true,
                  title: true,
                  description: true,
                  fileUrl: true,
                  type: true,
                  location: true,
                  containsFaces: true,
                  faceConsentGranted: true,
                  createdAt: true,
                },
              },
            },
          },
          // Also include directly verified Evidence linked to the Target
          evidence: {
            where: { status: VerificationStatus.VERIFIED },
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              title: true,
              description: true,
              fileUrl: true,
              type: true,
              location: true,
              containsFaces: true,
              faceConsentGranted: true,
              createdAt: true,
            },
          },
        },
      },
      activities: {
        orderBy: { code: "asc" },
        select: {
          id: true,
          code: true,
          title: true,
          location: true,
          evidence: {
            where: { status: VerificationStatus.VERIFIED },
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              title: true,
              description: true,
              fileUrl: true,
              type: true,
              location: true,
              containsFaces: true,
              faceConsentGranted: true,
              createdAt: true,
            },
          },
          updates: {
            where: { status: VerificationStatus.VERIFIED },
            orderBy: { updateDate: "desc" },
            select: {
              updateDate: true,
              evidence: {
                where: { status: VerificationStatus.VERIFIED },
                orderBy: { createdAt: "desc" },
                select: {
                  id: true,
                  title: true,
                  description: true,
                  fileUrl: true,
                  type: true,
                  location: true,
                  containsFaces: true,
                  faceConsentGranted: true,
                  createdAt: true,
                },
              },
            },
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

  const allRawUrls = projectRows.flatMap((p) => [
    ...p.targets.flatMap((t) => [
      ...t.evidence.map((e) => e.fileUrl),
      ...t.updates.flatMap((u) => [
        ...u.evidence.map((e) => e.fileUrl),
        ...u.evidenceFiles.map((e) => e.fileUrl),
      ]),
    ]),
    ...p.activities.flatMap((a) => [
      ...a.evidence.map((e) => e.fileUrl),
      ...a.updates.flatMap((u) => u.evidence.map((e) => e.fileUrl)),
    ]),
  ]);
  const signedMap = await signEvidenceUrlMap(allRawUrls);

  const nowDate = new Date();
  const nowMs = nowDate.getTime();

  const projects: DonorResultsProject[] = projectRows.map((p) => {
    const locParts = [p.municipality, p.district, p.province].filter(
      (x): x is string => !!x && x.trim() !== ""
    );
    const location =
      p.location?.trim() ||
      (locParts.length > 0 ? locParts.join(", ") : "Location not set");

    const targets: DonorVerifiedTarget[] = p.targets.map((t) => {
      const actual = t.updates.reduce(
        (sum, u) => sum + Number(u.actualValue),
        0
      );
      const metrics = computeTargetMetrics({
        targetValue: Number(t.targetValue),
        verifiedActual: actual,
        deadline: t.deadline,
        dbStatus: t.status,
        now: nowDate,
      });

      const seenUrls = new Set<string>();
      const evidence: DonorVisibleEvidence[] = [];

      for (const u of t.updates) {
        for (const ev of u.evidence) {
          if (seenUrls.has(ev.fileUrl)) continue;
          seenUrls.add(ev.fileUrl);
          evidence.push({
            id: ev.id,
            title: ev.title,
            caption: ev.caption ?? "",
            url: signedMap.get(ev.fileUrl) ?? ev.fileUrl,
            fileType: ev.fileType,
            date: isoDate(ev.takenAt ?? u.updateDate ?? ev.createdAt),
            location: ev.location ?? location,
            containsFaces: ev.containsFaces,
            faceConsentGranted: ev.faceConsentGranted,
          });
        }
        for (const ev of u.evidenceFiles) {
          if (seenUrls.has(ev.fileUrl)) continue;
          seenUrls.add(ev.fileUrl);
          evidence.push({
            id: ev.id,
            title: ev.title,
            caption: ev.description ?? "",
            url: signedMap.get(ev.fileUrl) ?? ev.fileUrl,
            fileType: ev.type,
            date: isoDate(ev.createdAt),
            location: ev.location ?? location,
            containsFaces: ev.containsFaces,
            faceConsentGranted: ev.faceConsentGranted,
          });
        }
      }

      for (const ev of t.evidence) {
        if (seenUrls.has(ev.fileUrl)) continue;
        seenUrls.add(ev.fileUrl);
        evidence.push({
          id: ev.id,
          title: ev.title,
          caption: ev.description ?? "",
          url: signedMap.get(ev.fileUrl) ?? ev.fileUrl,
          fileType: ev.type,
          date: isoDate(ev.createdAt),
          location: ev.location ?? location,
          containsFaces: ev.containsFaces,
          faceConsentGranted: ev.faceConsentGranted,
        });
      }

      return {
        id: t.id,
        projectId: p.id,
        code: t.code,
        title: t.title,
        level: t.level === "OUTCOME" ? "Outcome" : "Output",
        weight: t.weight,
        isMaster: t.isMaster,
        target: metrics.target,
        actual: metrics.actual,
        remaining: metrics.remaining,
        achievementPct: metrics.achievementPct,
        unit: t.unit,
        status: metrics.status,
        deadline: t.deadline ? isoDate(t.deadline) : null,
        evidence,
      };
    });

    const progress = computeProjectProgress(
      selectProjectProgressTargets(targets).map((t) => ({
        weight: t.weight,
        targetValue: t.target,
        verifiedActual: t.actual,
      }))
    );

    const activities: DonorVerifiedActivity[] = p.activities
      .map((a) => {
        const seen = new Set<string>();
        const photos: DonorVisibleEvidence[] = [];
        const documents: DonorVisibleEvidence[] = [];

        const pushEv = (
          ev: {
            id: string;
            title: string;
            description: string | null;
            fileUrl: string;
            type: "PHOTO" | "VIDEO" | "DOCUMENT" | "RECEIPT" | "OTHER";
            location: string | null;
            containsFaces: boolean;
            faceConsentGranted: boolean;
            createdAt: Date;
          },
          fallbackDate?: Date
        ) => {
          if (seen.has(ev.fileUrl)) return;
          seen.add(ev.fileUrl);
          const item: DonorVisibleEvidence = {
            id: ev.id,
            title: ev.title,
            caption: ev.description ?? "",
            url: signedMap.get(ev.fileUrl) ?? ev.fileUrl,
            fileType: ev.type,
            date: isoDate(fallbackDate ?? ev.createdAt),
            location: ev.location ?? a.location ?? location,
            containsFaces: ev.containsFaces,
            faceConsentGranted: ev.faceConsentGranted,
          };
          if (ev.type === "PHOTO") {
            photos.push(item);
          } else {
            documents.push(item);
          }
        };

        for (const u of a.updates) {
          for (const ev of u.evidence) {
            pushEv(ev, u.updateDate);
          }
        }
        for (const ev of a.evidence) {
          pushEv(ev);
        }

        return {
          id: a.id,
          code: a.code,
          title: a.title,
          location: a.location ?? location,
          photos,
          documents,
        };
      })
      .filter((a) => a.photos.length > 0 || a.documents.length > 0);

    const mainTarget =
      (p.mainTargetId ? targets.find((t) => t.id === p.mainTargetId) : undefined) ??
      targets[0] ??
      null;
    const approvedSpending = spentByProject.get(p.id) ?? 0;
    const costAmount = mainTarget
      ? computeCostPerResult(approvedSpending, mainTarget.actual)
      : null;

    return {
      id: p.id,
      name: p.name,
      organizationName: p.organization.name,
      sector: SECTOR_LABEL[p.sector],
      location,
      status: STATUS_LABEL[p.status],
      progress,
      timePassed: timePassedOf(p.startDate, p.endDate, nowMs),
      verifiedCostPerResult:
        costAmount !== null && mainTarget
          ? { amount: costAmount, unit: mainTarget.unit }
          : null,
      targets,
      activities,
    };
  });

  return {
    donor: donorMeta,
    projects,
  };
}
