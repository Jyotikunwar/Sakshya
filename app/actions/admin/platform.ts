"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { formatAuditDetails, parseAuditEntries } from "@/lib/format";
import { signEvidenceUrlMap } from "@/lib/storage-evidence";
import type { OrganizationStatus, UserRole } from "@/app/generated/prisma/client";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type AdminPendingDoc = {
  id: string;
  name: string;
  category: string;
  url: string;
  uploadedAt: string;
};

export type AdminPendingOrg = {
  id: string;
  name: string;
  type: "NGO" | "INGO" | "Foundation" | "Government" | "Other";
  reg: string;
  province: string;
  district: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  description: string;
  date: string;
  timestamp: number;
  contactPerson: string;
  contactRole: string;
  documents: AdminPendingDoc[];
};

export type AdminOrgDecisionRecord = {
  id: string;
  name: string;
  reg: string;
  type: string;
  email: string;
  decision: "Approved" | "Rejected";
  reason?: string;
  decidedBy: string;
  decidedAt: string;
};

export type AdminOrgListItem = {
  id: string;
  name: string;
  reg: string;
  type: string;
  province: string;
  district: string;
  email: string;
  status: "approved" | "pending" | "suspended" | "rejected";
  projects: number;
  users: number;
  joined: string;
  rejectionNote?: string;
};

export type AdminPlatformUserItem = {
  id: string;
  name: string;
  email: string;
  role: "Super Admin" | "Project Manager" | "Finance Officer" | "Field Staff" | "Donor";
  rawRole: UserRole;
  organization: string;
  status: "Active" | "Pending Activation" | "Inactive";
  joined: number;
  lastActive: number;
  isSelf: boolean;
};

export type AdminAuditEntryItem = {
  id: string;
  title: string;
  description: string;
  category: string;
  module: string;
  actor: string;
  actorRole: string;
  organization: string;
  organizationReg: string;
  status: "Success" | "Warning" | "Failed";
  date: string;
  time: string;
  timestamp: number;
  summaryRows: { label: string; value: string }[];
};

export type AdminReportsData = {
  monthly: { label: string; short: string; count: number }[];
  statusCounts: {
    approved: number;
    pending: number;
    suspended: number;
    rejected: number;
  };
  provinces: { name: string; count: number }[];
  orgTypes: { label: string; count: number }[];
  activeIn30Days: number;
  usersByRole: { role: string; count: number }[];
  projectsByStatus: { status: string; count: number }[];
  totalUsers: number;
  totalProjects: number;
  totalOrganizations: number;
};

export type AdminActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const NEPAL_PROVINCES = [
  "Koshi",
  "Madhesh",
  "Bagmati",
  "Gandaki",
  "Lumbini",
  "Karnali",
  "Sudurpashchim",
] as const;

const ORG_TYPE_LABEL: Record<string, AdminPendingOrg["type"]> = {
  NGO: "NGO",
  INGO: "INGO",
  FOUNDATION: "Foundation",
  GOVERNMENT: "Government",
  OTHER: "Other",
};

const ROLE_LABEL: Record<UserRole, AdminPlatformUserItem["role"]> = {
  SUPER_ADMIN: "Super Admin",
  PROJECT_MANAGER: "Project Manager",
  FINANCE_MANAGER: "Finance Officer",
  FINANCE_OFFICER: "Finance Officer",
  STAFF: "Field Staff",
  DONOR: "Donor",
};

const DOC_CATEGORY_LABEL: Record<string, string> = {
  REGISTRATION: "DAO Registration",
  TAX: "Tax / PAN Certificate",
  AUDIT_REPORT: "Audit Report",
  PROJECT_DOCUMENT: "SWC Compliance / Project Doc",
  FINANCIAL_DOCUMENT: "Financial Document",
  OTHER: "Supporting Document",
};

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });

const fmtTime = (d: Date) =>
  d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kathmandu",
  });

function revalidateAllAdmin() {
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/pending");
  revalidatePath("/admin/organizations");
  revalidatePath("/admin/users");
  revalidatePath("/admin/activity-log");
  revalidatePath("/admin/reports");
}

function orgStatusToUi(status: OrganizationStatus): AdminOrgListItem["status"] {
  if (status === "APPROVED") return "approved";
  if (status === "PENDING") return "pending";
  if (status === "SUSPENDED") return "suspended";
  return "rejected";
}

