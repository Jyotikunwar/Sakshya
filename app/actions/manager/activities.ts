"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma"; // your PrismaClient singleton
import { createClient } from "@/lib/supabase/server"; // your Supabase server client (auth only)

/* ------------------------------------------------------------------ */
/* Types (page.tsx imports these with `import type`)                   */
/* ------------------------------------------------------------------ */

// "Overdue" is worked out from the due date, it is never stored.
export type ActivityStatus = "Completed" | "In Progress" | "Overdue" | "Pending";
export type EditableStatus = "Completed" | "In Progress" | "Pending";

export type WorkUpdate = {
  id: string;
  note: string;
  submittedBy: string;
  date: string;
  status: "Pending Review" | "Confirmed" | "Needs Correction";
  targetIncrement?: number;
  reviewNote?: string; // why it was sent back
  photos: EvidenceItem[]; // photos attached to this update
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

export type ActivityItem = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  projectName: string;
  assignedStaffId: string;
  assignedStaff: string;
  startDate: string; // shown
  dueDate: string; // shown
  startIso: string; // yyyy-mm-dd, for the edit form
  dueIso: string;
  linkedTargetId: string | null;
  linkedTarget: string;
  status: ActivityStatus;
  description: string;
  workUpdates: WorkUpdate[];
  pendingUpdates: number; // staff updates waiting for the Project Manager
  evidencePhotos: EvidenceItem[];
  history: HistoryItem[];
};

export type ProjectOption = { id: string; name: string };
export type TargetOption = { id: string; title: string; projectId: string };
export type StaffOption = { id: string; name: string };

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
  assignedToId: string;
  startDate: string; // yyyy-mm-dd
  dueDate: string; // yyyy-mm-dd
};

export type EditWorkUpdateInput = {
  id: string;
  note: string;
  targetIncrement: number | null; // null = no number to add to the target
};

export type EditActivityInput = {
  id: string;
  title: string;
  description: string;
  assignedToId: string;
  startDate: string;
  dueDate: string;
  status: EditableStatus;
};

/* ------------------------------------------------------------------ */
/* Helpers (not exported, so they stay private to the server)          */
/* ------------------------------------------------------------------ */

const PAGE_PATH = "/manager/activities"; // change to your real route
const TARGET_PAGE_PATH = "/manager/target"; // refreshed after a confirmation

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

async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();
  if (!authUser) return null;

  const user = await prisma.user.findUnique({
    where: { supabaseId: authUser.id },
    select: { id: true, name: true, email: true, role: true, organizationId: true, isActive: true },
  });
  if (!user || !user.isActive) return null;
  return user;
}

type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

const canManage = (u: CurrentUser) => u.role === "PROJECT_MANAGER" || u.role === "SUPER_ADMIN";

const projectScope = (u: CurrentUser) =>
  u.role === "SUPER_ADMIN" ? {} : { organizationId: u.organizationId ?? "__none__" };

const staffScope = (u: CurrentUser) =>
  u.role === "SUPER_ADMIN" ? {} : { organizationId: u.organizationId };

const errMsg = (e: unknown) =>
  e instanceof ActionError ? e.message : "Something went wrong. Please try again.";

function toUiStatus(dbStatus: string, endDate: Date | null): ActivityStatus {
  if (dbStatus === "COMPLETED" || dbStatus === "VERIFIED") return "Completed";
  const todayUtc = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
  if (endDate && endDate < todayUtc) return "Overdue";
  if (dbStatus === "PLANNED") return "Pending";
  return "In Progress"; // IN_PROGRESS, PENDING_REVIEW, REJECTED
}

function toEvidence(e: {
  id: string;
  title: string;
  fileUrl: string;
  description: string | null;
  location: string | null;
  createdAt: Date;
}): EvidenceItem {
  return {
    id: e.id,
    title: e.title,
    url: e.fileUrl,
    caption: e.description ?? "",
    timestamp: fmtDateTime(e.createdAt),
    location: e.location ?? undefined,
  };
}

