"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { formatAuditDetails, timeAgo } from "@/lib/format";
import type { OrganizationStatus } from "@/app/generated/prisma/client";
import type { AdminDashboardData, AdminOrgStatus } from "@/lib/types/admin-dashboard";

const NEPAL_PROVINCES = [
  "Koshi",
  "Madhesh",
  "Bagmati",
  "Gandaki",
  "Lumbini",
  "Karnali",
  "Sudurpashchim",
] as const;

const orgStatusMap: Record<OrganizationStatus, AdminOrgStatus> = {
  APPROVED: "approved",
  PENDING: "pending",
  SUSPENDED: "suspended",
  REJECTED: "rejected",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatAppliedDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const admin = await requireAdmin();
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    statusCounts,
    recentOrganizations,
    pendingOrgRows,
    provinceCounts,
    totalUsers,
    activeLast30Days,
    totalProjects,
    auditLogs,
    notifications,
  ] = await Promise.all([
    prisma.organization.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.organization.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        name: true,
        registrationNo: true,
        province: true,
        status: true,
        _count: {
          select: {
            projects: true,
            users: true,
          },
        },
      },
    }),
    prisma.organization.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        name: true,
        registrationNo: true,
        createdAt: true,
      },
    }),
    prisma.organization.groupBy({
      by: ["province"],
      _count: { _all: true },
    }),
    prisma.user.count(),
    prisma.user.count({
      where: {
        isActive: true,
        updatedAt: { gte: thirtyDaysAgo },
      },
    }),
    prisma.project.count(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        action: true,
        details: true,
        createdAt: true,
      },
    }),
    prisma.notification.findMany({
      where: { userId: admin.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        title: true,
        message: true,
        isRead: true,
        createdAt: true,
      },
    }),
  ]);

  const countByStatus = (status: OrganizationStatus) =>
    statusCounts.find((s) => s.status === status)?._count._all ?? 0;

  const approved = countByStatus("APPROVED");
  const pending = countByStatus("PENDING");
  const suspended = countByStatus("SUSPENDED");
  const rejected = countByStatus("REJECTED");
  const registered = approved + pending + suspended + rejected;

  const provinceCountMap = new Map<string, number>();
  for (const row of provinceCounts) {
    if (!row.province) continue;
    provinceCountMap.set(row.province.trim().toLowerCase(), row._count._all);
  }

  const provinces = NEPAL_PROVINCES.map((name) => ({
    name,
    count: provinceCountMap.get(name.toLowerCase()) ?? 0,
  }));

  const adminName = admin.name?.trim() || "Platform Admin";

  return {
    admin: {
      name: adminName,
      role: "Super Admin",
      initials: getInitials(adminName),
      avatarUrl: admin.image ?? undefined,
    },
    stats: {
      registered,
      approved,
      pending,
      suspended,
      rejected,
      activeLast30Days,
      totalUsers,
      totalProjects,
      paidPlans: 0,
    },
    pendingRequests: pendingOrgRows.map((o) => ({
      id: o.id,
      name: o.name,
      reg: o.registrationNo ?? "—",
      date: formatAppliedDate(o.createdAt),
    })),
    organizations: recentOrganizations.map((o) => ({
      id: o.id,
      name: o.name,
      reg: o.registrationNo ?? "—",
      province: o.province ?? "—",
      status: orgStatusMap[o.status],
      projects: o._count.projects,
      users: o._count.users,
      plan: "Free",
    })),
    provinces,
    recentActivity: auditLogs.map((log) => ({
      id: log.id,
      text: `${log.action.replaceAll("_", " ")}: ${formatAuditDetails(log.action, log.details)}`,
      time: timeAgo(log.createdAt, now),
    })),
    notices: notifications.map((n) => ({
      id: n.id,
      text: n.message ? `${n.title}: ${n.message}` : n.title,
      time: timeAgo(n.createdAt, now),
      read: n.isRead,
    })),
  };
}

export async function approveOrganizationAction(
  organizationId: string
): Promise<{ ok: true; data: AdminDashboardData } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  if (!organizationId) {
    return { ok: false, error: "Organization ID is required." };
  }

  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true, name: true },
  });
  if (!org) {
    return { ok: false, error: "Organization not found." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.organization.update({
      where: { id: organizationId },
      data: {
        status: "APPROVED",
        approvedAt: new Date(),
        approvedById: admin.id,
        rejectionNote: null,
      },
    });

    await tx.organizationApproval.create({
      data: {
        organizationId,
        approvedById: admin.id,
        status: "APPROVED",
      },
    });

    await tx.user.updateMany({
      where: { organizationId },
      data: { isActive: true },
    });

    const manager = await tx.user.findFirst({
      where: { organizationId, role: "PROJECT_MANAGER" },
      select: { id: true },
    });
    if (manager) {
      await tx.notification.create({
        data: {
          userId: manager.id,
          title: "Organization approved",
          message: `${org.name} has been approved by Platform Admin.`,
          type: "APPROVAL",
          link: "/manager/dashboard",
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: admin.id,
        action: "Organization approved",
        module: "ORGANIZATION",
        recordId: organizationId,
        details: org.name,
      },
    });
  });

  revalidatePath("/admin/dashboard");
  return { ok: true, data: await getAdminDashboardData() };
}

export async function rejectOrganizationAction(
  organizationId: string,
  reason: string
): Promise<{ ok: true; data: AdminDashboardData } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const trimmedReason = reason.trim();
  if (!organizationId) {
    return { ok: false, error: "Organization ID is required." };
  }
  if (!trimmedReason) {
    return { ok: false, error: "Rejection reason is required." };
  }

  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true, name: true },
  });
  if (!org) {
    return { ok: false, error: "Organization not found." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.organization.update({
      where: { id: organizationId },
      data: {
        status: "REJECTED",
        rejectionNote: trimmedReason,
      },
    });

    await tx.organizationApproval.create({
      data: {
        organizationId,
        approvedById: admin.id,
        status: "REJECTED",
        note: trimmedReason,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: admin.id,
        action: "Organization rejected",
        module: "ORGANIZATION",
        recordId: organizationId,
        details: `${org.name} (${trimmedReason})`,
      },
    });
  });

  revalidatePath("/admin/dashboard");
  return { ok: true, data: await getAdminDashboardData() };
}

export async function markAdminNotificationsReadAction(): Promise<void> {
  const admin = await requireAdmin();
  await prisma.notification.updateMany({
    where: { userId: admin.id, isRead: false },
    data: { isRead: true },
  });
}