function humanActionTitle(action: string): string {
  return action
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function categoryForModule(module: string, action: string): string {
  const m = module.toUpperCase();
  const a = action.toUpperCase();
  if (a.includes("LOGIN") || a.includes("PASSWORD") || a.includes("AUTH")) {
    return "Auth & Security";
  }
  if (m === "ORGANIZATION") return "Organization";
  if (m === "EXPENSE" || m === "BUDGET" || m === "FUNDING") return "Finance";
  if (m === "TARGET" || m === "ACTIVITY" || m === "PROJECT") return "Projects & Results";
  if (m === "SETTINGS" || m === "USER") return "User & Settings";
  return "Platform";
}

/* ------------------------------------------------------------------ */
/* 1. Pending Requests                                                 */
/* ------------------------------------------------------------------ */

export async function getAdminPendingData(): Promise<{
  requests: AdminPendingOrg[];
  decisions: AdminOrgDecisionRecord[];
}> {
  await requireAdmin();

  const [pendingRows, approvalRows] = await Promise.all([
    prisma.organization.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      include: {
        documents: { orderBy: { uploadedAt: "desc" } },
        users: {
          orderBy: { createdAt: "asc" },
          select: { name: true, email: true, phone: true, role: true },
        },
      },
    }),
    prisma.organizationApproval.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        organization: { select: { name: true, registrationNo: true, type: true, email: true } },
        approvedBy: { select: { name: true, email: true } },
      },
    }),
  ]);

  const rawDocUrls = pendingRows.flatMap((o) => o.documents.map((d) => d.fileUrl));
  const signedDocs = await signEvidenceUrlMap(rawDocUrls);

  const requests: AdminPendingOrg[] = pendingRows.map((o) => {
    const primaryUser =
      o.users.find((u) => u.role === "PROJECT_MANAGER") ?? o.users[0] ?? null;
    return {
      id: o.id,
      name: o.name,
      type: ORG_TYPE_LABEL[o.type] ?? "NGO",
      reg: o.registrationNo ?? "Not provided",
      province: o.province ?? "Not set",
      district: o.district ?? "Not set",
      address: o.address ?? "Not provided",
      email: o.email ?? primaryUser?.email ?? "Not provided",
      phone: o.phone ?? primaryUser?.phone ?? "Not provided",
      website: o.website ?? "",
      description: o.description ?? "",
      date: fmtDate(o.createdAt),
      timestamp: o.createdAt.getTime(),
      contactPerson: primaryUser?.name ?? "Organization Applicant",
      contactRole: primaryUser ? ROLE_LABEL[primaryUser.role] : "Project Manager",
      documents: o.documents.map((d) => ({
        id: d.id,
        name: d.name,
        category: DOC_CATEGORY_LABEL[d.type] ?? "Supporting Document",
        url: signedDocs.get(d.fileUrl) ?? d.fileUrl,
        uploadedAt: fmtDate(d.uploadedAt),
      })),
    };
  });

  const decisions: AdminOrgDecisionRecord[] = approvalRows.map((a) => ({
    id: a.id,
    name: a.organization.name,
    reg: a.organization.registrationNo ?? "—",
    type: ORG_TYPE_LABEL[a.organization.type] ?? "NGO",
    email: a.organization.email ?? "—",
    decision: a.status === "APPROVED" ? "Approved" : "Rejected",
    reason: a.note ?? undefined,
    decidedBy: a.approvedBy.name ?? a.approvedBy.email,
    decidedAt: `${fmtDate(a.createdAt)} · ${fmtTime(a.createdAt)}`,
  }));

  return { requests, decisions };
}

