"use server";

import { prisma } from "@/lib/prisma";
import { syncAndGetAppUser } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import type { AppUserRole } from "@/lib/auth-routes";

export type TopBarNotice = {
  id: string;
  title: string;
  message: string;
  text: string;
  time: string;
  read: boolean;
  link?: string | null;
  type?: "approval" | "activity" | "budget" | "system";
};

export type TopBarSearchItem = {
  label: string;
  sub?: string;
  href: string;
};

export type TopBarOrganizationSearch = {
  id: string;
  name: string;
  reg?: string;
  province?: string;
  status: "approved" | "pending" | "suspended" | "rejected";
  type: string;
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
  location: string | null;
  settingsHref: string;
  notificationsHref: string;
};

export type TopBarState = {
  user: TopBarUser;
  notices: TopBarNotice[];
  searchItems: TopBarSearchItem[];
  organizations: TopBarOrganizationSearch[];
};

export type PortalSidebarState = {
  role: AppUserRole;
  organizationName: string | null;
  pendingOrganizations: number;
  pendingTargetReviews: number;
  pendingExpenses: number;
  disputedFunding: number;
  rejectedExpenses: number;
  needsCorrection: number;
  unreadNotifications: number;
  pendingConfirmations: number;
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
  if (type === "REMINDER" || type === "ACTIVITY" || type === "TARGET" || type === "PROJECT") {
    return "activity";
  }
  return "system";
}

function orgStatusToUi(
  status: string
): TopBarOrganizationSearch["status"] {
  if (status === "PENDING") return "pending";
  if (status === "SUSPENDED") return "suspended";
  if (status === "REJECTED") return "rejected";
  return "approved";
}

