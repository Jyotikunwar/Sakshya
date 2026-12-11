"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma"; // your PrismaClient singleton
import { createClient } from "@/lib/supabase/server"; // your Supabase server client (auth only)

/* ------------------------------------------------------------------ */
/* Types (page.tsx imports these with `import type`)                   */
/* ------------------------------------------------------------------ */

export type TargetStatus = "In progress" | "Achieved";
export type ShownStatus = "In progress" | "Pending Review" | "Achieved";
export type TargetLevel = "Output" | "Outcome";

export type EvidencePhoto = {
  id: string;
  title: string;
  url: string;
  caption: string;
  timestamp: string;
  location?: string;
};

export type StaffUpdate = {
  id: string;
  targetId: string;
  staffId: string;
  indicatorTitle: string;
  staffName: string;
  projectName: string;
  submittedActual: number;
  unit: string;
  evidenceName: string;
  evidencePhotos: EvidencePhoto[];
  submittedDate: string;
  status: "Pending Review" | "Needs Correction";
  rejectionReason?: string;
};

export type TargetItem = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  level: TargetLevel;
  weight: number;
  target: number;
  actual: number; // sum of VERIFIED updates only
  unit: string;
  status: TargetStatus;
  deadline: string;
  assignedStaff: string;
  description: string;
  evidencePhotos?: EvidencePhoto[];
};

export type ProjectInfo = {
  id: string;
  name: string;
  sector: string;
  spent: number; // sum of APPROVED expenses
  mainTargetId: string | null;
  start: string; // yyyy-mm-dd
  end: string; // yyyy-mm-dd
};

export type StaffMember = { id: string; name: string };

