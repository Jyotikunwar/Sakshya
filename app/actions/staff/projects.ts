"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { pct } from "@/lib/format";
import { getStaffActivities, type StaffTaskStatus } from "./activities";
import type { ProjectSector } from "@/app/generated/prisma/client";

/* ------------------------------------------------------------------ */
/* Types (the projects page imports these with `import type`)          */
/* ------------------------------------------------------------------ */

export type StaffProjectTarget = {
  indicator: string;
  target: number;
  actual: number;
  unit: string;
  progressPercent: number;
};

export type StaffProjectActivity = {
  id: string;
  code: string;
  title: string;
  status: StaffTaskStatus;
  targetIndicator: string;
  dueDate: string;
};

export type StaffProjectDetail = {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string;
  location: string;
  province: string;
  locationLine: string;
  projectManager: string;
  pmEmail: string;
  pmPhone: string;
  staffRole: string;
  progress: number;
  startDate: string;
  endDate: string;
  objectives: string[];
  targets: StaffProjectTarget[];
  activities: StaffProjectActivity[];
};

export type StaffProjectsSummary = {
  totalProjects: number;
  averageProgress: number;
  totalTargets: number;
  stationLabel: string;
  stationDetail: string;
};

export type StaffProjectsData = {
  projects: StaffProjectDetail[];
  summary: StaffProjectsSummary;
};

export type StaffProjectsResult =
  | { ok: true; data: StaffProjectsData }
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

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getStaffProjectsData(): Promise<StaffProjectsResult> {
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

    const [userRow, activityResult, rows] = await Promise.all([
      prisma.user.findUnique({
        where: { id: me.id },
        select: { location: true },
      }),
      getStaffActivities(),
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
          description: true,
          province: true,
          district: true,
          municipality: true,
          location: true,
          startDate: true,
          endDate: true,
          createdBy: { select: { name: true, email: true, phone: true } },
          members: {
            select: {
              role: true,
              userId: true,
              user: {
                select: {
                  name: true,
                  email: true,
                  phone: true,
                  role: true,
                },
              },
            },
          },
          indicators: {
            orderBy: { createdAt: "asc" },
            take: 6,
            select: { name: true },
          },
          targets: {
            where: { status: { not: "CANCELLED" } },
            orderBy: { createdAt: "asc" },
            select: {
              title: true,
              unit: true,
              targetValue: true,
              updates: {
                where: { status: "VERIFIED" },
                select: { actualValue: true },
              },
            },
          },
          activities: {
            where: mine,
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              code: true,
              title: true,
              endDate: true,
              linkedTarget: { select: { title: true } },
              primaryTargets: {
                where: { status: { not: "CANCELLED" } },
                orderBy: { createdAt: "asc" },
                take: 1,
                select: { title: true },
              },
            },
          },
        },
      }),
    ]);

    if (!activityResult.ok) {
      return { ok: false, error: activityResult.error };
    }

    const statusById = new Map(
      activityResult.data.activities.map((a) => [a.id, a.status])
    );

    const projects: StaffProjectDetail[] = rows.map((p) => {
      const pmMember = p.members.find((m) => m.user.role === "PROJECT_MANAGER");
      const pmUser = pmMember?.user ?? p.createdBy;
      const myMembership = p.members.find((m) => m.userId === me.id);

      const targets: StaffProjectTarget[] = p.targets.map((t) => {
        const target = Number(t.targetValue);
        const actual = t.updates.reduce(
          (sum, u) => sum + Number(u.actualValue),
          0
        );
        return {
          indicator: t.title,
          target,
          actual,
          unit: t.unit,
          progressPercent: pct(actual, target),
        };
      });

      const ratioSum = targets.reduce(
        (sum, t) => sum + (t.target > 0 ? Math.min(1, t.actual / t.target) : 0),
        0
      );

      const objectives =
        p.indicators.length > 0
          ? p.indicators.map((i) => i.name)
          : targets.slice(0, 4).map((t) => t.indicator);

      const locationParts = [p.location, p.municipality, p.district].filter(
        (v): v is string => Boolean(v && v.trim())
      );

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        category: sectorLabel[p.sector],
        description: p.description?.trim() || "No description recorded yet.",
        location: locationParts[0] ?? p.district ?? "Location not set",
        province: p.province ?? "",
        locationLine: [...new Set(locationParts)].join(", ") || "Location not set",
        projectManager: pmUser.name?.trim() || pmUser.email,
        pmEmail: pmUser.email,
        pmPhone: pmUser.phone ?? "",
        staffRole: myMembership?.role?.trim() || "Field Staff",
        progress: targets.length
          ? Math.round((ratioSum / targets.length) * 100)
          : 0,
        startDate: fmtDate(p.startDate),
        endDate: fmtDate(p.endDate),
        objectives,
        targets,
        activities: p.activities.map((a) => ({
          id: a.id,
          code: a.code,
          title: a.title,
          status: statusById.get(a.id) ?? "In Progress",
          targetIndicator:
            a.linkedTarget?.title ??
            a.primaryTargets[0]?.title ??
            "No linked target",
          dueDate: a.endDate ? fmtDate(a.endDate) : "No due date",
        })),
      };
    });

    const totalProjects = projects.length;
    const averageProgress = totalProjects
      ? Math.round(
          projects.reduce((acc, p) => acc + p.progress, 0) / totalProjects
        )
      : 0;
    const totalTargets = projects.reduce(
      (acc, p) => acc + p.targets.length,
      0
    );

    const places = [
      ...new Set(
        rows.flatMap((p) => [p.district, p.municipality].filter(Boolean) as string[])
      ),
    ];

    return {
      ok: true,
      data: {
        projects,
        summary: {
          totalProjects,
          averageProgress,
          totalTargets,
          stationLabel: userRow?.location?.trim() || "Station not set",
          stationDetail:
            places.length > 0 ? places.join(", ") : "No project location set",
        },
      },
    };
  } catch (e) {
    console.error("getStaffProjectsData", e);
    return {
      ok: false,
      error: "Your projects could not be loaded. Please refresh the page.",
    };
  }
}
