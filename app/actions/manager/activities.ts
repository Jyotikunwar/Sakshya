"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser as getAuthUser } from "@/lib/auth";
import { revalidateTargetFlowPaths } from "@/lib/revalidation";
import {
  evidenceFileNameFromUrl,
  signEvidenceUrlMap,
} from "@/lib/storage-evidence";

/* ------------------------------------------------------------------ */
/* Types (page.tsx imports these with `import type`)                   */
/* ------------------------------------------------------------------ */

export type ActivityStatus = "Completed" | "In Progress" | "Overdue" | "Pending";
export type EditableStatus = "Completed" | "In Progress" | "Pending";

export type WorkUpdate = {
  id: string;
  note: string;
  submittedBy: string;
  date: string;
  status: "Pending Review" | "Confirmed" | "Needs Correction";
  targetIncrement?: number;
  reviewNote?: string;
  photos: EvidenceItem[];
  files: { id: string; title: string; url: string; fileName: string }[];
};

export type EvidenceItem = {
  id: string;
  title: string;
  url: string;
  caption: string;
  timestamp: string;
  location?: string;
};

export type HistoryItem = {
  id: string;
  date: string;
  title: string;
  description: string;
};

export type DonorReviewItem = {
  id: string;
  donorName: string;
  donorOrg?: string;
  rating: number;
  comment: string;
  date: string;
  managerReply?: string;
  repliedAt?: string;
};

export type StaffOption = { id: string; name: string };

export type ActivityItem = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  projectName: string;
  assignedStaffId: string;
  assignedStaffIds: string[];
  assignedStaffList: StaffOption[];
  assignedStaff: string;
  startDate: string;
  dueDate: string;
  startIso: string;
  dueIso: string;
  linkedTargetId: string | null;
  linkedTarget: string;
  targetValue: number;
  verifiedActual: number;
  pendingActual: number;
  targetUnit: string;
  status: ActivityStatus;
  description: string;
  workUpdates: WorkUpdate[];
  pendingUpdates: number;
  evidencePhotos: EvidenceItem[];
  donorReviews: DonorReviewItem[];
  history: HistoryItem[];
};

export type ProjectOption = { id: string; name: string };
export type TargetOption = {
  id: string;
  title: string;
  projectId: string;
  targetValue: number;
  unit: string;
};