export async function decidePendingOrganization(input: {
  organizationId: string;
  decision: "approve" | "reject";
  reason?: string;
}): Promise<AdminActionResult<{ requests: AdminPendingOrg[]; decisions: AdminOrgDecisionRecord[] }>> {
  try {
    const admin = await requireAdmin();
    const orgId = String(input.organizationId ?? "").trim();
    const reason = String(input.reason ?? "").trim();
    if (!orgId) return { ok: false, error: "Organization is required." };
    if (input.decision === "reject" && !reason) {
      return { ok: false, error: "Provide a clear rejection reason." };
    }

    const org = await prisma.organization.findUnique({
      where: { id: orgId },
      select: { id: true, name: true, status: true },
    });
    if (!org) return { ok: false, error: "Organization not found." };
    if (org.status !== "PENDING") {
      return { ok: false, error: "This organization request was already processed." };
    }

    await prisma.$transaction(async (tx) => {
      if (input.decision === "approve") {
        await tx.organization.update({
          where: { id: orgId },
          data: {
            status: "APPROVED",
            approvedAt: new Date(),
            approvedById: admin.id,
            rejectionNote: null,
          },
        });
        await tx.organizationApproval.create({
          data: {
            organizationId: orgId,
            approvedById: admin.id,
            status: "APPROVED",
            note: reason || null,
          },
        });
        await tx.user.updateMany({
          where: { organizationId: orgId },
          data: { isActive: true },
        });
        const manager = await tx.user.findFirst({
          where: { organizationId: orgId, role: "PROJECT_MANAGER" },
          select: { id: true },
        });
        if (manager) {
          await tx.notification.create({
            data: {
              userId: manager.id,
              title: "Organization approved",
              message: `${org.name} has been verified and approved by Platform Admin.`,
              type: "APPROVAL",
              link: "/manager/dashboard",
            },
          });
        }
        await tx.auditLog.create({
          data: {
            userId: admin.id,
            action: "ORGANIZATION_APPROVED",
            module: "ORGANIZATION",
            recordId: orgId,
            details: `Approved ${org.name}`,
          },
        });
      } else {
        await tx.organization.update({
          where: { id: orgId },
          data: {
            status: "REJECTED",
            rejectionNote: reason,
          },
        });
        await tx.organizationApproval.create({
          data: {
            organizationId: orgId,
            approvedById: admin.id,
            status: "REJECTED",
            note: reason,
          },
        });
        await tx.auditLog.create({
          data: {
            userId: admin.id,
            action: "ORGANIZATION_REJECTED",
            module: "ORGANIZATION",
            recordId: orgId,
            details: `Rejected ${org.name}: ${reason}`,
          },
        });
      }
    });

    revalidateAllAdmin();
    return { ok: true, data: await getAdminPendingData() };
  } catch (e) {
    console.error("decidePendingOrganization", e);
    return { ok: false, error: "Could not save organization decision." };
  }
}

/* ------------------------------------------------------------------ */
/* 2. Organizations Directory & Suspend / Reactivate                   */
/* ------------------------------------------------------------------ */

export async function getAdminOrganizationsData(): Promise<AdminOrgListItem[]> {
  await requireAdmin();

  const rows = await prisma.organization.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: {
          projects: { where: { status: { not: "CANCELLED" } } },
          users: true,
        },
      },
    },
  });

  return rows.map((o) => ({
    id: o.id,
    name: o.name,
    reg: o.registrationNo ?? "—",
    type: ORG_TYPE_LABEL[o.type] ?? "NGO",
    province: o.province ?? "—",
    district: o.district ?? "—",
    email: o.email ?? "—",
    status: orgStatusToUi(o.status),
    projects: o._count.projects,
    users: o._count.users,
    joined: fmtDate(o.createdAt),
    rejectionNote: o.rejectionNote ?? undefined,
  }));
}

export async function suspendOrganizationByAdmin(
  organizationId: string,
  reason: string
): Promise<AdminActionResult<AdminOrgListItem[]>> {
  try {
    const admin = await requireAdmin();
    const cleaned = reason.trim();
    if (!cleaned) return { ok: false, error: "Suspension reason is required." };

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true, status: true },
    });
    if (!org) return { ok: false, error: "Organization not found." };
    if (org.status === "SUSPENDED") {
      return { ok: false, error: "This organization is already suspended." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: organizationId },
        data: { status: "SUSPENDED", rejectionNote: cleaned },
      });
      await tx.user.updateMany({
        where: { organizationId },
        data: { isActive: false },
      });
      await tx.auditLog.create({
        data: {
          userId: admin.id,
          action: "ORGANIZATION_SUSPENDED",
          module: "ORGANIZATION",
          recordId: organizationId,
          details: `Suspended ${org.name}: ${cleaned}`,
        },
      });
    });

    revalidateAllAdmin();
    return { ok: true, data: await getAdminOrganizationsData() };
  } catch (e) {
    console.error("suspendOrganizationByAdmin", e);
    return { ok: false, error: "Could not suspend organization." };
  }
}

