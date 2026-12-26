"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  computeProjectProgressInt,
  computeTargetProgressInt,
  daysUntilInNepal,
  selectProjectProgressTargets,
} from "@/lib/metrics";
import { getStaffActivities, type StaffTaskStatus } from "./activities";
import type { ProjectSector } from "@/app/generated/prisma/client";

/* ------------------------------------------------------------------ */
/* Types (the dashboard page imports these with `import type`)         */
/* ------------------------------------------------------------------ */

export type StaffDashboardProfile = {
  name: string;
  email: string;
  jobTitle: string;
  location: string;
  avatarUrl?: string;
  initials: string;
};

export type StaffDashboardCounts = {
  totalAssigned: number;
  inProgress: number;
  pendingReview: number;
  completed: number;
  needsCorrection: number;
};

export type StaffDashboardActivity = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  projectManager: string;
  description: string;
  status: StaffTaskStatus;
  targetIndicator: string;
  targetValue: number;
  currentActual: number;
  pendingActual: number;
  remaining: number;
  unit: string;
  location: string;
  dueDate: string;
  daysLeft: number | null;
  dueLabel: string;
  correctionNote?: string;
};

export type StaffDashboardCorrection = {
  code: string;
  title: string;
  note: string;
  projectManager: string;
  dueDate: string;
  dueLabel: string;
  actionUrl: string;
};

export type StaffDashboardDeadline = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  dueDate: string;
  dueLabel: string;
  urgency: string;
  urgencyTone: "rose" | "amber" | "blue";
  targetText: string;
  location: string;
  actionText: string;
  actionUrl: string;
};

export type StaffDashboardProjectTarget = {
  indicator: string;
  target: number;
  actual: number;
  unit: string;
  progressPercent: number;
};

export type StaffDashboardProject = {
  id: string;
  code: string;
  name: string;
  category: string;
  location: string;
  projectManager: string;
  staffRole: string;
  progress: number;
  startDate: string;
  endDate: string;
  targets: StaffDashboardProjectTarget[];
};

export type StaffDashboardData = {
  profile: StaffDashboardProfile;
  counts: StaffDashboardCounts;
  activities: StaffDashboardActivity[];
  correction: StaffDashboardCorrection | null;
  deadlines: StaffDashboardDeadline[];
  projects: StaffDashboardProject[];
  activeProjectCount: number;
};

export type StaffDashboardResult =
  | { ok: true; data: StaffDashboardData }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const TZ = "Asia/Kathmandu";

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: TZ,
  });

