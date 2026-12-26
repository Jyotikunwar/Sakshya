"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser as getAuthUser } from "@/lib/auth";
import { revalidateTargetFlowPaths } from "@/lib/revalidation";
import { signEvidenceUrlMap } from "@/lib/storage-evidence";
import {
  computeProjectProgress,
  computeTargetMetrics,
  summarizeTargetsByUnit,
  type TargetDynamicStatus,
  type UnitAggregateRow,
} from "@/lib/metrics";

/* ------------------------------------------------------------------ */
/* Types (page.tsx imports these with `import type`)                   */
/* ------------------------------------------------------------------ */

export type TargetStatus = TargetDynamicStatus;
export type ShownStatus =
  | "Not Started"
  | "In Progress"
  | "Pending Review"
  | "Achieved"
  | "Delayed";
export type TargetLevel = "Output" | "Outcome";

export type EvidencePhoto = {
  id: string;
  title: string;
  url: string;
  caption: string;
  timestamp: string;
  location?: string;
  fileType?: "PHOTO" | "VIDEO" | "DOCUMENT" | "RECEIPT" | "OTHER";
};

export type StaffUpdate = {
  id: string;
  targetId: string;
  activityId?: string;
  activityTitle?: string;
  staffId: string;
  indicatorTitle: string;
  staffName: string;
  projectName: string;
  submittedActual: number;
  unit: string;
  description: string;
  evidenceName: string;
  evidencePhotos: EvidencePhoto[];
  evidenceDocuments: EvidencePhoto[];
  submissionDate: string;
  submittedDate: string;
  status: "Pending Review" | "Needs Correction";
  rejectionReason?: string;
};

export type LinkedActivitySummary = {
  id: string;
  code: string;
  title: string;
  assignedStaff: string;
};

export type TargetItem = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  projectName: string;
  level: TargetLevel;
  weight: number;
  target: number;
  actual: number; // sum of VERIFIED updates only
  remaining: number; // max(target - actual, 0)
  achievementPct: number; // safe (actual / target) * 100
  pendingValue: number; // sum of PENDING updates
  pendingCount: number;
  unit: string;
  status: TargetStatus;
  deadline: string;
  deadlineIso: string | null;
  isOverdue: boolean;
  assignedStaff: string;
  description: string;
  activityId: string | null;
  activityLabel: string | null;
  linkedActivities: LinkedActivitySummary[];
  evidencePhotos?: EvidencePhoto[];
  evidenceDocuments?: EvidencePhoto[];
};

export type ActivityComparisonRow = {
  activityId: string;
  activityCode: string;
  activityTitle: string;
  projectId: string;
  projectName: string;
  assignedStaff: string;
  targetCount: number;
  targetValue: number;
  verifiedActual: number;
  remaining: number;
  pendingValue: number;
  pendingCount: number;
  achievementPct: number;
  unit: string;
  hasMixedUnits: boolean;
  unitBreakdown: UnitAggregateRow[];
  status: TargetDynamicStatus;
  deadline: string;
};

export type ProjectInfo = {
  id: string;
  name: string;
  sector: string;
  budget: number;
  spent: number; // sum of APPROVED expenses (incl. shared costs)
  mainTargetId: string | null;
  start: string; // yyyy-mm-dd
  end: string; // yyyy-mm-dd
};

export type ActivityOption = {
  id: string;
  code: string;
  title: string;
  projectId: string;
};

export type StaffMember = { id: string; name: string };

export type TargetPageData = {
  currentUser: { id: string; name: string };
  projects: ProjectInfo[];
  activities: ActivityOption[];
  staff: StaffMember[];
  targets: TargetItem[];
  staffUpdates: StaffUpdate[];
  activityComparisons: ActivityComparisonRow[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type NewTargetInput = {
  projectId: string;
  activityId?: string;
  title: string;
  description?: string;
  level: TargetLevel;
  weight: number;
  targetValue: number;
  unit: string;
  assignedToId: string;
  deadline: string; // yyyy-mm-dd
};

/* ------------------------------------------------------------------ */
/* Helpers (private to server module)                                  */
/* ------------------------------------------------------------------ */

class ActionError extends Error {}

const SECTOR_LABEL: Record<string, string> = {
  EDUCATION: "Education & Tech",
  HEALTH: "Health & Nutrition",
  WASH: "WASH (Clean Water)",
  AGRICULTURE: "Climate & Agriculture",
  ENVIRONMENT: "Environment",
  LIVELIHOOD: "Livelihood",
  GENDER_EQUALITY: "Gender Equality",
  OTHER: "Development",
};

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });

const fmtDateTime = (d: Date) =>
  d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kathmandu",
  });

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

async function requireManagerUser() {
  const user = await getAuthUser();
  if (!user || !user.isActive) return null;
  if (user.role !== "PROJECT_MANAGER" && user.role !== "SUPER_ADMIN") {
    return { unauthorized: true as const };
  }
  if (user.role === "PROJECT_MANAGER" && !user.organizationId) {
    return { noOrg: true as const };
  }
  return { user };
}

type ManagerUser = NonNullable<
  Extract<Awaited<ReturnType<typeof requireManagerUser>>, { user: unknown }>["user"]
>;

const projectScope = (u: ManagerUser) =>
  u.role === "SUPER_ADMIN"
    ? {}
    : { organizationId: u.organizationId ?? "__none__" };

const staffScope = (u: ManagerUser) =>
  u.role === "SUPER_ADMIN"
    ? {}
    : { organizationId: u.organizationId ?? "__none__" };

function isImageEvidence(
  fileType: string | undefined,
  fileUrl: string
): boolean {
  if (fileType === "PHOTO") return true;
  if (fileType && fileType !== "PHOTO") return false;
  return /\.(jpe?g|png|webp|gif)(\?|$)/i.test(fileUrl);
}

function mapEvidenceList(
  targetEvidence: Array<{
    id: string;
    title: string;
    fileUrl: string;
    fileType?: string;
    caption: string | null;
    location: string | null;
    takenAt: Date | null;
    createdAt: Date;
  }>,
  linkedEvidence: Array<{
    id: string;
    title: string;
    fileUrl: string;
    type: string;
    description: string | null;
    location: string | null;
    createdAt: Date;
  }>,
  signedMap: Map<string, string>
): { photos: EvidencePhoto[]; documents: EvidencePhoto[] } {
  const seenUrls = new Set<string>();
  const photos: EvidencePhoto[] = [];
  const documents: EvidencePhoto[] = [];

  for (const e of targetEvidence) {
    if (seenUrls.has(e.fileUrl)) continue;
    seenUrls.add(e.fileUrl);
    const ft = (e.fileType ?? "PHOTO") as EvidencePhoto["fileType"];
    const item: EvidencePhoto = {
      id: e.id,
      title: e.title,
      url: signedMap.get(e.fileUrl) ?? e.fileUrl,
      caption: e.caption ?? "",
      timestamp: fmtDateTime(e.takenAt ?? e.createdAt),
      location: e.location ?? undefined,
      fileType: ft,
    };
    if (isImageEvidence(ft, e.fileUrl)) {
      photos.push(item);
    } else {
      documents.push(item);
    }
  }

  for (const e of linkedEvidence) {
    if (seenUrls.has(e.fileUrl)) continue;
    seenUrls.add(e.fileUrl);
    const ft = e.type as EvidencePhoto["fileType"];
    const item: EvidencePhoto = {
      id: e.id,
      title: e.title,
      url: signedMap.get(e.fileUrl) ?? e.fileUrl,
      caption: e.description ?? "",
      timestamp: fmtDateTime(e.createdAt),
      location: e.location ?? undefined,
      fileType: ft,
    };
    if (isImageEvidence(ft, e.fileUrl)) {
      photos.push(item);
    } else {
      documents.push(item);
    }
  }

  return { photos, documents };
}

const errMsg = (e: unknown) =>
  e instanceof ActionError
    ? e.message
    : "Something went wrong. Please try again.";

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getTargetPageData(): Promise<
  ActionResult<TargetPageData>
> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return { ok: false, error: "Only a Project Manager can open this page." };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;

    const projectRows = await prisma.project.findMany({
      where: { ...projectScope(me), status: { not: "CANCELLED" } },
      orderBy: { createdAt: "asc" },
      include: {
        activities: {
          orderBy: { createdAt: "asc" },
          include: {
            assignedTo: { select: { id: true, name: true, email: true } },
            assignments: {
              include: {
                user: { select: { id: true, name: true, email: true } },
              },
            },
          },
        },
        targets: {
          where: { status: { not: "CANCELLED" } },
          orderBy: { createdAt: "asc" },
          include: {
            assignedTo: { select: { name: true, email: true } },
            activity: {
              select: {
                id: true,
                code: true,
                title: true,
                assignedTo: { select: { name: true, email: true } },
                assignments: {
                  include: { user: { select: { name: true, email: true } } },
                },
              },
            },
            activities: {
              select: {
                id: true,
                code: true,
                title: true,
                assignedTo: { select: { name: true, email: true } },
                assignments: {
                  include: { user: { select: { name: true, email: true } } },
                },
              },
            },
            updates: {
              orderBy: { createdAt: "desc" },
              include: {
                updatedBy: { select: { id: true, name: true, email: true } },
                activity: { select: { id: true, code: true, title: true } },
                evidence: true,
                evidenceFiles: true,
              },
            },
          },
        },
      },
    });

    const projectIds = projectRows.map((p) => p.id);

    // Independent queries run together instead of one after the other.
    const [spentRows, sharedSpentRows, staffRows] = await Promise.all([
      prisma.expense.groupBy({
        by: ["projectId"],
        where: { projectId: { in: projectIds }, status: "APPROVED" },
        _sum: { amount: true },
      }),
      prisma.sharedCost.groupBy({
        by: ["projectId"],
        where: { projectId: { in: projectIds }, status: "APPROVED" },
        _sum: { amount: true },
      }),
      prisma.user.findMany({
        where: {
          role: "STAFF",
          isActive: true,
          ...staffScope(me),
        },
        select: { id: true, name: true, email: true },
        orderBy: { name: "asc" },
      }),
    ]);

    const spentByProject = new Map<string, number>();
    for (const r of [...spentRows, ...sharedSpentRows]) {
      spentByProject.set(
        r.projectId,
        (spentByProject.get(r.projectId) ?? 0) + Number(r._sum.amount ?? 0)
      );
    }

    const projects: ProjectInfo[] = projectRows.map((p) => ({
      id: p.id,
      name: p.name,
      sector: SECTOR_LABEL[p.sector] ?? "Development",
      budget: Number(p.budget),
      spent: spentByProject.get(p.id) ?? 0,
      mainTargetId: p.mainTargetId,
      start: isoDay(p.startDate),
      end: isoDay(p.endDate),
    }));

    const activities: ActivityOption[] = projectRows.flatMap((p) =>
      p.activities.map((a) => ({
        id: a.id,
        code: a.code,
        title: a.title,
        projectId: p.id,
      }))
    );

    const targets: TargetItem[] = [];
    const staffUpdates: StaffUpdate[] = [];
    const activityTargetBucket = new Map<
      string,
      {
        activityId: string;
        activityCode: string;
        activityTitle: string;
        projectId: string;
        projectName: string;
        assignedStaff: string;
        dueDate: Date | null;
        targets: TargetItem[];
      }
    >();

    const formatStaffNames = (
      primary: { name: string | null; email: string } | null,
      assignments: Array<{ user: { name: string | null; email: string } }>
    ) => {
      const names = new Set<string>();
      if (primary) names.add(primary.name ?? primary.email);
      for (const a of assignments) {
        names.add(a.user.name ?? a.user.email);
      }
      return names.size > 0 ? [...names].join(", ") : "Unassigned";
    };

    const rawEvidenceUrls = projectRows.flatMap((p) =>
      p.targets.flatMap((t) =>
        t.updates.flatMap((u) => [
          ...u.evidence.map((e) => e.fileUrl),
          ...u.evidenceFiles.map((e) => e.fileUrl),
        ])
      )
    );
    const signedMap = await signEvidenceUrlMap(rawEvidenceUrls);

    const now = new Date();

    for (const p of projectRows) {
      const activityById = new Map(p.activities.map((a) => [a.id, a]));

      for (const t of p.targets) {
        const verified = t.updates.filter((u) => u.status === "VERIFIED");
        const pending = t.updates.filter((u) => u.status === "PENDING");
        const actual = verified.reduce(
          (s, u) => s + Number(u.actualValue),
          0
        );
        const pendingValue = pending.reduce(
          (s, u) => s + Number(u.actualValue),
          0
        );

        const metrics = computeTargetMetrics({
          targetValue: Number(t.targetValue),
          verifiedActual: actual,
          pendingActual: pendingValue,
          deadline: t.deadline,
          dbStatus: t.status,
          now,
        });

        const verifiedEvidence = mapEvidenceList(
          verified.flatMap((u) => u.evidence),
          verified.flatMap((u) => u.evidenceFiles),
          signedMap
        );

        const linkedMap = new Map<string, LinkedActivitySummary>();
        const pushActivity = (a: {
          id: string;
          code: string;
          title: string;
          assignedTo: { name: string | null; email: string } | null;
          assignments: Array<{ user: { name: string | null; email: string } }>;
        }) => {
          if (linkedMap.has(a.id)) return;
          linkedMap.set(a.id, {
            id: a.id,
            code: a.code,
            title: a.title,
            assignedStaff: formatStaffNames(a.assignedTo, a.assignments),
          });
        };

        if (t.activity) pushActivity(t.activity);
        for (const a of t.activities) pushActivity(a);
        const linkedActivities = [...linkedMap.values()];
        const primaryAct = linkedActivities[0] ?? null;

        const targetItem: TargetItem = {
          id: t.id,
          code: t.code,
          title: t.title,
          projectId: p.id,
          projectName: p.name,
          level: t.level === "OUTCOME" ? "Outcome" : "Output",
          weight: t.weight,
          target: metrics.target,
          actual: metrics.actual,
          remaining: metrics.remaining,
          achievementPct: metrics.achievementPct,
          pendingValue: metrics.pendingValue,
          pendingCount: pending.length,
          unit: t.unit,
          status: metrics.status,
          deadline: t.deadline ? fmtDate(t.deadline) : "No deadline",
          deadlineIso: t.deadline ? isoDay(t.deadline) : null,
          isOverdue: metrics.isOverdue,
          assignedStaff: t.assignedTo
            ? (t.assignedTo.name ?? t.assignedTo.email)
            : primaryAct?.assignedStaff ?? "Unassigned",
          description: t.description ?? "",
          activityId: primaryAct?.id ?? null,
          activityLabel: primaryAct
            ? `${primaryAct.code} · ${primaryAct.title}`
            : null,
          linkedActivities,
          evidencePhotos:
            verifiedEvidence.photos.length > 0
              ? verifiedEvidence.photos
              : undefined,
          evidenceDocuments:
            verifiedEvidence.documents.length > 0
              ? verifiedEvidence.documents
              : undefined,
        };

        targets.push(targetItem);

        for (const act of linkedActivities) {
          const fullAct = activityById.get(act.id);
          const existing = activityTargetBucket.get(act.id);
          if (existing) {
            existing.targets.push(targetItem);
          } else {
            activityTargetBucket.set(act.id, {
              activityId: act.id,
              activityCode: act.code,
              activityTitle: act.title,
              projectId: p.id,
              projectName: p.name,
              assignedStaff: act.assignedStaff,
              dueDate: fullAct?.endDate ?? t.deadline,
              targets: [targetItem],
            });
          }
        }

        for (const u of t.updates) {
          if (u.status === "VERIFIED") continue;

          if (
            u.status === "REJECTED" &&
            t.updates.some(
              (o) =>
                o.updatedById === u.updatedById &&
                o.createdAt > u.createdAt &&
                o.status !== "REJECTED"
            )
          ) {
            continue;
          }

          const mapped = mapEvidenceList(u.evidence, u.evidenceFiles, signedMap);
          const totalFiles = mapped.photos.length + mapped.documents.length;

          staffUpdates.push({
            id: u.id,
            targetId: t.id,
            activityId: u.activity?.id ?? primaryAct?.id,
            activityTitle: u.activity
              ? `${u.activity.code} · ${u.activity.title}`
              : primaryAct
              ? `${primaryAct.code} · ${primaryAct.title}`
              : undefined,
            staffId: u.updatedById,
            indicatorTitle: t.title,
            staffName: u.updatedBy.name ?? u.updatedBy.email,
            projectName: p.name,
            submittedActual: Number(u.actualValue),
            unit: t.unit,
            description: u.description ?? "",
            evidenceName:
              u.evidenceName ??
              (totalFiles > 0 ? `${totalFiles} file(s)` : "No evidence"),
            evidencePhotos: mapped.photos,
            evidenceDocuments: mapped.documents,
            submissionDate: fmtDate(u.updateDate),
            submittedDate: fmtDateTime(u.createdAt),
            status:
              u.status === "PENDING" ? "Pending Review" : "Needs Correction",
            rejectionReason: u.reviewNote ?? undefined,
          });
        }
      }
    }

    const activityComparisons: ActivityComparisonRow[] = [
      ...activityTargetBucket.values(),
    ].map((bucket) => {
      const unitSummary = summarizeTargetsByUnit(bucket.targets);
      const pendingCount = bucket.targets.reduce(
        (s, t) => s + t.pendingCount,
        0
      );
      const single = unitSummary.singleUnitTotals;
      const targetValue = single?.target ?? 0;
      const verifiedActual = single?.actual ?? 0;
      const pendingValue = single?.pending ?? 0;
      const unitLabel = unitSummary.hasMixedUnits
        ? "Multiple units"
        : (unitSummary.unit ?? "Items");

      const achievementPct = computeProjectProgress(
        bucket.targets.map((t) => ({
          weight: t.weight,
          targetValue: t.target,
          verifiedActual: t.actual,
        }))
      );

      const hasVerifiedAny = bucket.targets.some((t) => t.actual > 0);
      const allAchieved =
        bucket.targets.length > 0 &&
        bucket.targets.every((t) => t.status === "Achieved");
      const anyDelayed = bucket.targets.some((t) => t.status === "Delayed");

      const metrics = computeTargetMetrics({
        targetValue: single ? targetValue : 100,
        verifiedActual: single ? verifiedActual : achievementPct,
        pendingActual: pendingValue,
        deadline: bucket.dueDate,
        dbStatus: allAchieved ? "ACHIEVED" : undefined,
        now,
      });

      const status = allAchieved
        ? "Achieved"
        : anyDelayed
        ? "Delayed"
        : hasVerifiedAny
        ? "In Progress"
        : "Not Started";

      return {
        activityId: bucket.activityId,
        activityCode: bucket.activityCode,
        activityTitle: bucket.activityTitle,
        projectId: bucket.projectId,
        projectName: bucket.projectName,
        assignedStaff: bucket.assignedStaff,
        targetCount: bucket.targets.length,
        targetValue,
        verifiedActual,
        remaining: single ? metrics.remaining : 0,
        pendingValue,
        pendingCount,
        achievementPct,
        unit: unitLabel,
        hasMixedUnits: unitSummary.hasMixedUnits,
        unitBreakdown: unitSummary.unitBreakdown,
        status,
        deadline: bucket.dueDate ? fmtDate(bucket.dueDate) : "No deadline",
      };
    });

    return {
      ok: true,
      data: {
        currentUser: { id: me.id, name: me.name ?? me.email },
        projects,
        activities,
        staff: staffRows.map((s) => ({ id: s.id, name: s.name ?? s.email })),
        targets,
        staffUpdates,
        activityComparisons,
      },
    };
  } catch (e) {
    console.error("getTargetPageData", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Create target                                                       */
/* ------------------------------------------------------------------ */

export async function createTarget(
  input: NewTargetInput
): Promise<ActionResult<{ code: string; title: string }>> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return { ok: false, error: "Only a Project Manager can add targets." };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;

    const title = input.title.trim();
    const description =
      input.description?.trim() ||
      "Planned target added by the Project Manager.";
    if (!title) return { ok: false, error: "Target title is required." };
    if (!(input.targetValue > 0) || !Number.isFinite(input.targetValue)) {
      return { ok: false, error: "Target value must be greater than 0." };
    }
    if (
      !Number.isInteger(input.weight) ||
      input.weight < 1 ||
      input.weight > 100
    ) {
      return {
        ok: false,
        error: "Weight must be a whole number from 1 to 100.",
      };
    }
    if (!input.deadline) return { ok: false, error: "Deadline is required." };

    const created = await prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: input.projectId, ...projectScope(me) },
        select: { id: true, code: true, name: true, mainTargetId: true },
      });
      if (!project) throw new ActionError("Project not found.");

      const staff = await tx.user.findFirst({
        where: {
          id: input.assignedToId,
          role: "STAFF",
          isActive: true,
          ...staffScope(me),
        },
        select: { id: true, name: true },
      });
      if (!staff) throw new ActionError("Choose a valid staff member.");

      let linkedActivity: {
        id: string;
        code: string;
        linkedTargetId: string | null;
      } | null = null;
      if (input.activityId) {
        linkedActivity = await tx.activity.findFirst({
          where: {
            id: input.activityId,
            projectId: project.id,
            project: projectScope(me),
          },
          select: { id: true, code: true, linkedTargetId: true },
        });
        if (!linkedActivity) {
          throw new ActionError(
            "Selected activity does not belong to this project."
          );
        }
      }

      const used = await tx.target.aggregate({
        where: { projectId: project.id, status: { not: "CANCELLED" } },
        _sum: { weight: true },
      });
      const usedWeight = used._sum.weight ?? 0;
      if (input.weight > 100 - usedWeight) {
        throw new ActionError(
          `Weights in this project add up to ${usedWeight}% already. Only ${Math.max(
            0,
            100 - usedWeight
          )}% is left, so this weight is too high.`
        );
      }

      let n = (await tx.target.count({ where: { projectId: project.id } })) + 1;
      let code = `${project.code}-T${String(n).padStart(2, "0")}`;
      while (
        await tx.target.findUnique({ where: { code }, select: { id: true } })
      ) {
        n += 1;
        code = `${project.code}-T${String(n).padStart(2, "0")}`;
      }

      const target = await tx.target.create({
        data: {
          projectId: project.id,
          activityId: linkedActivity?.id ?? null,
          createdById: me.id,
          assignedToId: staff.id,
          code,
          title,
          description,
          level: input.level === "Outcome" ? "OUTCOME" : "OUTPUT",
          weight: input.weight,
          targetValue: input.targetValue,
          unit: input.unit.trim() || "units",
          deadline: new Date(`${input.deadline}T00:00:00.000Z`),
        },
      });

      if (linkedActivity && !linkedActivity.linkedTargetId) {
        await tx.activity.update({
          where: { id: linkedActivity.id },
          data: { linkedTargetId: target.id },
        });
      }

      if (!project.mainTargetId) {
        await tx.project.update({
          where: { id: project.id },
          data: { mainTargetId: target.id },
        });
      }

      await tx.notification.create({
        data: {
          userId: staff.id,
          title: "New target assigned",
          message: `${code}: ${title} (${input.targetValue} ${input.unit.trim() || "units"}) under ${project.name}.`,
          type: "TARGET",
          link: "/staff/activities",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "CREATE_TARGET",
          module: "TARGET",
          recordId: target.id,
          details: JSON.stringify({
            code,
            title,
            weight: input.weight,
            level: input.level,
            activityId: linkedActivity?.id ?? null,
          }),
        },
      });

      return { code, title };
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: created };
  } catch (e) {
    console.error("createTarget", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Approve / reject                                                    */
/* ------------------------------------------------------------------ */

export async function approveUpdate(
  updateId: string,
  feedback?: string
): Promise<ActionResult> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return {
        ok: false,
        error: "Only a Project Manager can approve updates.",
      };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;
    const cleanedFeedback = feedback?.trim() || null;

    await prisma.$transaction(async (tx) => {
      const u = await tx.targetUpdate.findFirst({
        where: { id: updateId, target: { project: projectScope(me) } },
        include: {
          target: {
            select: {
              id: true,
              title: true,
              targetValue: true,
              status: true,
            },
          },
        },
      });
      if (!u) throw new ActionError("Update not found.");
      if (u.status !== "PENDING") {
        throw new ActionError("This update was already reviewed.");
      }
      if (u.updatedById === me.id) {
        throw new ActionError(
          "You submitted this update yourself, so another person must approve it."
        );
      }

      const [evCount, targetEvCount] = await Promise.all([
        tx.evidence.count({
          where: {
            OR: [
              { targetUpdateId: u.id },
              ...(u.activityUpdateId ? [{ activityUpdateId: u.activityUpdateId }] : []),
            ],
          },
        }),
        tx.targetEvidence.count({ where: { targetUpdateId: u.id } }),
      ]);
      if (evCount + targetEvCount === 0) {
        throw new ActionError(
          "This submission has no supporting evidence attached, so it cannot be approved."
        );
      }

      const now = new Date();
      const changed = await tx.targetUpdate.updateMany({
        where: { id: u.id, status: "PENDING" },
        data: {
          status: "VERIFIED",
          verifiedById: me.id,
          verifiedAt: now,
          reviewNote: cleanedFeedback,
        },
      });
      if (changed.count !== 1) {
        throw new ActionError("This update was already reviewed.");
      }

      if (u.activityUpdateId) {
        await tx.activityUpdate.updateMany({
          where: { id: u.activityUpdateId, status: "PENDING" },
          data: {
            status: "VERIFIED",
            verifiedById: me.id,
            verifiedAt: now,
            reviewNote: cleanedFeedback,
          },
        });
      }

      await tx.evidence.updateMany({
        where: {
          OR: [
            { targetUpdateId: u.id },
            ...(u.activityUpdateId
              ? [{ activityUpdateId: u.activityUpdateId }]
              : []),
          ],
        },
        data: { status: "VERIFIED", verifiedById: me.id, verifiedAt: now },
      });

      if (u.activityId) {
        const waiting = await tx.activityUpdate.count({
          where: { activityId: u.activityId, status: "PENDING" },
        });
        if (waiting === 0) {
          await tx.activity.updateMany({
            where: { id: u.activityId, status: "PENDING_REVIEW" },
            data: { status: "IN_PROGRESS" },
          });
        }
      }

      const sum = await tx.targetUpdate.aggregate({
        where: { targetId: u.targetId, status: "VERIFIED" },
        _sum: { actualValue: true },
      });
      const total = Number(sum._sum.actualValue ?? 0);

      if (u.target.status !== "CANCELLED") {
        await tx.target.update({
          where: { id: u.targetId },
          data: {
            status:
              total >= Number(u.target.targetValue) ? "ACHIEVED" : "ACTIVE",
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Target update approved",
          message: `Your update for "${u.target.title}" (+${Number(
            u.actualValue
          )}) was approved.${cleanedFeedback ? ` Feedback: ${cleanedFeedback}` : ""}`,
          type: "TARGET",
          link: "/staff/activities",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "APPROVE_TARGET_UPDATE",
          module: "TARGET",
          recordId: u.id,
          details: JSON.stringify({
            targetId: u.targetId,
            added: Number(u.actualValue),
            newActual: total,
            feedback: cleanedFeedback,
          }),
        },
      });
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: null };
  } catch (e) {
    console.error("approveUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function rejectUpdate(
  updateId: string,
  reason: string
): Promise<ActionResult> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return {
        ok: false,
        error: "Only a Project Manager can reject updates.",
      };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;

    const cleaned = reason.trim();
    if (!cleaned) {
      return {
        ok: false,
        error: "A reason is required so the staff member knows what to fix.",
      };
    }

    await prisma.$transaction(async (tx) => {
      const u = await tx.targetUpdate.findFirst({
        where: { id: updateId, target: { project: projectScope(me) } },
        include: { target: { select: { title: true } } },
      });
      if (!u) throw new ActionError("Update not found.");
      if (u.updatedById === me.id) {
        throw new ActionError(
          "You submitted this update yourself, so another person must review it."
        );
      }

      const now = new Date();
      const changed = await tx.targetUpdate.updateMany({
        where: { id: u.id, status: "PENDING" },
        data: {
          status: "REJECTED",
          verifiedById: me.id,
          verifiedAt: now,
          reviewNote: cleaned,
        },
      });
      if (changed.count !== 1) {
        throw new ActionError("This update was already reviewed.");
      }

      if (u.activityUpdateId) {
        await tx.activityUpdate.updateMany({
          where: { id: u.activityUpdateId, status: "PENDING" },
          data: {
            status: "REJECTED",
            verifiedById: me.id,
            verifiedAt: now,
            reviewNote: cleaned,
          },
        });
      }

      await tx.evidence.updateMany({
        where: {
          OR: [
            { targetUpdateId: u.id },
            ...(u.activityUpdateId
              ? [{ activityUpdateId: u.activityUpdateId }]
              : []),
          ],
        },
        data: {
          status: "REJECTED",
          verifiedById: me.id,
          verifiedAt: now,
          reviewNote: cleaned,
        },
      });

      if (u.activityId) {
        const waiting = await tx.activityUpdate.count({
          where: { activityId: u.activityId, status: "PENDING" },
        });
        if (waiting === 0) {
          await tx.activity.updateMany({
            where: { id: u.activityId, status: "PENDING_REVIEW" },
            data: { status: "IN_PROGRESS" },
          });
        }
      }

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Target update needs correction",
          message: `Your update for "${u.target.title}" was sent back: ${cleaned}`,
          type: "TARGET",
          link: "/staff/activities",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REJECT_TARGET_UPDATE",
          module: "TARGET",
          recordId: u.id,
          details: JSON.stringify({ reason: cleaned }),
        },
      });
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: null };
  } catch (e) {
    console.error("rejectUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}