export type TargetPageData = {
  currentUser: { id: string; name: string };
  projects: ProjectInfo[];
  staff: StaffMember[];
  targets: TargetItem[];
  staffUpdates: StaffUpdate[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type NewTargetInput = {
  projectId: string;
  title: string;
  level: TargetLevel;
  weight: number;
  targetValue: number;
  unit: string;
  assignedToId: string;
  deadline: string; // yyyy-mm-dd
};

/* ------------------------------------------------------------------ */
/* Helpers (not exported, so they stay private to the server)          */
/* ------------------------------------------------------------------ */

const PAGE_PATH = "/manager/target-vs-actual"; // change to your real route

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

// A manager only sees projects of their own organization (super admin sees all).
const projectScope = (u: CurrentUser) =>
  u.role === "SUPER_ADMIN" ? {} : { organizationId: u.organizationId ?? "__none__" };

function toPhoto(e: {
  id: string;
  title: string;
  fileUrl: string;
  caption: string | null;
  location: string | null;
  takenAt: Date | null;
  createdAt: Date;
}): EvidencePhoto {
  return {
    id: e.id,
    title: e.title,
    url: e.fileUrl,
    caption: e.caption ?? "",
    timestamp: fmtDateTime(e.takenAt ?? e.createdAt),
    location: e.location ?? undefined,
  };
}

const errMsg = (e: unknown) =>
  e instanceof ActionError ? e.message : "Something went wrong. Please try again.";

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getTargetPageData(): Promise<ActionResult<TargetPageData>> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can open this page." };

    const projectRows = await prisma.project.findMany({
      where: { ...projectScope(me), status: { not: "CANCELLED" } },
      orderBy: { createdAt: "asc" },
      include: {
        targets: {
          where: { status: { not: "CANCELLED" } },
          orderBy: { createdAt: "asc" },
          include: {
            assignedTo: { select: { name: true } },
            updates: {
              orderBy: { createdAt: "desc" },
              include: {
                updatedBy: { select: { id: true, name: true, email: true } },
                evidence: true,
              },
            },
          },
        },
      },
    });

    const projectIds = projectRows.map((p) => p.id);

    const spentRows = await prisma.expense.groupBy({
      by: ["projectId"],
      where: { projectId: { in: projectIds }, status: "APPROVED" },
      _sum: { amount: true },
    });
    const spentByProject = new Map(spentRows.map((r) => [r.projectId, Number(r._sum.amount ?? 0)]));

    const staffRows = await prisma.user.findMany({
      where: {
        role: "STAFF",
        isActive: true,
        ...(me.role === "SUPER_ADMIN" ? {} : { organizationId: me.organizationId }),
      },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    });

    const projects: ProjectInfo[] = projectRows.map((p) => ({
      id: p.id,
      name: p.name,
      sector: SECTOR_LABEL[p.sector] ?? "Development",
      spent: spentByProject.get(p.id) ?? 0,
      mainTargetId: p.mainTargetId,
      start: isoDay(p.startDate),
      end: isoDay(p.endDate),
    }));

    const targets: TargetItem[] = [];
    const staffUpdates: StaffUpdate[] = [];

    for (const p of projectRows) {
      for (const t of p.targets) {
        const verified = t.updates.filter((u) => u.status === "VERIFIED");
        const actual = verified.reduce((s, u) => s + Number(u.actualValue), 0);
        const photos = verified.flatMap((u) => u.evidence.map(toPhoto));

        targets.push({
          id: t.id,
          code: t.code,
          title: t.title,
          projectName: p.name,
          level: t.level === "OUTCOME" ? "Outcome" : "Output",
          weight: t.weight,
          target: Number(t.targetValue),
          actual,
          unit: t.unit,
          status: t.status === "ACHIEVED" ? "Achieved" : "In progress",
          deadline: t.deadline ? fmtDate(t.deadline) : "No deadline",
          assignedStaff: t.assignedTo?.name ?? "Unassigned",
          description: t.description ?? "",
          evidencePhotos: photos.length > 0 ? photos : undefined,
        });

        for (const u of t.updates) {
          if (u.status === "VERIFIED") continue;

          // A rejected update disappears once the same person sent a newer one.
          if (
            u.status === "REJECTED" &&
            t.updates.some(
              (o) => o.updatedById === u.updatedById && o.createdAt > u.createdAt && o.status !== "REJECTED"
            )
          ) {
            continue;
          }

          staffUpdates.push({
            id: u.id,
            targetId: t.id,
            staffId: u.updatedById,
            indicatorTitle: t.title,
            staffName: u.updatedBy.name ?? u.updatedBy.email,
            projectName: p.name,
            submittedActual: Number(u.actualValue),
            unit: t.unit,
            evidenceName: u.evidenceName ?? (u.evidence.length > 0 ? `${u.evidence.length} file(s)` : "No evidence"),
            evidencePhotos: u.evidence.map(toPhoto),
            submittedDate: fmtDateTime(u.createdAt),
            status: u.status === "PENDING" ? "Pending Review" : "Needs Correction",
            rejectionReason: u.reviewNote ?? undefined,
          });
        }
      }
    }

    return {
      ok: true,
      data: {
        currentUser: { id: me.id, name: me.name ?? me.email },
        projects,
        staff: staffRows.map((s) => ({ id: s.id, name: s.name ?? s.email })),
        targets,
        staffUpdates,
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
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can add targets." };

    const title = input.title.trim();
    if (!title) return { ok: false, error: "Target title is required." };
    if (!(input.targetValue > 0)) return { ok: false, error: "Target value must be greater than 0." };
    if (!Number.isInteger(input.weight) || input.weight < 1 || input.weight > 100) {
      return { ok: false, error: "Weight must be a whole number from 1 to 100." };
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
          ...(me.role === "SUPER_ADMIN" ? {} : { organizationId: me.organizationId }),
        },
        select: { id: true },
      });
      if (!staff) throw new ActionError("Choose a valid staff member.");

      const used = await tx.target.aggregate({
        where: { projectId: project.id, status: { not: "CANCELLED" } },
        _sum: { weight: true },
      });
      const usedWeight = used._sum.weight ?? 0;
      if (input.weight > 100 - usedWeight) {
        throw new ActionError(
          `Weights in this project add up to ${usedWeight}% already. Only ${Math.max(0, 100 - usedWeight)}% is left, so this weight is too high.`
        );
      }

      const count = await tx.target.count({ where: { projectId: project.id } });
      const code = `${project.code}-T${String(count + 1).padStart(2, "0")}`;

      const target = await tx.target.create({
        data: {
          projectId: project.id,
          createdById: me.id,
          assignedToId: staff.id,
          code,
          title,
          description: "Planned target added by the Project Manager.",
          level: input.level === "Outcome" ? "OUTCOME" : "OUTPUT",
          weight: input.weight,
          targetValue: input.targetValue,
          unit: input.unit.trim() || "units",
          deadline: new Date(`${input.deadline}T00:00:00.000Z`),
        },
      });

      // The first target of a project is used for cost per result until changed.
      if (!project.mainTargetId) {
        await tx.project.update({ where: { id: project.id }, data: { mainTargetId: target.id } });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "CREATE_TARGET",
          module: "TARGET",
          recordId: target.id,
          details: JSON.stringify({ code, title, weight: input.weight, level: input.level }),
        },
      });

      return { code, title };
    });

    revalidatePath(PAGE_PATH);
    return { ok: true, data: created };
  } catch (e) {
    console.error("createTarget", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Approve / reject                                                    */
/* ------------------------------------------------------------------ */

export async function approveUpdate(updateId: string): Promise<ActionResult> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can approve updates." };

    await prisma.$transaction(async (tx) => {
      const u = await tx.targetUpdate.findFirst({
        where: { id: updateId, target: { project: projectScope(me) } },
        include: { target: { select: { id: true, title: true, targetValue: true, status: true } } },
      });
      if (!u) throw new ActionError("Update not found.");
      if (u.status !== "PENDING") throw new ActionError("This update was already reviewed.");
      if (u.updatedById === me.id) {
        throw new ActionError("You submitted this update yourself, so another person must approve it.");
      }

      // updateMany with the status in `where` stops two people approving the same update.
      const changed = await tx.targetUpdate.updateMany({
        where: { id: u.id, status: "PENDING" },
        data: { status: "VERIFIED", verifiedById: me.id, verifiedAt: new Date(), reviewNote: null },
      });
      if (changed.count !== 1) throw new ActionError("This update was already reviewed.");

      const sum = await tx.targetUpdate.aggregate({
        where: { targetId: u.targetId, status: "VERIFIED" },
        _sum: { actualValue: true },
      });
      const total = Number(sum._sum.actualValue ?? 0);

      if (u.target.status !== "CANCELLED") {
        await tx.target.update({
          where: { id: u.targetId },
          data: { status: total >= Number(u.target.targetValue) ? "ACHIEVED" : "ACTIVE" },
        });
      }

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Update approved",
          message: `Your update for "${u.target.title}" (+${Number(u.actualValue)}) was approved.`,
          type: "TARGET",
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
          }),
        },
      });
    });

    revalidatePath(PAGE_PATH);
    return { ok: true, data: null };
  } catch (e) {
    console.error("approveUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function rejectUpdate(updateId: string, reason: string): Promise<ActionResult> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can reject updates." };

    const cleaned = reason.trim();
    if (!cleaned) {
      return { ok: false, error: "A reason is required so the staff member knows what to fix." };
    }

    await prisma.$transaction(async (tx) => {
      const u = await tx.targetUpdate.findFirst({
        where: { id: updateId, target: { project: projectScope(me) } },
        include: { target: { select: { title: true } } },
      });
      if (!u) throw new ActionError("Update not found.");

      const changed = await tx.targetUpdate.updateMany({
        where: { id: u.id, status: "PENDING" },
        data: { status: "REJECTED", verifiedById: me.id, verifiedAt: new Date(), reviewNote: cleaned },
      });
      if (changed.count !== 1) throw new ActionError("This update was already reviewed.");

      await tx.notification.create({
        data: {
          userId: u.updatedById,
          title: "Update needs correction",
          message: `Your update for "${u.target.title}" was sent back: ${cleaned}`,
          type: "TARGET",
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

    revalidatePath(PAGE_PATH);
    return { ok: true, data: null };
  } catch (e) {
    console.error("rejectUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}