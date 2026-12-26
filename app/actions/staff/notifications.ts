"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import { daysUntilInNepal } from "@/lib/metrics";
import type { NotificationType } from "@/app/generated/prisma/client";

/* ------------------------------------------------------------------ */
/* Types (the notifications page imports these with `import type`)     */
/* ------------------------------------------------------------------ */

export type StaffNotificationKind =
  | "task"
  | "correction"
  | "approval"
  | "deadline"
  | "system";

export type StaffNotificationItem = {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: StaffNotificationKind;
  activityCode?: string;
  activityTitle?: string;
  projectName?: string;
  correctionInstructions?: string;
  dueDate?: string;
  daysRemaining?: number;
  actionUrl?: string;
};

export type StaffNotificationsCounts = {
  total: number;
  unread: number;
  correction: number;
  deadline: number;
  approval: number;
  task: number;
};

export type StaffNotificationsList = {
  staffName: string;
  notifications: StaffNotificationItem[];
  counts: StaffNotificationsCounts;
};

export type StaffNotificationsResult =
  | { ok: true; data: StaffNotificationsList }
  | { ok: false; error: string };

type StaffSession = { userId: string; organizationId: string; name: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function kindOf(
  type: NotificationType,
  title: string,
  message: string
): StaffNotificationKind {
  const text = `${title} ${message}`;
  if (/correction|sent back|rejected|needs fix/i.test(text)) return "correction";
  if (type === "APPROVAL" || /approved|confirmed/i.test(text)) return "approval";
  if (type === "SYSTEM" || type === "OTHER") return "system";
  if (type === "PROJECT") return "deadline";
  return "task";
}

function codeFromLink(link: string | null): string | undefined {
  if (!link) return undefined;
  const match = link.match(/[?&]code=([^&]+)/);
  if (!match) return undefined;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

async function requireStaff(): Promise<
  { ok: true; staff: StaffSession } | { ok: false; error: string }
> {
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
  return {
    ok: true,
    staff: {
      userId: me.id,
      organizationId: me.organizationId,
      name: me.name?.trim() || me.email.split("@")[0],
    },
  };
}

async function loadList(staff: StaffSession): Promise<StaffNotificationsList> {
  const mineFilter = {
    OR: [
      { assignedToId: staff.userId },
      { assignments: { some: { userId: staff.userId } } },
    ],
  };

  const [rows, assignedActivities, assignedTargets] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: staff.userId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        message: true,
        type: true,
        link: true,
        isRead: true,
        createdAt: true,
      },
    }),
    prisma.activity.findMany({
      where: {
        status: { notIn: ["COMPLETED", "VERIFIED"] },
        endDate: { not: null },
        project: {
          organizationId: staff.organizationId,
          status: { not: "CANCELLED" },
        },
        ...mineFilter,
      },
      select: {
        id: true,
        code: true,
        title: true,
        endDate: true,
        project: { select: { name: true } },
      },
    }),
    prisma.target.findMany({
      where: {
        status: { notIn: ["ACHIEVED", "CANCELLED"] },
        deadline: { not: null },
        project: {
          organizationId: staff.organizationId,
          status: { not: "CANCELLED" },
        },
        OR: [
          { assignedToId: staff.userId },
          { activity: mineFilter },
          { activities: { some: mineFilter } },
        ],
      },
      select: {
        id: true,
        code: true,
        title: true,
        deadline: true,
        project: { select: { name: true } },
      },
    }),
  ]);

  const now = new Date();
  const deadlineAlerts: StaffNotificationItem[] = [];

  for (const act of assignedActivities) {
    if (!act.endDate) continue;
    const daysRemaining = daysUntilInNepal(act.endDate, now);
    if (daysRemaining > 7) continue;
    const prefix =
      daysRemaining < 0
        ? "Overdue activity"
        : daysRemaining === 0
        ? "Due today"
        : `Due in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}`;
    deadlineAlerts.push({
      id: `deadline-act-${act.id}`,
      title: `${prefix}: ${act.title}`,
      message:
        daysRemaining < 0
          ? `${act.code} passed its deadline on ${fmtDate(act.endDate)}. Submit field progress or update your Project Manager.`
          : daysRemaining === 0
          ? `${act.code} is due today (${fmtDate(act.endDate)} Nepal time). Please submit your field update and evidence.`
          : `${act.code} is due on ${fmtDate(act.endDate)}. Prepare and submit your progress update.`,
      timestamp: daysRemaining === 0 ? "Due today" : fmtDate(act.endDate),
      read: false,
      type: "deadline",
      activityCode: act.code,
      activityTitle: act.title,
      projectName: act.project.name,
      dueDate: fmtDate(act.endDate),
      daysRemaining,
      actionUrl: `/staff/activities?code=${act.code}&submit=true`,
    });
  }

  for (const tgt of assignedTargets) {
    if (!tgt.deadline) continue;
    const daysRemaining = daysUntilInNepal(tgt.deadline, now);
    if (daysRemaining > 7) continue;
    const prefix =
      daysRemaining < 0
        ? "Overdue target"
        : daysRemaining === 0
        ? "Target due today"
        : `Target due in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}`;
    deadlineAlerts.push({
      id: `deadline-tgt-${tgt.id}`,
      title: `${prefix}: ${tgt.title}`,
      message:
        daysRemaining < 0
          ? `${tgt.code} target deadline (${fmtDate(tgt.deadline)}) has passed.`
          : daysRemaining === 0
          ? `${tgt.code} target deadline is today (${fmtDate(tgt.deadline)} Nepal time).`
          : `${tgt.code} target deadline is ${fmtDate(tgt.deadline)}.`,
      timestamp: daysRemaining === 0 ? "Due today" : fmtDate(tgt.deadline),
      read: false,
      type: "deadline",
      activityCode: tgt.code,
      activityTitle: tgt.title,
      projectName: tgt.project.name,
      dueDate: fmtDate(tgt.deadline),
      daysRemaining,
      actionUrl: `/staff/activities`,
    });
  }

  deadlineAlerts.sort(
    (a, b) => (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999)
  );

  const storedNotifications: StaffNotificationItem[] = rows.map((n) => {
    const type = kindOf(n.type, n.title, n.message);
    return {
      id: n.id,
      title: n.title,
      message: n.message,
      timestamp: timeAgo(n.createdAt, now),
      read: n.isRead,
      type,
      activityCode: codeFromLink(n.link),
      projectName: undefined,
      correctionInstructions:
        type === "correction" && n.message.trim() ? n.message : undefined,
      dueDate: undefined,
      daysRemaining: undefined,
      actionUrl: n.link && n.link.startsWith("/") ? n.link : undefined,
    };
  });

  const notifications = [...deadlineAlerts, ...storedNotifications];

  const counts: StaffNotificationsCounts = {
    total: notifications.length,
    unread: notifications.filter((n) => !n.read).length,
    correction: notifications.filter((n) => n.type === "correction").length,
    deadline: notifications.filter((n) => n.type === "deadline").length,
    approval: notifications.filter((n) => n.type === "approval").length,
    task: notifications.filter((n) => n.type === "task").length,
  };

  return { staffName: staff.name, notifications, counts };
}