export async function reactivateOrganizationByAdmin(
  organizationId: string
): Promise<AdminActionResult<AdminOrgListItem[]>> {
  try {
    const admin = await requireAdmin();
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true, status: true },
    });
    if (!org) return { ok: false, error: "Organization not found." };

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
      await tx.user.updateMany({
        where: { organizationId },
        data: { isActive: true },
      });
      await tx.auditLog.create({
        data: {
          userId: admin.id,
          action: "ORGANIZATION_REACTIVATED",
          module: "ORGANIZATION",
          recordId: organizationId,
          details: `Reactivated ${org.name}`,
        },
      });
    });

    revalidateAllAdmin();
    return { ok: true, data: await getAdminOrganizationsData() };
  } catch (e) {
    console.error("reactivateOrganizationByAdmin", e);
    return { ok: false, error: "Could not reactivate organization." };
  }
}

/* ------------------------------------------------------------------ */
/* 3. Platform User Management                                         */
/* ------------------------------------------------------------------ */

export async function getAdminUsersData(): Promise<AdminPlatformUserItem[]> {
  const admin = await requireAdmin();

  const rows = await prisma.user.findMany({
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      emailVerified: true,
      createdAt: true,
      updatedAt: true,
      organization: { select: { name: true } },
      donorAccount: { select: { donor: { select: { organizationName: true } } } },
    },
  });

  return rows.map((u) => {
    const orgName =
      u.organization?.name ??
      u.donorAccount?.donor?.organizationName ??
      (u.role === "SUPER_ADMIN" ? "Sakshya Platform" : "Independent / Unassigned");
    const status: AdminPlatformUserItem["status"] = !u.isActive
      ? "Inactive"
      : !u.emailVerified
      ? "Pending Activation"
      : "Active";

    return {
      id: u.id,
      name: u.name?.trim() || u.email.split("@")[0],
      email: u.email,
      role: ROLE_LABEL[u.role],
      rawRole: u.role,
      organization: orgName,
      status,
      joined: u.createdAt.getTime(),
      lastActive: u.updatedAt.getTime(),
      isSelf: u.id === admin.id,
    };
  });
}

export async function toggleAdminUserStatus(
  userId: string,
  activate: boolean,
  reason?: string
): Promise<AdminActionResult<AdminPlatformUserItem[]>> {
  try {
    const admin = await requireAdmin();
    if (!userId) return { ok: false, error: "User ID is required." };
    if (userId === admin.id && !activate) {
      return { ok: false, error: "You cannot deactivate your own admin account." };
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    if (!target) return { ok: false, error: "User not found." };

    if (!activate && target.role === "SUPER_ADMIN") {
      const otherAdmins = await prisma.user.count({
        where: { role: "SUPER_ADMIN", isActive: true, id: { not: target.id } },
      });
      if (otherAdmins === 0) {
        return { ok: false, error: "Cannot deactivate the last active Super Admin." };
      }
    }

    const cleanedReason = String(reason ?? "").trim();

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: { isActive: activate },
      });
      await tx.auditLog.create({
        data: {
          userId: admin.id,
          action: activate ? "ADMIN_USER_ACTIVATED" : "ADMIN_USER_DEACTIVATED",
          module: "USER",
          recordId: target.id,
          details: `${activate ? "Activated" : "Deactivated"} ${target.name ?? target.email} (${ROLE_LABEL[target.role]})${cleanedReason ? ` — ${cleanedReason}` : ""}`,
        },
      });
    });

    revalidateAllAdmin();
    return { ok: true, data: await getAdminUsersData() };
  } catch (e) {
    console.error("toggleAdminUserStatus", e);
    return { ok: false, error: "Could not update user status." };
  }
}

/* ------------------------------------------------------------------ */
/* 4. Audit / Activity Log (Readable, zero raw JSON)                   */
/* ------------------------------------------------------------------ */

