"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireManager } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import type {
  NotificationType,
  ProjectSector,
  ProjectStatus,
} from "@/app/generated/prisma/client";
import type { DashboardNotice } from "@/lib/types/dashboard";
import type {
  CreateProjectInput,
  ManagerProjectCategory,
  ManagerProjectsPageData,
  ManagerProjectStatus,
  UpdateProjectInput,
} from "@/lib/types/manager-projects";

const sectorToCategory: Record<ProjectSector, ManagerProjectCategory> = {
  EDUCATION: "Education & Literacy",
  HEALTH: "Health & Nutrition",
  LIVELIHOOD: "Skills & Livelihood",
  WASH: "Water & Sanitation",
  AGRICULTURE: "Climate & Agriculture",
  ENVIRONMENT: "Environment",
  GENDER_EQUALITY: "Gender Equality",
  OTHER: "Other",
};

const categoryToSector: Record<ManagerProjectCategory, ProjectSector> = {
  "Education & Literacy": "EDUCATION",
  "Health & Nutrition": "HEALTH",
  "Skills & Livelihood": "LIVELIHOOD",
  "Water & Sanitation": "WASH",
  "Climate & Agriculture": "AGRICULTURE",
  Environment: "ENVIRONMENT",
  "Gender Equality": "GENDER_EQUALITY",
  Other: "OTHER",
};

function dbStatusToUi(status: ProjectStatus): ManagerProjectStatus {
  if (status === "COMPLETED") return "Completed";
  if (status === "ON_HOLD" || status === "CANCELLED") return "Delayed";
  return "Ongoing";
}

function uiStatusToDb(status: ManagerProjectStatus): ProjectStatus {
  if (status === "Completed") return "COMPLETED";
  if (status === "Delayed") return "ON_HOLD";
  return "ONGOING";
}

function mapNoticeType(type: NotificationType): DashboardNotice["type"] {
  if (type === "EXPENSE" || type === "FUNDING") return "budget";
  if (type === "ACTIVITY" || type === "TARGET" || type === "PROJECT") return "activity";
  return "approval";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function getManagerProjectsData(): Promise<ManagerProjectsPageData> {
  const manager = await requireManager();
  const { organizationId } = manager;
  const now = new Date();

  const [projects, expenseByProject, orgUsers, notifications] = await Promise.all([
    prisma.project.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        sector: true,
        status: true,
        province: true,
        location: true,
        budget: true,
        startDate: true,
        endDate: true,
        createdBy: {
          select: { name: true, email: true },
        },
        members: {
          take: 1,
          orderBy: { assignedAt: "asc" },
          select: {
            user: { select: { name: true, email: true } },
          },
        },
        targets: {
          orderBy: { createdAt: "asc" },
          select: {
            targetValue: true,
            updates: {
              where: { status: "VERIFIED" },
              select: { actualValue: true },
            },
          },
        },
      },
    }),
    prisma.expense.groupBy({
      by: ["projectId"],
      where: {
        status: "APPROVED",
        project: { organizationId },
      },
      _sum: { amount: true },
    }),
    prisma.user.findMany({
      where: {
        organizationId,
        isActive: true,
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
      },
    }),
    prisma.notification.findMany({
      where: { userId: manager.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        title: true,
        message: true,
        type: true,
        isRead: true,
        createdAt: true,
      },
    }),
  ]);

  const spentByProject = new Map(
    expenseByProject.map((e) => [e.projectId, Number(e._sum.amount ?? 0)])
  );

  const managerDisplayName = manager.name?.trim() || manager.email.split("@")[0];

  const managerOptions = orgUsers.map((u) => ({
    id: u.id,
    name: u.name?.trim() || u.email,
  }));
  if (!managerOptions.some((m) => m.id === manager.id)) {
    managerOptions.unshift({ id: manager.id, name: managerDisplayName });
  }

  return {
    manager: {
      id: manager.id,
      name: managerDisplayName,
      role: "Project Manager",
      initials: getInitials(managerDisplayName),
      avatarUrl: manager.image ?? undefined,
    },
    notices: notifications.map((n) => ({
      id: n.id,
      text: n.message ? `${n.title}: ${n.message}` : n.title,
      time: timeAgo(n.createdAt, now),
      read: n.isRead,
      type: mapNoticeType(n.type),
    })),
    managers: managerOptions,
    projects: projects.map((p) => {
      const goals = p.targets.map((t) => ({
        target: Number(t.targetValue),
        achieved: t.updates.reduce((sum, u) => sum + Number(u.actualValue), 0),
      }));
      const ratioSum = goals.reduce(
        (sum, g) => sum + (g.target > 0 ? Math.min(1, g.achieved / g.target) : 0),
        0
      );
      const computedProgress = goals.length
        ? Math.round((ratioSum / goals.length) * 100)
        : p.status === "COMPLETED"
          ? 100
          : 0;

      const leadUser = p.members[0]?.user ?? p.createdBy;
      const primaryTarget = goals[0]?.target ?? 0;

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description ?? "",
        category: sectorToCategory[p.sector],
        location: p.location ?? "—",
        province: p.province ?? "—",
        budget: Number(p.budget),
        spent: spentByProject.get(p.id) ?? 0,
        progress: computedProgress,
        status: dbStatusToUi(p.status),
        startDate: p.startDate.toISOString().slice(0, 10),
        endDate: p.endDate.toISOString().slice(0, 10),
        projectManager: leadUser.name?.trim() || leadUser.email,
        targetBeneficiaries: primaryTarget,
      };
    }),
  };
}