/* ------------------------------------------------------------------ */
/* Read + write                                                        */
/* ------------------------------------------------------------------ */

export async function getStaffNotifications(): Promise<StaffNotificationsResult> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return { ok: false, error: auth.error };
    return { ok: true, data: await loadList(auth.staff) };
  } catch (e) {
    console.error("getStaffNotifications", e);
    return {
      ok: false,
      error: "Your notifications could not be loaded. Please refresh the page.",
    };
  }
}

export async function setStaffNotificationRead(
  id: string,
  read: boolean
): Promise<StaffNotificationsResult> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return { ok: false, error: auth.error };
    if (!id) return { ok: false, error: "Notification id is required." };
    if (id.startsWith("deadline-")) {
      return { ok: true, data: await loadList(auth.staff) };
    }

    const result = await prisma.notification.updateMany({
      where: { id, userId: auth.staff.userId },
      data: { isRead: read },
    });
    if (result.count === 0) {
      return { ok: false, error: "This notification was not found." };
    }

    revalidatePath("/staff/notifications");
    return { ok: true, data: await loadList(auth.staff) };
  } catch (e) {
    console.error("setStaffNotificationRead", e);
    return { ok: false, error: "The notification could not be updated." };
  }
}

export async function markAllStaffNotificationsRead(): Promise<StaffNotificationsResult> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return { ok: false, error: auth.error };

    await prisma.notification.updateMany({
      where: { userId: auth.staff.userId, isRead: false },
      data: { isRead: true },
    });

    revalidatePath("/staff/notifications");
    return { ok: true, data: await loadList(auth.staff) };
  } catch (e) {
    console.error("markAllStaffNotificationsRead", e);
    return { ok: false, error: "The notifications could not be updated." };
  }
}

export async function deleteStaffNotification(
  id: string
): Promise<StaffNotificationsResult> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return { ok: false, error: auth.error };
    if (!id) return { ok: false, error: "Notification id is required." };
    if (id.startsWith("deadline-")) {
      return { ok: true, data: await loadList(auth.staff) };
    }

    const result = await prisma.notification.deleteMany({
      where: { id, userId: auth.staff.userId },
    });
    if (result.count === 0) {
      return { ok: false, error: "This notification was not found." };
    }

    revalidatePath("/staff/notifications");
    return { ok: true, data: await loadList(auth.staff) };
  } catch (e) {
    console.error("deleteStaffNotification", e);
    return { ok: false, error: "The notification could not be deleted." };
  }
}