export async function getAdminActivityLogData(): Promise<AdminAuditEntryItem[]> {
  await requireAdmin();

  const rows = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      user: {
        select: {
          name: true,
          email: true,
          role: true,
          organization: { select: { name: true, registrationNo: true } },
        },
      },
    },
  });

  return rows.map((log) => {
    const upperAction = log.action.toUpperCase();
    const status: AdminAuditEntryItem["status"] =
      upperAction.includes("FAIL") || upperAction.includes("REJECT") || upperAction.includes("SUSPEND")
        ? "Warning"
        : "Success";
    return {
      id: log.id,
      title: humanActionTitle(log.action),
      description: formatAuditDetails(log.action, log.details),
      category: categoryForModule(log.module, log.action),
      module: log.module,
      actor: log.user?.name?.trim() || log.user?.email || "System",
      actorRole: log.user ? ROLE_LABEL[log.user.role] : "System",
      organization: log.user?.organization?.name ?? "Sakshya Platform",
      organizationReg: log.user?.organization?.registrationNo ?? "",
      status,
      date: fmtDate(log.createdAt),
      time: fmtTime(log.createdAt),
      timestamp: log.createdAt.getTime(),
      summaryRows: parseAuditEntries(log.details),
    };
  });
}

/* ------------------------------------------------------------------ */
/* 5. Reports & Analytics                                              */
/* ------------------------------------------------------------------ */

export async function getAdminReportsData(): Promise<AdminReportsData> {
  await requireAdmin();

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [orgs, users, projects] = await Promise.all([
    prisma.organization.findMany({
      select: { id: true, status: true, type: true, province: true, createdAt: true },
    }),
    prisma.user.findMany({
      select: { id: true, role: true, isActive: true, updatedAt: true },
    }),
    prisma.project.findMany({
      select: { id: true, status: true },
    }),
  ]);

  const monthBuckets: { year: number; month: number; label: string; short: string; count: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    monthBuckets.push({
      year: d.getUTCFullYear(),
      month: d.getUTCMonth(),
      label: d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }),
      short: d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
      count: 0,
    });
  }

  const statusCounts = { approved: 0, pending: 0, suspended: 0, rejected: 0 };
  const provinceMap = new Map<string, number>();
  const typeMap = new Map<string, number>();

  for (const o of orgs) {
    if (o.status === "APPROVED") statusCounts.approved += 1;
    else if (o.status === "PENDING") statusCounts.pending += 1;
    else if (o.status === "SUSPENDED") statusCounts.suspended += 1;
    else if (o.status === "REJECTED") statusCounts.rejected += 1;

    if (o.province) {
      const key = o.province.trim().toLowerCase();
      provinceMap.set(key, (provinceMap.get(key) ?? 0) + 1);
    }

    const tLabel = ORG_TYPE_LABEL[o.type] ?? "Other";
    typeMap.set(tLabel, (typeMap.get(tLabel) ?? 0) + 1);

    const b = monthBuckets.find(
      (m) => m.year === o.createdAt.getUTCFullYear() && m.month === o.createdAt.getUTCMonth()
    );
    if (b) b.count += 1;
  }

  const provinces = NEPAL_PROVINCES.map((name) => ({
    name,
    count: provinceMap.get(name.toLowerCase()) ?? 0,
  }));

  const roleMap = new Map<string, number>();
  let activeIn30Days = 0;
  for (const u of users) {
    const label = ROLE_LABEL[u.role];
    roleMap.set(label, (roleMap.get(label) ?? 0) + 1);
    if (u.isActive && u.updatedAt >= thirtyDaysAgo) activeIn30Days += 1;
  }

  const projStatusMap = new Map<string, number>();
  for (const p of projects) {
    const label = p.status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    projStatusMap.set(label, (projStatusMap.get(label) ?? 0) + 1);
  }

  return {
    monthly: monthBuckets.map(({ label, short, count }) => ({ label, short, count })),
    statusCounts,
    provinces,
    orgTypes: Array.from(typeMap.entries()).map(([label, count]) => ({ label, count })),
    activeIn30Days,
    usersByRole: Array.from(roleMap.entries()).map(([role, count]) => ({ role, count })),
    projectsByStatus: Array.from(projStatusMap.entries()).map(([status, count]) => ({ status, count })),
    totalUsers: users.length,
    totalProjects: projects.length,
    totalOrganizations: orgs.length,
  };
}