const sectorLabel: Record<ProjectSector, string> = {
  EDUCATION: "Education",
  HEALTH: "Health",
  WASH: "WASH",
  AGRICULTURE: "Agriculture",
  ENVIRONMENT: "Environment",
  LIVELIHOOD: "Livelihood",
  GENDER_EQUALITY: "Gender Equality",
  OTHER: "Other",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function dueLabel(daysLeft: number): string {
  if (daysLeft < 0) return "Overdue";
  if (daysLeft === 0) return "Due today";
  return `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getStaffDashboardData(): Promise<StaffDashboardResult> {
  try {
    const me = await getCurrentUser();
    if (!me || !me.isActive || me.role !== "STAFF") {
      return { ok: false, error: "You must be signed in as field staff." };
    }
    if (!me.organizationId) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const organizationId = me.organizationId;
    const mine = {
      OR: [
        { assignedToId: me.id },
        { assignments: { some: { userId: me.id } } },
      ],
    };

    const [userRow, activityResult, myActivities, projectRows] =
      await Promise.all([
        prisma.user.findUnique({
          where: { id: me.id },
          select: { name: true, email: true, jobTitle: true, location: true, image: true, avatar: true },
        }),
        getStaffActivities(),
        prisma.activity.findMany({
          where: {
            project: { organizationId, status: { not: "CANCELLED" } },
            ...mine,
          },
          orderBy: { endDate: "asc" },
          select: {
            id: true,
            code: true,
            title: true,
            location: true,
            endDate: true,
            project: { select: { name: true, location: true } },
            linkedTarget: {
              select: { id: true, title: true, targetValue: true, unit: true },
            },
            primaryTargets: {
              where: { status: { not: "CANCELLED" } },
              orderBy: { createdAt: "asc" },
              take: 1,
              select: { id: true, title: true, targetValue: true, unit: true },
            },
          },
        }),
        prisma.project.findMany({
          where: {
            organizationId,
            status: { not: "CANCELLED" },
            OR: [
              { activities: { some: mine } },
              { members: { some: { userId: me.id } } },
            ],
          },
          orderBy: { startDate: "desc" },
          select: {
            id: true,
            code: true,
            name: true,
            sector: true,
            location: true,
            district: true,
            startDate: true,
            endDate: true,
            createdBy: { select: { name: true, email: true } },
            members: {
              select: {
                role: true,
                userId: true,
                user: {
                  select: { name: true, email: true, role: true },
                },
              },
            },
            targets: {
              where: { status: { not: "CANCELLED" } },
              orderBy: { createdAt: "asc" },
              select: {
                title: true,
                unit: true,
                targetValue: true,
                weight: true,
                isMaster: true,
                deadline: true,
                updates: {
                  where: { status: "VERIFIED" },
                  select: { actualValue: true },
                },
              },
            },
          },
        }),
      ]);

    if (!activityResult.ok) {
      return { ok: false, error: activityResult.error };
    }

    const now = new Date();
    const displayName =
      userRow?.name?.trim() || me.name?.trim() || me.email.split("@")[0];

    const profile: StaffDashboardProfile = {
      name: displayName,
      email: userRow?.email ?? me.email,
      jobTitle: userRow?.jobTitle?.trim() || "Field Staff",
      location: userRow?.location?.trim() || "",
      avatarUrl: userRow?.image ?? userRow?.avatar ?? me.image ?? undefined,
      initials: getInitials(displayName),
    };

    const activityEndById = new Map(myActivities.map((a) => [a.id, a.endDate]));

    const activities: StaffDashboardActivity[] = activityResult.data.activities.map(
      (a) => {
        const endDateObj = activityEndById.get(a.id) ?? null;
        const dLeft = endDateObj ? daysUntilInNepal(endDateObj, now) : null;
        return {
          id: a.id,
          code: a.code,
          title: a.title,
          projectName: a.projectName,
          projectManager: a.projectManager,
          description: a.description,
          status: a.status,
          targetIndicator: a.targetIndicator,
          targetValue: a.targetValue,
          currentActual: a.currentActual,
          pendingActual: a.pendingActual,
          remaining: a.remaining,
          unit: a.unit,
          location: a.location,
          dueDate: a.dueDate,
          daysLeft: dLeft,
          dueLabel: dLeft !== null ? dueLabel(dLeft) : "",
          correctionNote: a.correctionNote,
        };
      }
    );

    const counts: StaffDashboardCounts = {
      totalAssigned: activities.length,
      inProgress: activities.filter((a) => a.status === "In Progress").length,
      pendingReview: activities.filter((a) => a.status === "Pending Review")
        .length,
      completed: activities.filter((a) => a.status === "Completed").length,
      needsCorrection: activities.filter((a) => a.status === "Needs Correction")
        .length,
    };

    const statusById = new Map(
      activityResult.data.activities.map((a) => [a.id, a.status])
    );

    // ---------------- Deadlines ----------------
    const deadlineTargetIds = [
      ...new Set(
        myActivities.flatMap((a) => {
          const ids: string[] = [];
          if (a.linkedTarget) ids.push(a.linkedTarget.id);
          if (a.primaryTargets[0]) ids.push(a.primaryTargets[0].id);
          return ids;
        })
      ),
    ];

    const verifiedSums =
      deadlineTargetIds.length > 0
        ? await prisma.targetUpdate.groupBy({
            by: ["targetId"],
            where: { targetId: { in: deadlineTargetIds }, status: "VERIFIED" },
            _sum: { actualValue: true },
          })
        : [];
    const verifiedByTarget = new Map(
      verifiedSums.map((r) => [r.targetId, Number(r._sum.actualValue ?? 0)])
    );

    const deadlines: StaffDashboardDeadline[] = myActivities
      .filter((a) => {
        const s = statusById.get(a.id);
        return (
          a.endDate !== null &&
          s !== "Completed" &&
          (a.linkedTarget !== null || a.primaryTargets.length > 0)
        );
      })
      .sort((a, b) => (a.endDate as Date).getTime() - (b.endDate as Date).getTime())
      .slice(0, 3)
      .map((a) => {
        const target = a.linkedTarget ?? a.primaryTargets[0];
        const verified = target ? verifiedByTarget.get(target.id) ?? 0 : 0;
        const daysLeft = daysUntilInNepal(a.endDate as Date, now);
        const status = statusById.get(a.id);
        const isCorrection = status === "Needs Correction";
        const urgency = isCorrection
          ? "Correction Due"
          : daysLeft <= 7
          ? "Urgent"
          : "In Progress";
        const urgencyTone: StaffDashboardDeadline["urgencyTone"] = isCorrection
          ? "rose"
          : daysLeft <= 7
          ? "amber"
          : "blue";
        const actionText = isCorrection
          ? "Fix & Resubmit"
          : daysLeft <= 7
          ? "Prepare & Submit"
          : "Update Progress";

        return {
          id: a.id,
          code: a.code,
          title: a.title,
          projectName: a.project.name,
          dueDate: fmtDate(a.endDate as Date),
          dueLabel: dueLabel(daysLeft),
          urgency,
          urgencyTone,
          targetText: target
            ? `${verified} / ${Number(target.targetValue)} ${target.unit}`
            : "No linked target",
          location: a.location ?? a.project.location ?? "Location not set",
          actionText,
          actionUrl: `/staff/activities?code=${a.code}&submit=true`,
        };
      });

    // ---------------- Correction request ----------------
    const correctionSource = activityResult.data.activities.find(
      (a) => a.status === "Needs Correction"
    );
    const correctionRow = correctionSource
      ? myActivities.find((a) => a.id === correctionSource.id)
      : undefined;

    const correction: StaffDashboardCorrection | null = correctionSource
      ? {
          code: correctionSource.code,
          title: correctionSource.title,
          note: correctionSource.correctionNote ?? "Please correct your submission.",
          projectManager: correctionSource.projectManager,
          dueDate: correctionSource.dueDate,
          dueLabel: correctionRow?.endDate
            ? dueLabel(daysUntilInNepal(correctionRow.endDate, now))
            : "",
          actionUrl: `/staff/activities?code=${correctionSource.code}&submit=true`,
        }
      : null;

    // ---------------- Projects ----------------
    const projects: StaffDashboardProject[] = projectRows.map((p) => {
      const pmMember = p.members.find(
        (m) => m.user.role === "PROJECT_MANAGER"
      );
      const pmUser = pmMember?.user ?? p.createdBy;
      const myMembership = p.members.find((m) => m.userId === me.id);

      const targetsWithMeta = p.targets.map((t) => {
        const targetValue = Number(t.targetValue);
        const actual = t.updates.reduce(
          (sum, u) => sum + Number(u.actualValue),
          0
        );
        return {
          indicator: t.title,
          target: targetValue,
          actual,
          unit: t.unit,
          progressPercent: computeTargetProgressInt(actual, targetValue),
          weight: Number(t.weight ?? 0),
          isMaster: Boolean(t.isMaster),
        };
      });

      const progressTargets = selectProjectProgressTargets(targetsWithMeta).map(
        (t) => ({
          weight: t.weight,
          targetValue: t.target,
          verifiedActual: t.actual,
        })
      );

      const targets: StaffDashboardProjectTarget[] = targetsWithMeta.map(
        ({ indicator, target, actual, unit, progressPercent }) => ({
          indicator,
          target,
          actual,
          unit,
          progressPercent,
        })
      );

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        category: sectorLabel[p.sector],
        location:
          p.location ?? p.district ?? `${p.code} coverage area`,
        projectManager: pmUser.name?.trim() || pmUser.email,
        staffRole: myMembership?.role?.trim() || "Field Staff",
        progress: computeProjectProgressInt(progressTargets),
        startDate: fmtDate(p.startDate),
        endDate: fmtDate(p.endDate),
        targets,
      };
    });

    return {
      ok: true,
      data: {
        profile,
        counts,
        activities,
        correction,
        deadlines,
        projects,
        activeProjectCount: projects.length,
      },
    };
  } catch (e) {
    console.error("getStaffDashboardData", e);
    return {
      ok: false,
      error: "The dashboard could not be loaded. Please refresh the page.",
    };
  }
}