export async function getMyTopBarState(): Promise<TopBarState | null> {
  try {
    const { user, accessError } = await syncAndGetAppUser();
    if (!user || accessError) return null;

    const [dbNotifications, userRecord, donorAccount, org] = await Promise.all([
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
      prisma.user.findUnique({
        where: { id: user.id },
        select: { location: true, jobTitle: true },
      }),
      user.role === "DONOR"
        ? prisma.donorUser.findUnique({
            where: { userId: user.id },
            select: {
              donorId: true,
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

    let searchItems: TopBarSearchItem[] = [];
    let organizations: TopBarOrganizationSearch[] = [];

    if (user.role === "SUPER_ADMIN") {
      const orgRows = await prisma.organization.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        select: {
          id: true,
          name: true,
          registrationNo: true,
          province: true,
          status: true,
          type: true,
        },
      });
      organizations = orgRows.map((o) => ({
        id: o.id,
        name: o.name,
        reg: o.registrationNo ?? undefined,
        province: o.province ?? undefined,
        status: orgStatusToUi(o.status),
        type: o.type,
      }));
      searchItems = orgRows.map((o) => ({
        label: o.name,
        sub: [o.registrationNo, o.province, o.status].filter(Boolean).join(" · "),
        href: o.status === "PENDING" ? "/admin/pending" : "/admin/organizations",
      }));
    } else if (
      (user.role === "PROJECT_MANAGER" ||
        user.role === "FINANCE_OFFICER" ||
        user.role === "FINANCE_MANAGER") &&
      user.organizationId
    ) {
      const projRows = await prisma.project.findMany({
        where: { organizationId: user.organizationId },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: { id: true, code: true, name: true, location: true, status: true },
      });
      searchItems = projRows.map((p) => ({
        label: `${p.code} · ${p.name}`,
        sub: [p.location, p.status].filter(Boolean).join(" · "),
        href:
          user.role === "PROJECT_MANAGER"
            ? `/manager/projects/${p.code}`
            : "/finance/budget-vs-expense",
      }));
    } else if (user.role === "STAFF") {
      const actRows = await prisma.activity.findMany({
        where: {
          OR: [
            { assignedToId: user.id },
            { assignments: { some: { userId: user.id } } },
          ],
          ...(user.organizationId
            ? { project: { organizationId: user.organizationId } }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          code: true,
          title: true,
          project: { select: { name: true } },
        },
      });
      searchItems = actRows.map((a) => ({
        label: `${a.code} · ${a.title}`,
        sub: a.project.name,
        href: `/staff/activities?code=${encodeURIComponent(a.code)}`,
      }));
    } else if (user.role === "DONOR" && donorAccount?.donorId) {
      const funded = await prisma.fundingRecord.findMany({
        where: { donorId: donorAccount.donorId },
        distinct: ["projectId"],
        take: 25,
        select: {
          project: {
            select: {
              id: true,
              code: true,
              name: true,
              organization: { select: { name: true } },
            },
          },
        },
      });
      searchItems = funded.map((f) => ({
        label: `${f.project.code} · ${f.project.name}`,
        sub: f.project.organization.name,
        href: "/donor/projects",
      }));
    }

    const displayName =
      user.name?.trim() || user.email.split("@")[0] || ROLE_LABELS[user.role];
    const now = new Date();

    const organizationName =
      donorAccount?.donor?.organizationName ??
      donorAccount?.donor?.name ??
      org?.name ??
      null;

    const roleLabel =
      user.role === "STAFF" && userRecord?.jobTitle?.trim()
        ? userRecord.jobTitle.trim()
        : ROLE_LABELS[user.role];

    return {
      user: {
        id: user.id,
        name: displayName,
        email: user.email,
        role: user.role,
        roleLabel,
        initials: getInitials(displayName),
        avatarUrl: user.image,
        organizationName,
        location: userRecord?.location ?? null,
        settingsHref: SETTINGS_HREF[user.role],
        notificationsHref: NOTIFICATIONS_HREF[user.role],
      },
      notices: dbNotifications.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        text: n.message ? `${n.title}: ${n.message}` : n.title,
        time: timeAgo(n.createdAt, now),
        read: n.isRead,
        link: n.link,
        type: mapNoticeKind(n.type),
      })),
      searchItems,
      organizations,
    };
  } catch (err) {
    console.error("getMyTopBarState failed:", err);
    return null;
  }
}

export async function getPortalSidebarState(): Promise<PortalSidebarState | null> {
  try {
    const { user, accessError } = await syncAndGetAppUser();
    if (!user || accessError) return null;

    const base: PortalSidebarState = {
      role: user.role,
      organizationName: null,
      pendingOrganizations: 0,
      pendingTargetReviews: 0,
      pendingExpenses: 0,
      disputedFunding: 0,
      rejectedExpenses: 0,
      needsCorrection: 0,
      unreadNotifications: 0,
      pendingConfirmations: 0,
    };

    if (user.role === "SUPER_ADMIN") {
      base.pendingOrganizations = await prisma.organization.count({
        where: { status: "PENDING" },
      });
      return base;
    }

    if (user.role === "PROJECT_MANAGER" && user.organizationId) {
      const orgId = user.organizationId;
      const [
        org,
        pendingTargetCount,
        pendingActivityCount,
        pendingExpenseCount,
        pendingSharedCount,
        disputedFundingCount,
      ] = await Promise.all([
        prisma.organization.findUnique({
          where: { id: orgId },
          select: { name: true },
        }),
        prisma.targetUpdate.count({
          where: { status: "PENDING", target: { project: { organizationId: orgId } } },
        }),
        prisma.activityUpdate.count({
          where: { status: "PENDING", activity: { project: { organizationId: orgId } } },
        }),
        prisma.expense.count({
          where: { status: "PENDING", project: { organizationId: orgId } },
        }),
        prisma.sharedCost.count({
          where: { status: "PENDING", project: { organizationId: orgId } },
        }),
        prisma.fundingRecord.count({
          where: { status: "DISPUTED", project: { organizationId: orgId } },
        }),
      ]);

      base.organizationName = org?.name ?? null;
      base.pendingTargetReviews = pendingTargetCount + pendingActivityCount;
      base.pendingExpenses = pendingExpenseCount + pendingSharedCount;
      base.disputedFunding = disputedFundingCount;
      return base;
    }

    if (
      (user.role === "FINANCE_OFFICER" || user.role === "FINANCE_MANAGER") &&
      user.organizationId
    ) {
      const orgId = user.organizationId;
      const [org, rejectedDirect, rejectedShared] = await Promise.all([
        prisma.organization.findUnique({
          where: { id: orgId },
          select: { name: true },
        }),
        prisma.expense.count({
          where: { status: "REJECTED", project: { organizationId: orgId } },
        }),
        prisma.sharedCost.count({
          where: { status: "REJECTED", project: { organizationId: orgId } },
        }),
      ]);

      base.organizationName = org?.name ?? null;
      base.rejectedExpenses = rejectedDirect + rejectedShared;
      return base;
    }

    if (user.role === "STAFF") {
      const [org, rejectedActivityUpdates, rejectedTargetUpdates, unreadNotifs] =
        await Promise.all([
          user.organizationId
            ? prisma.organization.findUnique({
                where: { id: user.organizationId },
                select: { name: true },
              })
            : Promise.resolve(null),
          prisma.activityUpdate.count({
            where: { updatedById: user.id, status: "REJECTED" },
          }),
          prisma.targetUpdate.count({
            where: { updatedById: user.id, status: "REJECTED" },
          }),
          prisma.notification.count({
            where: { userId: user.id, isRead: false },
          }),
        ]);

      base.organizationName = org?.name ?? null;
      base.needsCorrection = rejectedActivityUpdates + rejectedTargetUpdates;
      base.unreadNotifications = unreadNotifs;
      return base;
    }

    if (user.role === "DONOR") {
      const donorLink = await prisma.donorUser.findUnique({
        where: { userId: user.id },
        select: {
          donorId: true,
          donor: { select: { name: true, organizationName: true } },
        },
      });
      if (donorLink?.donorId) {
        base.pendingConfirmations = await prisma.fundingRecord.count({
          where: { donorId: donorLink.donorId, status: "WAITING" },
        });
        base.organizationName =
          donorLink.donor.organizationName ?? donorLink.donor.name ?? null;
      }
      return base;
    }

    return base;
  } catch (err) {
    console.error("getPortalSidebarState failed:", err);
    return null;
  }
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