export type ActivityPageData = {
  currentUser: { id: string; name: string };
  projects: ProjectOption[];
  targets: TargetOption[];
  staff: StaffOption[];
  activities: ActivityItem[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type NewActivityInput = {
  projectId: string;
  title: string;
  description: string;
  linkedTargetId: string; // "" when none
  newTarget?: {
    title?: string;
    targetValue: number;
    unit: string;
    level?: "Output" | "Outcome";
  } | null;
  assignedToId: string;
  assignedToIds?: string[]; // supports multi-staff assignment
  startDate: string; // yyyy-mm-dd
  dueDate: string; // yyyy-mm-dd
};

export type EditWorkUpdateInput = {
  id: string;
  note: string;
  targetIncrement: number | null;
};

export type EditActivityInput = {
  id: string;
  title: string;
  description: string;
  assignedToId: string;
  assignedToIds?: string[];
  startDate: string;
  dueDate: string;
  status: EditableStatus;
  linkedTargetId?: string;
  targetTitle?: string;
  targetValue?: number;
  targetUnit?: string;
};

/* ------------------------------------------------------------------ */
/* Helpers (private to server module)                                  */
/* ------------------------------------------------------------------ */

class ActionError extends Error {}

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
const parseDay = (s: string) => new Date(`${s}T00:00:00.000Z`);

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

const errMsg = (e: unknown) =>
  e instanceof ActionError
    ? e.message
    : "Something went wrong. Please try again.";

function toUiStatus(dbStatus: string, endDate: Date | null): ActivityStatus {
  if (dbStatus === "COMPLETED" || dbStatus === "VERIFIED") return "Completed";
  const todayUtc = new Date(
    new Date().toISOString().slice(0, 10) + "T00:00:00.000Z"
  );
  if (endDate && endDate < todayUtc) return "Overdue";
  if (dbStatus === "PLANNED") return "Pending";
  return "In Progress";
}

function toEvidence(
  e: {
    id: string;
    title: string;
    fileUrl: string;
    description: string | null;
    location: string | null;
    createdAt: Date;
  },
  signedMap?: Map<string, string>
): EvidenceItem {
  return {
    id: e.id,
    title: e.title,
    url: signedMap?.get(e.fileUrl) ?? e.fileUrl,
    caption: e.description ?? "",
    timestamp: fmtDateTime(e.createdAt),
    location: e.location ?? undefined,
  };
}

function parseDetails(details: string | null): {
  title?: string;
  description?: string;
} {
  if (!details) return {};
  try {
    return JSON.parse(details);
  } catch {
    return { description: details };
  }
}

async function releaseReviewStatus(
  tx: Pick<typeof prisma, "activity" | "activityUpdate">,
  activityId: string
) {
  const waiting = await tx.activityUpdate.count({
    where: { activityId, status: "PENDING" },
  });
  if (waiting === 0) {
    await tx.activity.updateMany({
      where: { id: activityId, status: "PENDING_REVIEW" },
      data: { status: "IN_PROGRESS" },
    });
  }
}

function validateDates(start: string, due: string) {
  if (!start || !due)
    throw new ActionError("Start date and due date are required.");
  if (parseDay(due) < parseDay(start)) {
    throw new ActionError("Due date cannot be before the start date.");
  }
}

function normalizeStaffIds(
  assignedToId: string,
  assignedToIds?: string[]
): string[] {
  const list = (
    assignedToIds && assignedToIds.length > 0
      ? assignedToIds
      : assignedToId
      ? [assignedToId]
      : []
  )
    .map((id) => id.trim())
    .filter(Boolean);
  return [...new Set(list)];
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getActivityPageData(): Promise<
  ActionResult<ActivityPageData>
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

    const [projectRows, targetRows, staffRows, activityRows] = await Promise.all(
      [
        prisma.project.findMany({
          where: { ...projectScope(me), status: { not: "CANCELLED" } },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
        prisma.target.findMany({
          where: { project: projectScope(me), status: { not: "CANCELLED" } },
          select: {
            id: true,
            title: true,
            projectId: true,
            targetValue: true,
            unit: true,
          },
          orderBy: { createdAt: "asc" },
        }),
        prisma.user.findMany({
          where: { role: "STAFF", isActive: true, ...staffScope(me) },
          select: { id: true, name: true, email: true },
          orderBy: { name: "asc" },
        }),
        prisma.activity.findMany({
          where: { project: projectScope(me) },
          orderBy: { createdAt: "desc" },
          include: {
            project: { select: { name: true } },
            assignedTo: { select: { id: true, name: true, email: true } },
            assignments: {
              orderBy: { assignedAt: "asc" },
              include: {
                user: { select: { id: true, name: true, email: true } },
              },
            },
            linkedTarget: {
              select: {
                id: true,
                title: true,
                targetValue: true,
                unit: true,
                updates: {
                  where: { status: { not: "REJECTED" } },
                  select: { status: true, actualValue: true },
                },
              },
            },
            primaryTargets: {
              where: { status: { not: "CANCELLED" } },
              select: {
                id: true,
                title: true,
                targetValue: true,
                unit: true,
                updates: {
                  where: { status: { not: "REJECTED" } },
                  select: { status: true, actualValue: true },
                },
              },
              take: 1,
            },
            evidence: { where: { type: "PHOTO" }, orderBy: { createdAt: "asc" } },
            updates: {
              orderBy: { createdAt: "desc" },
              include: {
                updatedBy: { select: { name: true, email: true } },
                evidence: { orderBy: { createdAt: "asc" } },
              },
            },
            reviews: {
              orderBy: { updatedAt: "desc" },
              include: {
                donor: { select: { name: true, organizationName: true } },
              },
            },
          },
        }),
      ]
    );

    const ids = activityRows.map((a) => a.id);
    const logs =
      ids.length > 0
        ? await prisma.auditLog.findMany({
            where: { module: "ACTIVITY", recordId: { in: ids } },
            orderBy: { createdAt: "desc" },
          })
        : [];
    const logsByActivity = new Map<string, typeof logs>();
    for (const l of logs) {
      if (!l.recordId) continue;
      logsByActivity.set(l.recordId, [
        ...(logsByActivity.get(l.recordId) ?? []),
        l,
      ]);
    }

    const rawEvidenceUrls = activityRows.flatMap((a) => [
      ...a.evidence.map((e) => e.fileUrl),
      ...a.updates.flatMap((u) => u.evidence.map((e) => e.fileUrl)),
    ]);
    const signedMap = await signEvidenceUrlMap(rawEvidenceUrls);

    const activities: ActivityItem[] = activityRows.map((a) => {
      const history: HistoryItem[] = (logsByActivity.get(a.id) ?? []).map(
        (l) => {
          const d = parseDetails(l.details);
          return {
            id: l.id,
            date: fmtDateTime(l.createdAt),
            title: d.title ?? l.action,
            description: d.description ?? "",
          };
        }
      );
      history.push({
        id: `created-${a.id}`,
        date: fmtDate(a.createdAt),
        title: "Activity Created",
        description: `Planned under ${a.project.name}.`,
      });

      const staffMap = new Map<string, StaffOption>();
      for (const asg of a.assignments) {
        staffMap.set(asg.user.id, {
          id: asg.user.id,
          name: asg.user.name ?? asg.user.email,
        });
      }
      if (a.assignedTo && !staffMap.has(a.assignedTo.id)) {
        staffMap.set(a.assignedTo.id, {
          id: a.assignedTo.id,
          name: a.assignedTo.name ?? a.assignedTo.email,
        });
      }
      const assignedStaffList = [...staffMap.values()];
      const assignedStaffIds = assignedStaffList.map((s) => s.id);
      const primaryStaffId = assignedStaffIds[0] ?? "";
      const assignedStaffLabel =
        assignedStaffList.length > 0
          ? assignedStaffList.map((s) => s.name).join(", ")
          : "Unassigned";

      const resolvedTarget = a.linkedTarget ?? a.primaryTargets[0] ?? null;
      const verifiedActual = resolvedTarget
        ? resolvedTarget.updates
            .filter((u) => u.status === "VERIFIED")
            .reduce((sum, u) => sum + Number(u.actualValue), 0)
        : 0;
      const pendingActual = resolvedTarget
        ? resolvedTarget.updates
            .filter((u) => u.status === "PENDING")
            .reduce((sum, u) => sum + Number(u.actualValue), 0)
        : 0;

      return {
        id: a.id,
        code: a.code,
        title: a.title,
        projectId: a.projectId,
        projectName: a.project.name,
        assignedStaffId: primaryStaffId,
        assignedStaffIds,
        assignedStaffList,
        assignedStaff: assignedStaffLabel,
        startDate: a.startDate ? fmtDate(a.startDate) : "Not set",
        dueDate: a.endDate ? fmtDate(a.endDate) : "Not set",
        startIso: a.startDate ? isoDay(a.startDate) : "",
        dueIso: a.endDate ? isoDay(a.endDate) : "",
        linkedTargetId: resolvedTarget?.id ?? null,
        linkedTarget: resolvedTarget?.title ?? "No linked target",
        targetValue: resolvedTarget ? Number(resolvedTarget.targetValue) : 0,
        verifiedActual,
        pendingActual,
        targetUnit: resolvedTarget?.unit ?? "",
        status: toUiStatus(a.status, a.endDate),
        description: a.description ?? "",
        workUpdates: a.updates.map((u) => ({
          id: u.id,
          note: u.description ?? "",
          submittedBy: u.updatedBy.name ?? u.updatedBy.email,
          date: fmtDateTime(u.createdAt),
          status:
            u.status === "PENDING"
              ? ("Pending Review" as const)
              : u.status === "REJECTED"
              ? ("Needs Correction" as const)
              : ("Confirmed" as const),
          targetIncrement: u.targetIncrement
            ? Number(u.targetIncrement)
            : undefined,
          reviewNote:
            u.status === "REJECTED" ? u.reviewNote ?? undefined : undefined,
          photos: u.evidence
            .filter((e) => e.type === "PHOTO")
            .map((e) => toEvidence(e, signedMap)),
          files: u.evidence
            .filter((e) => e.type !== "PHOTO")
            .map((e) => ({
              id: e.id,
              title: e.title,
              url: signedMap.get(e.fileUrl) ?? e.fileUrl,
              fileName: evidenceFileNameFromUrl(e.fileUrl),
            })),
        })),
        pendingUpdates: a.updates.filter((u) => u.status === "PENDING").length,
        evidencePhotos: a.evidence.map((e) => toEvidence(e, signedMap)),
        donorReviews: a.reviews.map((r) => ({
          id: r.id,
          donorName: r.donor.name,
          donorOrg: r.donor.organizationName ?? undefined,
          rating: r.rating,
          comment: r.comment ?? "",
          date: fmtDate(r.updatedAt),
          managerReply: r.managerReply ?? undefined,
          repliedAt: r.repliedAt ? fmtDate(r.repliedAt) : undefined,
        })),
        history,
      };
    });

    return {
      ok: true,
      data: {
        currentUser: { id: me.id, name: me.name ?? me.email },
        projects: projectRows,
        targets: targetRows.map((t) => ({
          id: t.id,
          title: t.title,
          projectId: t.projectId,
          targetValue: Number(t.targetValue),
          unit: t.unit,
        })),
        staff: staffRows.map((s) => ({ id: s.id, name: s.name ?? s.email })),
        activities,
      },
    };
  } catch (e) {
    console.error("getActivityPageData", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */

export async function createActivity(
  input: NewActivityInput
): Promise<ActionResult<{ code: string }>> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return {
        ok: false,
        error: "Only a Project Manager can add activities.",
      };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;

    const title = input.title.trim();
    const staffIds = normalizeStaffIds(input.assignedToId, input.assignedToIds);
    if (!title) return { ok: false, error: "Activity name is required." };
    if (staffIds.length === 0) {
      return { ok: false, error: "Please select at least one staff member." };
    }
    validateDates(input.startDate, input.dueDate);

    const result = await prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: input.projectId, ...projectScope(me) },
        select: { id: true, code: true, name: true, mainTargetId: true },
      });
      if (!project) throw new ActionError("Please choose a project.");

      const staffList = await tx.user.findMany({
        where: {
          id: { in: staffIds },
          role: "STAFF",
          isActive: true,
          ...staffScope(me),
        },
        select: { id: true, name: true, email: true },
      });
      if (staffList.length !== staffIds.length) {
        throw new ActionError(
          "One or more selected staff members do not belong to your organization."
        );
      }

      let existingTarget: { id: string; activityId: string | null } | null = null;
      if (input.linkedTargetId) {
        existingTarget = await tx.target.findFirst({
          where: { id: input.linkedTargetId, projectId: project.id },
          select: { id: true, activityId: true },
        });
        if (!existingTarget) {
          throw new ActionError(
            "The linked target does not belong to this project."
          );
        }
      }

      if (input.newTarget && !(Number(input.newTarget.targetValue) > 0)) {
        throw new ActionError("Target goal must be greater than 0.");
      }

      let n =
        (await tx.activity.count({ where: { projectId: project.id } })) + 1;
      let code = `${project.code}-A${String(n).padStart(2, "0")}`;
      while (
        await tx.activity.findUnique({ where: { code }, select: { id: true } })
      ) {
        n += 1;
        code = `${project.code}-A${String(n).padStart(2, "0")}`;
      }

      const activity = await tx.activity.create({
        data: {
          projectId: project.id,
          createdById: me.id,
          assignedToId: staffIds[0],
          linkedTargetId: existingTarget?.id ?? null,
          code,
          title,
          description:
            input.description.trim() ||
            "Project operational activity configured by Project Manager.",
          startDate: parseDay(input.startDate),
          endDate: parseDay(input.dueDate),
          status: "IN_PROGRESS",
          assignments: {
            createMany: {
              data: staffIds.map((userId) => ({ userId })),
            },
          },
        },
      });

      if (input.newTarget && Number(input.newTarget.targetValue) > 0) {
        let tn =
          (await tx.target.count({ where: { projectId: project.id } })) + 1;
        let tCode = `${project.code}-T${String(tn).padStart(2, "0")}`;
        while (
          await tx.target.findUnique({ where: { code: tCode }, select: { id: true } })
        ) {
          tn += 1;
          tCode = `${project.code}-T${String(tn).padStart(2, "0")}`;
        }

        const tUnit = input.newTarget.unit.trim() || "Beneficiaries";
        const tTitle = input.newTarget.title?.trim() || title;
        const tValue = Number(input.newTarget.targetValue);

        const createdTarget = await tx.target.create({
          data: {
            projectId: project.id,
            activityId: activity.id,
            createdById: me.id,
            assignedToId: staffIds[0],
            code: tCode,
            title: tTitle,
            description: `Target set for activity ${code}: ${title}`,
            level: input.newTarget.level === "Outcome" ? "OUTCOME" : "OUTPUT",
            weight: 0,
            targetValue: tValue,
            unit: tUnit,
            deadline: parseDay(input.dueDate),
          },
          select: { id: true },
        });

        await tx.activity.update({
          where: { id: activity.id },
          data: { linkedTargetId: createdTarget.id },
        });

        if (!project.mainTargetId) {
          await tx.project.update({
            where: { id: project.id },
            data: { mainTargetId: createdTarget.id },
          });
        }
      } else if (existingTarget && !existingTarget.activityId) {
        await tx.target.update({
          where: { id: existingTarget.id },
          data: { activityId: activity.id },
        });
      }

      const staffNames = staffList.map((s) => s.name ?? s.email).join(", ");

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "CREATE_ACTIVITY",
          module: "ACTIVITY",
          recordId: activity.id,
          details: JSON.stringify({
            title: "Activity Created",
            description: `Planned under ${project.name} and assigned to ${staffNames} by Project Manager.`,
          }),
        },
      });

      await tx.notification.createMany({
        data: staffIds.map((userId) => ({
          userId,
          title: "New activity assigned",
          message: `${code}: ${title}`,
          type: "ACTIVITY" as const,
          link: `/staff/activities?code=${code}`,
        })),
      });

      return { code };
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: result };
  } catch (e) {
    console.error("createActivity", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Edit / status                                                       */
/* ------------------------------------------------------------------ */

const DB_STATUS: Record<
  EditableStatus,
  "COMPLETED" | "IN_PROGRESS" | "PLANNED"
> = {
  Completed: "COMPLETED",
  "In Progress": "IN_PROGRESS",
  Pending: "PLANNED",
};

export async function updateActivity(
  input: EditActivityInput
): Promise<ActionResult> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return {
        ok: false,
        error: "Only a Project Manager can edit activities.",
      };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;

    const title = input.title.trim();
    const staffIds = normalizeStaffIds(input.assignedToId, input.assignedToIds);
    if (!title) return { ok: false, error: "Activity name is required." };
    if (staffIds.length === 0) {
      return { ok: false, error: "Please select at least one staff member." };
    }
    validateDates(input.startDate, input.dueDate);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.activity.findFirst({
        where: { id: input.id, project: projectScope(me) },
        select: {
          id: true,
          code: true,
          projectId: true,
          linkedTargetId: true,
          assignedToId: true,
          project: { select: { code: true } },
          assignments: { select: { userId: true } },
        },
      });
      if (!existing) throw new ActionError("Activity not found.");

      const staffList = await tx.user.findMany({
        where: {
          id: { in: staffIds },
          role: "STAFF",
          isActive: true,
          ...staffScope(me),
        },
        select: { id: true },
      });
      if (staffList.length !== staffIds.length) {
        throw new ActionError(
          "One or more selected staff members do not belong to your organization."
        );
      }

      let nextLinkedTargetId = existing.linkedTargetId;
      if (input.targetValue !== undefined && Number(input.targetValue) > 0) {
        const tVal = Number(input.targetValue);
        const tUnit = input.targetUnit?.trim() || "Beneficiaries";
        const tTitle = input.targetTitle?.trim() || title;

        if (existing.linkedTargetId) {
          await tx.target.update({
            where: { id: existing.linkedTargetId },
            data: {
              title: tTitle,
              targetValue: tVal,
              unit: tUnit,
              deadline: parseDay(input.dueDate),
              assignedToId: staffIds[0],
            },
          });
        } else {
          let tn =
            (await tx.target.count({ where: { projectId: existing.projectId } })) + 1;
          let tCode = `${existing.project.code}-T${String(tn).padStart(2, "0")}`;
          while (
            await tx.target.findUnique({ where: { code: tCode }, select: { id: true } })
          ) {
            tn += 1;
            tCode = `${existing.project.code}-T${String(tn).padStart(2, "0")}`;
          }
          const createdTarget = await tx.target.create({
            data: {
              projectId: existing.projectId,
              activityId: existing.id,
              createdById: me.id,
              assignedToId: staffIds[0],
              code: tCode,
              title: tTitle,
              description: `Target set for activity ${existing.code}: ${title}`,
              level: "OUTPUT",
              weight: 0,
              targetValue: tVal,
              unit: tUnit,
              deadline: parseDay(input.dueDate),
            },
            select: { id: true },
          });
          nextLinkedTargetId = createdTarget.id;
        }
      } else if (input.linkedTargetId !== undefined) {
        if (input.linkedTargetId) {
          const valid = await tx.target.findFirst({
            where: { id: input.linkedTargetId, projectId: existing.projectId },
            select: { id: true },
          });
          if (!valid) {
            throw new ActionError("Selected target does not belong to this project.");
          }
          nextLinkedTargetId = valid.id;
        } else {
          nextLinkedTargetId = null;
        }
      }

      await tx.activity.update({
        where: { id: existing.id },
        data: {
          title,
          description: input.description.trim() || null,
          assignedToId: staffIds[0],
          linkedTargetId: nextLinkedTargetId,
          startDate: parseDay(input.startDate),
          endDate: parseDay(input.dueDate),
          status: DB_STATUS[input.status],
        },
      });

      await tx.activityAssignment.deleteMany({
        where: { activityId: existing.id },
      });
      await tx.activityAssignment.createMany({
        data: staffIds.map((userId) => ({ activityId: existing.id, userId })),
      });

      const previousIds = new Set(
        [
          ...(existing.assignedToId ? [existing.assignedToId] : []),
          ...existing.assignments.map((a) => a.userId),
        ].filter(Boolean)
      );
      const newlyAssigned = staffIds.filter((id) => !previousIds.has(id));

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "UPDATE_ACTIVITY",
          module: "ACTIVITY",
          recordId: existing.id,
          details: JSON.stringify({
            title: "Activity Edited",
            description: `Project Manager edited the activity. Status: ${input.status}.`,
          }),
        },
      });

      if (newlyAssigned.length > 0) {
        await tx.notification.createMany({
          data: newlyAssigned.map((userId) => ({
            userId,
            title: "Activity assigned to you",
            message: `${existing.code}: ${title}`,
            type: "ACTIVITY" as const,
            link: `/staff/activities?code=${existing.code}`,
          })),
        });
      }
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: null };
  } catch (e) {
    console.error("updateActivity", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function setActivityStatus(
  activityId: string,
  status: EditableStatus
): Promise<ActionResult> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return {
        ok: false,
        error: "Only a Project Manager can change the status.",
      };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;

    await prisma.$transaction(async (tx) => {
      const changed = await tx.activity.updateMany({
        where: { id: activityId, project: projectScope(me) },
        data: { status: DB_STATUS[status] },
      });
      if (changed.count !== 1) throw new ActionError("Activity not found.");

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "CHANGE_ACTIVITY_STATUS",
          module: "ACTIVITY",
          recordId: activityId,
          details: JSON.stringify({
            title: "Status Changed",
            description: `Project Manager changed the status to ${status}.`,
          }),
        },
      });
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: null };
  } catch (e) {
    console.error("setActivityStatus", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Confirm a staff work update                                         */
/* ------------------------------------------------------------------ */

export async function confirmWorkUpdate(
  updateId: string,
  feedback?: string
): Promise<ActionResult<{ targetTitle: string | null }>> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return {
        ok: false,
        error: "Only a Project Manager can confirm updates.",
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

    const out = await prisma.$transaction(async (tx) => {
      const u = await tx.activityUpdate.findFirst({
        where: { id: updateId, activity: { project: projectScope(me) } },
        include: {
          activity: {
            select: {
              id: true,
              code: true,
              status: true,
              linkedTarget: {
                select: { id: true, title: true, targetValue: true, status: true },
              },
              primaryTargets: {
                where: { status: { not: "CANCELLED" } },
                select: { id: true, title: true, targetValue: true, status: true },
                take: 1,
              },
            },
          },
          evidence: true,
          targetUpdate: {
            include: {
              target: {
                select: { id: true, title: true, targetValue: true, status: true },
              },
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
          "You submitted this update yourself, so another person must confirm it."
        );
      }

      const now = new Date();

      const changed = await tx.activityUpdate.updateMany({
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

      const target =
        u.targetUpdate?.target ??
        u.activity.linkedTarget ??
        u.activity.primaryTargets[0] ??
        null;
      const increment = u.targetIncrement ? Number(u.targetIncrement) : 0;

      let verifiedTargetUpdateId: string | null = u.targetUpdate?.id ?? null;

      if (u.targetUpdate) {
        const tuChanged = await tx.targetUpdate.updateMany({
          where: { id: u.targetUpdate.id, status: "PENDING" },
          data: {
            status: "VERIFIED",
            verifiedById: me.id,
            verifiedAt: now,
            reviewNote: cleanedFeedback,
          },
        });
        if (tuChanged.count !== 1) {
          throw new ActionError("The linked target update was already reviewed.");
        }
      } else if (target && increment > 0) {
        const createdTu = await tx.targetUpdate.create({
          data: {
            targetId: target.id,
            activityId: u.activity.id,
            activityUpdateId: u.id,
            updatedById: u.updatedById,
            verifiedById: me.id,
            verifiedAt: now,
            status: "VERIFIED",
            reviewNote: cleanedFeedback,
            actualValue: increment,
            updateDate: u.updateDate,
            description: `From activity ${u.activity.code}: ${u.description ?? ""}`.trim(),
            evidenceName:
              u.evidence.length > 0
                ? `${u.evidence.length} file(s) from ${u.activity.code}`
                : null,
            evidence: {
              create: u.evidence.map((e) => ({
                title: e.title,
                caption: e.description,
                fileUrl: e.fileUrl,
                fileType: e.type,
                location: e.location,
                takenAt: e.createdAt,
              })),
            },
          },
        });
        verifiedTargetUpdateId = createdTu.id;
      }

      await tx.evidence.updateMany({
        where: {
          OR: [
            { activityUpdateId: u.id },
            ...(verifiedTargetUpdateId
              ? [{ targetUpdateId: verifiedTargetUpdateId }]
              : []),
          ],
        },
        data: {
          status: "VERIFIED",
          verifiedById: me.id,
          verifiedAt: now,
          ...(target ? { targetId: target.id } : {}),
          ...(verifiedTargetUpdateId
            ? { targetUpdateId: verifiedTargetUpdateId }
            : {}),
        },
      });

      await releaseReviewStatus(tx, u.activity.id);

      if (target && (u.targetUpdate || increment > 0)) {
        const sum = await tx.targetUpdate.aggregate({
          where: { targetId: target.id, status: "VERIFIED" },
          _sum: { actualValue: true },
        });
        const total = Number(sum._sum.actualValue ?? 0);
        if (target.status !== "CANCELLED") {
          await tx.target.update({
            where: { id: target.id },
            data: {
              status:
                total >= Number(target.targetValue) ? "ACHIEVED" : "ACTIVE",
            },
          });
        }
      }

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Work update confirmed",
          message: `Your update for ${u.activity.code} was confirmed and published.${
            cleanedFeedback ? ` Feedback: ${cleanedFeedback}` : ""
          }`,
          type: "ACTIVITY",
          link: `/staff/activities?code=${u.activity.code}`,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "CONFIRM_ACTIVITY_UPDATE",
          module: "ACTIVITY",
          recordId: u.activity.id,
          details: JSON.stringify({
            title: "PM Verified & Published Evidence",
            description: target
              ? `Project Manager verified the staff work update. Linked target (${
                  target.title
                }) was updated in Target vs Actual${
                  increment > 0 ? ` by +${increment}` : ""
                }, and ${u.evidence.length} proof file(s) were published to Documents for donor visibility.`
              : `Project Manager verified the staff work update and published ${u.evidence.length} proof file(s) to Documents.`,
          }),
        },
      });

      return { targetTitle: target?.title ?? null };
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("confirmWorkUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Reject a staff work update                                          */
/* ------------------------------------------------------------------ */

export async function rejectWorkUpdate(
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
      const u = await tx.activityUpdate.findFirst({
        where: { id: updateId, activity: { project: projectScope(me) } },
        include: {
          activity: { select: { id: true, code: true } },
          targetUpdate: { select: { id: true } },
        },
      });
      if (!u) throw new ActionError("Update not found.");
      if (u.updatedById === me.id) {
        throw new ActionError(
          "You submitted this update yourself, so another person must review it."
        );
      }

      const now = new Date();
      const changed = await tx.activityUpdate.updateMany({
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

      if (u.targetUpdate) {
        await tx.targetUpdate.updateMany({
          where: { id: u.targetUpdate.id, status: "PENDING" },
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
            { activityUpdateId: u.id },
            ...(u.targetUpdate ? [{ targetUpdateId: u.targetUpdate.id }] : []),
          ],
        },
        data: {
          status: "REJECTED",
          verifiedById: me.id,
          verifiedAt: now,
          reviewNote: cleaned,
        },
      });

      await releaseReviewStatus(tx, u.activity.id);

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Work update needs correction",
          message: `${u.activity.code}: ${cleaned}`,
          type: "ACTIVITY",
          link: `/staff/activities?code=${u.activity.code}&submit=true`,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REJECT_ACTIVITY_UPDATE",
          module: "ACTIVITY",
          recordId: u.activity.id,
          details: JSON.stringify({
            title: "Staff Update Sent Back",
            description: `Project Manager sent a staff work update back for correction. Reason: ${cleaned}`,
          }),
        },
      });
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: null };
  } catch (e) {
    console.error("rejectWorkUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Edit a pending staff work update                                    */
/* ------------------------------------------------------------------ */

export async function editWorkUpdate(
  input: EditWorkUpdateInput
): Promise<ActionResult> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return {
        ok: false,
        error: "Only a Project Manager can edit updates.",
      };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;

    const note = input.note.trim();
    if (!note) return { ok: false, error: "The work note cannot be empty." };
    if (input.targetIncrement !== null && !(input.targetIncrement > 0)) {
      return {
        ok: false,
        error: "The number to add must be greater than 0.",
      };
    }

    await prisma.$transaction(async (tx) => {
      const u = await tx.activityUpdate.findFirst({
        where: { id: input.id, activity: { project: projectScope(me) } },
        include: {
          activity: {
            select: {
              id: true,
              code: true,
              linkedTargetId: true,
              primaryTargets: {
                where: { status: { not: "CANCELLED" } },
                select: { id: true },
                take: 1,
              },
            },
          },
          targetUpdate: { select: { id: true } },
        },
      });
      if (!u) throw new ActionError("Update not found.");
      if (u.status !== "PENDING") {
        throw new ActionError("Only updates waiting for review can be edited.");
      }
      const effectiveTargetId =
        u.activity.linkedTargetId ?? u.activity.primaryTargets[0]?.id ?? null;
      if (input.targetIncrement !== null && !effectiveTargetId) {
        throw new ActionError(
          "This activity has no linked target, so there is no number to add."
        );
      }

      if (input.targetIncrement !== null && effectiveTargetId) {
        const [targetRow, otherUsed] = await Promise.all([
          tx.target.findUnique({
            where: { id: effectiveTargetId },
            select: { targetValue: true, unit: true },
          }),
          tx.targetUpdate.aggregate({
            where: {
              targetId: effectiveTargetId,
              status: { in: ["VERIFIED", "PENDING"] },
              ...(u.targetUpdate ? { id: { not: u.targetUpdate.id } } : {}),
            },
            _sum: { actualValue: true },
          }),
        ]);
        if (targetRow) {
          const targetGoal = Number(targetRow.targetValue);
          const usedOther = Number(otherUsed._sum.actualValue ?? 0);
          if (targetGoal > 0 && usedOther + input.targetIncrement > targetGoal + 1e-6) {
            const left = Math.max(0, targetGoal - usedOther);
            throw new ActionError(
              `Cannot set ${input.targetIncrement} ${targetRow.unit}. Only ${left} ${targetRow.unit} remaining after verified and other pending submissions.`
            );
          }
        }
      }

      const changed = await tx.activityUpdate.updateMany({
        where: { id: u.id, status: "PENDING" },
        data: { description: note, targetIncrement: input.targetIncrement },
      });
      if (changed.count !== 1) {
        throw new ActionError("This update was already reviewed.");
      }

      if (u.targetUpdate) {
        if (input.targetIncrement !== null) {
          await tx.targetUpdate.updateMany({
            where: { id: u.targetUpdate.id, status: "PENDING" },
            data: { actualValue: input.targetIncrement, description: note },
          });
        } else {
          await tx.targetUpdate.deleteMany({
            where: { id: u.targetUpdate.id, status: "PENDING" },
          });
        }
      }

      const before = u.targetIncrement ? Number(u.targetIncrement) : null;

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Your work update was edited",
          message: `The Project Manager edited your update for ${u.activity.code} before review.`,
          type: "ACTIVITY",
          link: `/staff/activities?code=${u.activity.code}`,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "EDIT_ACTIVITY_UPDATE",
          module: "ACTIVITY",
          recordId: u.activity.id,
          details: JSON.stringify({
            title: "Staff Update Edited by PM",
            description: `Number changed from ${before ?? "none"} to ${
              input.targetIncrement ?? "none"
            }.${
              (u.description ?? "") !== note
                ? " The note text was changed."
                : ""
            }`,
          }),
        },
      });
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: null };
  } catch (e) {
    console.error("editWorkUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function replyToDonorReview(
  reviewId: string,
  reply: string
): Promise<ActionResult<{ managerReply: string; repliedAt: string }>> {
  try {
    const auth = await requireManagerUser();
    if (!auth) return { ok: false, error: "You must be signed in." };
    if ("unauthorized" in auth) {
      return { ok: false, error: "Only a Project Manager can reply to donor reviews." };
    }
    if ("noOrg" in auth) {
      return { ok: false, error: "Your account is not linked to an organization." };
    }
    const me = auth.user;

    const cleaned = String(reply ?? "").trim();
    if (!cleaned) return { ok: false, error: "Write a reply before submitting." };
    if (cleaned.length > 1000) {
      return { ok: false, error: "Reply must be 1000 characters or less." };
    }

    const review = await prisma.donorReview.findFirst({
      where: {
        id: reviewId,
        project: projectScope(me),
      },
      select: {
        id: true,
        donorId: true,
        activity: { select: { id: true, code: true, title: true } },
      },
    });
    if (!review) {
      return { ok: false, error: "Donor review not found in your organization." };
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.donorReview.update({
        where: { id: review.id },
        data: {
          managerReply: cleaned,
          repliedAt: now,
          repliedById: me.id,
        },
      });

      const donorUser = await tx.donorUser.findUnique({
        where: { donorId: review.donorId },
        select: { userId: true },
      });
      if (donorUser) {
        await tx.notification.create({
          data: {
            userId: donorUser.userId,
            type: "ACTIVITY",
            title: "Project Manager replied to your review",
            message: `${me.name ?? me.email} replied on ${review.activity.code} (${review.activity.title}): "${cleaned.slice(0, 140)}"`,
            link: "/donor/activity",
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REPLY_DONOR_REVIEW",
          module: "ACTIVITY",
          recordId: review.activity.id,
          details: JSON.stringify({
            title: "Replied to Donor Review",
            description: cleaned.slice(0, 200),
          }),
        },
      });
    });

    revalidatePath("/manager/activities");
    revalidatePath("/donor/activity");
    return {
      ok: true,
      data: { managerReply: cleaned, repliedAt: fmtDate(now) },
    };
  } catch (e) {
    console.error("replyToDonorReview", e);
    return { ok: false, error: errMsg(e) };
  }
}