export async function createManagerProjectAction(
  input: CreateProjectInput
): Promise<{ ok: true; data: ManagerProjectsPageData } | { ok: false; error: string }> {
  const manager = await requireManager();
  const { organizationId } = manager;

  const name = input.name.trim();
  const code = input.code.trim().toUpperCase();
  const description = input.description.trim();
  const location = input.location.trim();
  const province = input.province.trim();
  const budget = Number(input.budget);
  const targetBeneficiaries = Number(input.targetBeneficiaries);

  if (!name) return { ok: false, error: "Project name is required." };
  if (!code) return { ok: false, error: "Project code is required." };
  if (!description) return { ok: false, error: "Project description is required." };
  if (!location) return { ok: false, error: "Location is required." };
  if (!(budget > 0)) return { ok: false, error: "Budget must be greater than 0 NPR." };

  const startDate = new Date(input.startDate);
  const endDate = new Date(input.endDate);
  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    return { ok: false, error: "Valid start and end dates are required." };
  }
  if (endDate < startDate) {
    return { ok: false, error: "End date must be on or after start date." };
  }

  const sector = categoryToSector[input.category] ?? "OTHER";

  const existingCode = await prisma.project.findUnique({
    where: { code },
    select: { id: true },
  });
  if (existingCode) {
    return { ok: false, error: `Project code "${code}" is already in use.` };
  }

  let assignedUserId = manager.id;
  if (input.managerId && input.managerId !== manager.id) {
    const memberUser = await prisma.user.findFirst({
      where: { id: input.managerId, organizationId, isActive: true },
      select: { id: true },
    });
    if (memberUser) {
      assignedUserId = memberUser.id;
    }
  }

  await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        organizationId,
        createdById: manager.id,
        code,
        name,
        description,
        sector,
        status: "ONGOING",
        province: province || null,
        location,
        budget,
        startDate,
        endDate,
      },
      select: { id: true },
    });

    await tx.projectMember.create({
      data: {
        projectId: created.id,
        userId: assignedUserId,
        role: "Project Manager",
      },
    });

    if (targetBeneficiaries > 0) {
      await tx.target.create({
        data: {
          projectId: created.id,
          createdById: manager.id,
          assignedToId: assignedUserId,
          code: `${code}-TGT-1`,
          title: "Direct Target Beneficiaries Reached",
          targetValue: targetBeneficiaries,
          unit: "people",
          deadline: endDate,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: manager.id,
        action: "Project created",
        module: "PROJECT",
        recordId: created.id,
        details: `${code} · ${name}`,
      },
    });
  });

  revalidatePath("/manager/projects");
  revalidatePath("/manager/dashboard");
  return { ok: true, data: await getManagerProjectsData() };
}

export async function updateManagerProjectAction(
  input: UpdateProjectInput
): Promise<{ ok: true; data: ManagerProjectsPageData } | { ok: false; error: string }> {
  const manager = await requireManager();
  const { organizationId } = manager;

  const name = input.name.trim();
  const location = input.location.trim();
  const description = input.description.trim();
  const budget = Number(input.budget);
  const endDate = new Date(input.endDate);

  if (!input.id) return { ok: false, error: "Project ID is required." };
  if (!name) return { ok: false, error: "Project title is required." };
  if (!location) return { ok: false, error: "Location is required." };
  if (!(budget > 0)) return { ok: false, error: "Budget must be greater than 0 NPR." };
  if (isNaN(endDate.getTime())) {
    return { ok: false, error: "Valid target completion date is required." };
  }

  const existing = await prisma.project.findFirst({
    where: { id: input.id, organizationId },
    select: { id: true, code: true },
  });
  if (!existing) {
    return { ok: false, error: "Project not found in your organization." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: existing.id },
      data: {
        name,
        status: uiStatusToDb(input.status),
        budget,
        location,
        endDate,
        description: description || null,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: manager.id,
        action: "Project updated",
        module: "PROJECT",
        recordId: existing.id,
        details: `${existing.code} · ${name}`,
      },
    });
  });

  revalidatePath("/manager/projects");
  revalidatePath("/manager/dashboard");
  return { ok: true, data: await getManagerProjectsData() };
}