function parseDetails(details: string | null): { title?: string; description?: string } {
  if (!details) return {};
  try {
    return JSON.parse(details);
  } catch {
    return { description: details };
  }
}

// An activity shows PENDING_REVIEW while staff updates wait. When none are left it goes back to IN_PROGRESS.
async function releaseReviewStatus(
  tx: Pick<typeof prisma, "activity" | "activityUpdate">,
  activityId: string
) {
  const waiting = await tx.activityUpdate.count({ where: { activityId, status: "PENDING" } });
  if (waiting === 0) {
    await tx.activity.updateMany({
      where: { id: activityId, status: "PENDING_REVIEW" },
      data: { status: "IN_PROGRESS" },
    });
  }
}

function validateDates(start: string, due: string) {
  if (!start || !due) throw new ActionError("Start date and due date are required.");
  if (parseDay(due) < parseDay(start)) throw new ActionError("Due date cannot be before the start date.");
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getActivityPageData(): Promise<ActionResult<ActivityPageData>> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can open this page." };

    const [projectRows, targetRows, staffRows, activityRows] = await Promise.all([
      prisma.project.findMany({
        where: { ...projectScope(me), status: { not: "CANCELLED" } },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.target.findMany({
        where: { project: projectScope(me), status: { not: "CANCELLED" } },
        select: { id: true, title: true, projectId: true },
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
          linkedTarget: { select: { id: true, title: true } },
          evidence: { where: { type: "PHOTO" }, orderBy: { createdAt: "asc" } },
          updates: {
            orderBy: { createdAt: "desc" },
            include: {
              updatedBy: { select: { name: true, email: true } },
              evidence: { where: { type: "PHOTO" }, orderBy: { createdAt: "asc" } },
            },
          },
        },
      }),
    ]);

    const ids = activityRows.map((a) => a.id);
    const logs = await prisma.auditLog.findMany({
      where: { module: "ACTIVITY", recordId: { in: ids } },
      orderBy: { createdAt: "desc" },
    });
    const logsByActivity = new Map<string, typeof logs>();
    for (const l of logs) {
      if (!l.recordId) continue;
      logsByActivity.set(l.recordId, [...(logsByActivity.get(l.recordId) ?? []), l]);
    }

    const activities: ActivityItem[] = activityRows.map((a) => {
      const history: HistoryItem[] = (logsByActivity.get(a.id) ?? []).map((l) => {
        const d = parseDetails(l.details);
        return {
          id: l.id,
          date: fmtDateTime(l.createdAt),
          title: d.title ?? l.action,
          description: d.description ?? "",
        };
      });
      // Older activities may have no log yet, so always show when it was created.
      history.push({
        id: `created-${a.id}`,
        date: fmtDate(a.createdAt),
        title: "Activity Created",
        description: `Planned under ${a.project.name}.`,
      });

      return {
        id: a.id,
        code: a.code,
        title: a.title,
        projectId: a.projectId,
        projectName: a.project.name,
        assignedStaffId: a.assignedTo?.id ?? "",
        assignedStaff: a.assignedTo ? a.assignedTo.name ?? a.assignedTo.email : "Unassigned",
        startDate: a.startDate ? fmtDate(a.startDate) : "Not set",
        dueDate: a.endDate ? fmtDate(a.endDate) : "Not set",
        startIso: a.startDate ? isoDay(a.startDate) : "",
        dueIso: a.endDate ? isoDay(a.endDate) : "",
        linkedTargetId: a.linkedTarget?.id ?? null,
        linkedTarget: a.linkedTarget?.title ?? "No linked target",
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
          targetIncrement: u.targetIncrement ? Number(u.targetIncrement) : undefined,
          reviewNote: u.status === "REJECTED" ? u.reviewNote ?? undefined : undefined,
          photos: u.evidence.map(toEvidence),
        })),
        pendingUpdates: a.updates.filter((u) => u.status === "PENDING").length,
        evidencePhotos: a.evidence.map(toEvidence),
        history,
      };
    });

    return {
      ok: true,
      data: {
        currentUser: { id: me.id, name: me.name ?? me.email },
        projects: projectRows,
        targets: targetRows,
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
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can add activities." };

    const title = input.title.trim();
    if (!title) return { ok: false, error: "Activity name is required." };
    if (!input.assignedToId) return { ok: false, error: "Please select an assigned staff member." };
    validateDates(input.startDate, input.dueDate);

    const result = await prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: input.projectId, ...projectScope(me) },
        select: { id: true, code: true, name: true },
      });
      if (!project) throw new ActionError("Please choose a project.");

      const staff = await tx.user.findFirst({
        where: { id: input.assignedToId, role: "STAFF", isActive: true, ...staffScope(me) },
        select: { id: true, name: true, email: true },
      });
      if (!staff) throw new ActionError("Choose a valid staff member.");

      if (input.linkedTargetId) {
        const target = await tx.target.findFirst({
          where: { id: input.linkedTargetId, projectId: project.id },
          select: { id: true },
        });
        if (!target) throw new ActionError("The linked target does not belong to this project.");
      }

      // Next free code for this project, for example NUW-A03
      let n = (await tx.activity.count({ where: { projectId: project.id } })) + 1;
      let code = `${project.code}-A${String(n).padStart(2, "0")}`;
      while (await tx.activity.findUnique({ where: { code }, select: { id: true } })) {
        n += 1;
        code = `${project.code}-A${String(n).padStart(2, "0")}`;
      }

      const activity = await tx.activity.create({
        data: {
          projectId: project.id,
          createdById: me.id,
          assignedToId: staff.id,
          linkedTargetId: input.linkedTargetId || null,
          code,
          title,
          description:
            input.description.trim() || "Project operational activity configured by Project Manager.",
          startDate: parseDay(input.startDate),
          endDate: parseDay(input.dueDate),
          status: "IN_PROGRESS",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "CREATE_ACTIVITY",
          module: "ACTIVITY",
          recordId: activity.id,
          details: JSON.stringify({
            title: "Activity Created",
            description: `Planned under ${project.name} and assigned to ${staff.name ?? staff.email} by Project Manager.`,
          }),
        },
      });

      await tx.notification.create({
        data: {
          userId: staff.id,
          title: "New activity assigned",
          message: `${code}: ${title}`,
          type: "ACTIVITY",
        },
      });

      return { code };
    });

    revalidatePath(PAGE_PATH);
    return { ok: true, data: result };
  } catch (e) {
    console.error("createActivity", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Edit / status                                                       */
/* ------------------------------------------------------------------ */

const DB_STATUS: Record<EditableStatus, "COMPLETED" | "IN_PROGRESS" | "PLANNED"> = {
  Completed: "COMPLETED",
  "In Progress": "IN_PROGRESS",
  Pending: "PLANNED",
};

export async function updateActivity(input: EditActivityInput): Promise<ActionResult> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can edit activities." };

    const title = input.title.trim();
    if (!title) return { ok: false, error: "Activity name is required." };
    validateDates(input.startDate, input.dueDate);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.activity.findFirst({
        where: { id: input.id, project: projectScope(me) },
        select: { id: true, assignedToId: true },
      });
      if (!existing) throw new ActionError("Activity not found.");

      const staff = await tx.user.findFirst({
        where: { id: input.assignedToId, role: "STAFF", isActive: true, ...staffScope(me) },
        select: { id: true },
      });
      if (!staff) throw new ActionError("Choose a valid staff member.");

      await tx.activity.update({
        where: { id: existing.id },
        data: {
          title,
          description: input.description.trim() || null,
          assignedToId: staff.id,
          startDate: parseDay(input.startDate),
          endDate: parseDay(input.dueDate),
          status: DB_STATUS[input.status],
        },
      });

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

      if (existing.assignedToId !== staff.id) {
        await tx.notification.create({
          data: {
            userId: staff.id,
            title: "Activity assigned to you",
            message: title,
            type: "ACTIVITY",
          },
        });
      }
    });

    revalidatePath(PAGE_PATH);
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
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can change the status." };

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

    revalidatePath(PAGE_PATH);
    return { ok: true, data: null };
  } catch (e) {
    console.error("setActivityStatus", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Confirm a staff work update                                         */
/* ------------------------------------------------------------------ */

// One transaction does all of this:
//  1. marks the work update and its evidence as VERIFIED (visible in Documents and to donors)
//  2. adds the reported number to the linked target as an already verified TargetUpdate,
//     so Target vs Actual, the graphs and cost per result include it
//  3. marks the target ACHIEVED when it reaches 100%
//  4. writes the audit log and notifies the staff member
export async function confirmWorkUpdate(
  updateId: string
): Promise<ActionResult<{ targetTitle: string | null }>> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can confirm updates." };

    const out = await prisma.$transaction(async (tx) => {
      const u = await tx.activityUpdate.findFirst({
        where: { id: updateId, activity: { project: projectScope(me) } },
        include: {
          activity: {
            select: {
              id: true,
              code: true,
              status: true,
              linkedTarget: { select: { id: true, title: true, targetValue: true, status: true } },
            },
          },
          evidence: { where: { type: "PHOTO" } },
        },
      });
      if (!u) throw new ActionError("Update not found.");
      if (u.status !== "PENDING") throw new ActionError("This update was already reviewed.");
      if (u.updatedById === me.id) {
        throw new ActionError("You submitted this update yourself, so another person must confirm it.");
      }

      const now = new Date();

      // The status inside `where` stops two people confirming the same update.
      const changed = await tx.activityUpdate.updateMany({
        where: { id: u.id, status: "PENDING" },
        data: { status: "VERIFIED", verifiedById: me.id, verifiedAt: now, reviewNote: null },
      });
      if (changed.count !== 1) throw new ActionError("This update was already reviewed.");

      await tx.evidence.updateMany({
        where: { activityUpdateId: u.id },
        data: { status: "VERIFIED", verifiedById: me.id, verifiedAt: now },
      });

      await releaseReviewStatus(tx, u.activity.id);

      const target = u.activity.linkedTarget;
      const increment = u.targetIncrement ? Number(u.targetIncrement) : 0;

      if (target && increment > 0) {
        await tx.targetUpdate.create({
          data: {
            targetId: target.id,
            updatedById: u.updatedById,
            verifiedById: me.id,
            verifiedAt: now,
            status: "VERIFIED",
            actualValue: increment,
            description: `From activity ${u.activity.code}: ${u.description ?? ""}`.trim(),
            evidenceName: u.evidence.length > 0 ? `${u.evidence.length} photo(s) from ${u.activity.code}` : null,
            evidence: {
              create: u.evidence.map((e) => ({
                title: e.title,
                caption: e.description,
                fileUrl: e.fileUrl,
                location: e.location,
                takenAt: e.createdAt,
              })),
            },
          },
        });

        const sum = await tx.targetUpdate.aggregate({
          where: { targetId: target.id, status: "VERIFIED" },
          _sum: { actualValue: true },
        });
        const total = Number(sum._sum.actualValue ?? 0);
        if (target.status !== "CANCELLED") {
          await tx.target.update({
            where: { id: target.id },
            data: { status: total >= Number(target.targetValue) ? "ACHIEVED" : "ACTIVE" },
          });
        }
      }

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Work update confirmed",
          message: `Your update for ${u.activity.code} was confirmed and published.`,
          type: "ACTIVITY",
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
              ? `Project Manager verified the staff work update. Linked target (${target.title}) was updated in Target vs Actual${
                  increment > 0 ? ` by +${increment}` : ""
                }, and ${u.evidence.length} proof photo(s) were published to Documents for donor visibility.`
              : `Project Manager verified the staff work update and published ${u.evidence.length} proof photo(s) to Documents.`,
          }),
        },
      });

      return { targetTitle: target?.title ?? null };
    });

    revalidatePath(PAGE_PATH);
    revalidatePath(TARGET_PAGE_PATH);
    return { ok: true, data: out };
  } catch (e) {
    console.error("confirmWorkUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Reject a staff work update                                          */
/* ------------------------------------------------------------------ */

export async function rejectWorkUpdate(updateId: string, reason: string): Promise<ActionResult> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can reject updates." };

    const cleaned = reason.trim();
    if (!cleaned) {
      return { ok: false, error: "A reason is required so the staff member knows what to fix." };
    }

    await prisma.$transaction(async (tx) => {
      const u = await tx.activityUpdate.findFirst({
        where: { id: updateId, activity: { project: projectScope(me) } },
        include: { activity: { select: { id: true, code: true } } },
      });
      if (!u) throw new ActionError("Update not found.");

      const now = new Date();
      const changed = await tx.activityUpdate.updateMany({
        where: { id: u.id, status: "PENDING" },
        data: { status: "REJECTED", verifiedById: me.id, verifiedAt: now, reviewNote: cleaned },
      });
      if (changed.count !== 1) throw new ActionError("This update was already reviewed.");

      await tx.evidence.updateMany({
        where: { activityUpdateId: u.id },
        data: { status: "REJECTED", verifiedById: me.id, verifiedAt: now, reviewNote: cleaned },
      });

      await releaseReviewStatus(tx, u.activity.id);

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Work update needs correction",
          message: `${u.activity.code}: ${cleaned}`,
          type: "ACTIVITY",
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

    revalidatePath(PAGE_PATH);
    return { ok: true, data: null };
  } catch (e) {
    console.error("rejectWorkUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Edit a pending staff work update                                    */
/* ------------------------------------------------------------------ */

// The Project Manager can fix the note or the number before confirming.
// The old and new values go into the audit log and the staff member is told.
export async function editWorkUpdate(input: EditWorkUpdateInput): Promise<ActionResult> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can edit updates." };

    const note = input.note.trim();
    if (!note) return { ok: false, error: "The work note cannot be empty." };
    if (input.targetIncrement !== null && !(input.targetIncrement > 0)) {
      return { ok: false, error: "The number to add must be greater than 0." };
    }

    await prisma.$transaction(async (tx) => {
      const u = await tx.activityUpdate.findFirst({
        where: { id: input.id, activity: { project: projectScope(me) } },
        include: { activity: { select: { id: true, code: true, linkedTargetId: true } } },
      });
      if (!u) throw new ActionError("Update not found.");
      if (u.status !== "PENDING") throw new ActionError("Only updates waiting for review can be edited.");
      if (input.targetIncrement !== null && !u.activity.linkedTargetId) {
        throw new ActionError("This activity has no linked target, so there is no number to add.");
      }

      const changed = await tx.activityUpdate.updateMany({
        where: { id: u.id, status: "PENDING" },
        data: { description: note, targetIncrement: input.targetIncrement },
      });
      if (changed.count !== 1) throw new ActionError("This update was already reviewed.");

      const before = u.targetIncrement ? Number(u.targetIncrement) : null;

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Your work update was edited",
          message: `The Project Manager edited your update for ${u.activity.code} before review.`,
          type: "ACTIVITY",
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
            description: `Number changed from ${before ?? "none"} to ${input.targetIncrement ?? "none"}.${
              (u.description ?? "") !== note ? " The note text was changed." : ""
            }`,
          }),
        },
      });
    });

    revalidatePath(PAGE_PATH);
    return { ok: true, data: null };
  } catch (e) {
    console.error("editWorkUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}