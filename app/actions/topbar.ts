"use server";

import { prisma } from "@/lib/prisma";
import { syncAndGetAppUser } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import type { AppUserRole } from "@/lib/auth-routes";

export type TopBarNotice = {
  id: string;
  text: string;
  time: string;
  read: boolean;
  link?: string | null;
  type?: "approval" | "activity" | "budget" | "system";
};

export type TopBarUser = {
  id: string;
  name: string;
  email: string;
  role: AppUserRole;
  roleLabel: string;
  initials: string;
  avatarUrl: string | null;
  organizationName: string | null;
  settingsHref: string;
  notificationsHref: string;
};

export type TopBarState = {
  user: TopBarUser;
  notices: TopBarNotice[];
};

const ROLE_LABELS: Record<AppUserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  PROJECT_MANAGER: "Project Manager",
  FINANCE_MANAGER: "Finance Manager",
  FINANCE_OFFICER: "Finance Officer",
  STAFF: "Field Staff",
  DONOR: "Donor",
};

const SETTINGS_HREF: Record<AppUserRole, string> = {
  SUPER_ADMIN: "/admin/users",
  PROJECT_MANAGER: "/manager/settings",
  FINANCE_MANAGER: "/finance/settings",
  FINANCE_OFFICER: "/finance/settings",
  STAFF: "/staff/settings",
  DONOR: "/donor/settings",
};

const NOTIFICATIONS_HREF: Record<AppUserRole, string> = {
  SUPER_ADMIN: "/admin/activity-log",
  PROJECT_MANAGER: "/manager/approvals",
  FINANCE_MANAGER: "/finance/expenses",
  FINANCE_OFFICER: "/finance/expenses",
  STAFF: "/staff/notifications",
  DONOR: "/donor/confirmations",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function mapNoticeKind(type: string): TopBarNotice["type"] {
  if (type === "APPROVAL") return "approval";
  if (type === "ALERT" || type === "FUNDING" || type === "EXPENSE") return "budget";
  if (type === "REMINDER") return "activity";
  return "system";
}

export async function getMyTopBarState(): Promise<TopBarState | null> {
  const { user, accessError } = await syncAndGetAppUser();
  if (!user || accessError) return null;

  const [dbNotifications, donorAccount, org] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 12,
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
    user.role === "DONOR"
      ? prisma.donorUser.findUnique({
          where: { userId: user.id },
          select: {
            donor: { select: { name: true, organizationName: true } },
          },
        })
      : Promise.resolve(null),
    user.organizationId
      ? prisma.organization.findUnique({
          where: { id: user.organizationId },
          select: { name: true },
        })
      : Promise.resolve(null),
  ]);

  const displayName =
    user.name?.trim() || user.email.split("@")[0] || ROLE_LABELS[user.role];
  const now = new Date();

  const organizationName =
    donorAccount?.donor?.organizationName ??
    donorAccount?.donor?.name ??
    org?.name ??
    null;

  return {
    user: {
      id: user.id,
      name: displayName,
      email: user.email,
      role: user.role,
      roleLabel: ROLE_LABELS[user.role],
      initials: getInitials(displayName),
      avatarUrl: user.image,
      organizationName,
      settingsHref: SETTINGS_HREF[user.role],
      notificationsHref: NOTIFICATIONS_HREF[user.role],
    },
    notices: dbNotifications.map((n) => ({
      id: n.id,
      text: n.message ? `${n.title}: ${n.message}` : n.title,
      time: timeAgo(n.createdAt, now),
      read: n.isRead,
      link: n.link,
      type: mapNoticeKind(n.type),
    })),
  };
}

export async function markAllMyNotificationsReadAction(): Promise<{ ok: boolean }> {
  const { user, accessError } = await syncAndGetAppUser();
  if (!user || accessError) return { ok: false };

  await prisma.notification.updateMany({
    where: { userId: user.id, isRead: false },
    data: { isRead: true },
  });

  return { ok: true };
}

export async function markMyNotificationReadAction(
  id: string
): Promise<{ ok: boolean }> {
  const { user, accessError } = await syncAndGetAppUser();
  if (!user || accessError || !id) return { ok: false };

  await prisma.notification.updateMany({
    where: { id, userId: user.id },
    data: { isRead: true },
  });

  return { ok: true };
}
