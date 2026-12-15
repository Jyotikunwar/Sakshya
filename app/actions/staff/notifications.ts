"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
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

type StaffSession = { userId: string; name: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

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
      name: me.name?.trim() || me.email.split("@")[0],
    },
  };
}

async function loadList(staff: StaffSession): Promise<StaffNotificationsList> {
  const rows = await prisma.notification.findMany({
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
  });

  const now = new Date();
  const notifications: StaffNotificationItem[] = rows.map((n) => {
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
