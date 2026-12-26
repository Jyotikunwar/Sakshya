"use server";

import { prisma } from "@/lib/prisma";
import { requireManager } from "@/lib/auth";
import { formatAuditDetails, npr, pct, timeAgo } from "@/lib/format";
import {
  computeBudgetedCostPerUnit,
  computeCostPerBeneficiary,
  computeCostPerResult,
  computeProjectProgressInt,
  computeRemainingCash,
  selectProjectProgressTargets,
} from "@/lib/metrics";
import type {
  DonorType,
  FundingStatus,
  NotificationType,
  ProjectSector,
} from "@/app/generated/prisma/client";
import type {
  DashboardApproval,
  DashboardData,
  DashboardNotice,
  FundingStatusLabel,
} from "@/lib/types/dashboard";

const fundingLabel: Record<FundingStatus, FundingStatusLabel> = {
  WAITING: "Pending",
  CONFIRMED: "Confirmed",
  DISPUTED: "Disputed",
  WITHDRAWN: "Withdrawn",
};

const donorKindLabel: Record<DonorType, string> = {
  INDIVIDUAL: "Individual donor",
  ORGANIZATION: "Donor organization",
  CORPORATE: "Corporate grant",
};

const sectorLabel: Record<ProjectSector, string> = {
  EDUCATION: "Education",
  HEALTH: "Health",
  WASH: "WASH",
  AGRICULTURE: "Agriculture",
  ENVIRONMENT: "Environment",
  LIVELIHOOD: "Livelihood",
  GENDER_EQUALITY: "Gender Equality",
  OTHER: "Other",
};

function mapNoticeType(type: NotificationType): DashboardNotice["type"] {
  if (type === "EXPENSE" || type === "FUNDING") {
    return "budget";
  }
  if (type === "ACTIVITY" || type === "TARGET" || type === "PROJECT") {
    return "activity";
  }
  return "approval";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function markManagerNotificationsReadAction(): Promise<void> {
  const manager = await requireManager();
  await prisma.notification.updateMany({
    where: { userId: manager.id, isRead: false },
    data: { isRead: true },
  });
}

export async function getDashboardData(): Promise<DashboardData> {
  // Login + role + organization check. Prisma bypasses Supabase RLS,
  // so every query below is explicitly scoped by organizationId.
  const manager = await requireManager();
  const { organizationId } = manager;
  const inOrg = { project: { organizationId } };

  const [
    projects,
    expenseByProject,
    sharedCostByProject,
    verifiedBeneficiariesAgg,
    fundingByStatus,
    recentFundingRows,
    logs,
    notifications,
    pendingExpenses,
    pendingActivityUpdates,
    pendingTargetUpdates,
    expenseCount,
    reportCount,
    goalCount,
  ] = await Promise.all([
    prisma.project.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        sector: true,
        status: true,
        budget: true,
        mainTargetId: true,
        targets: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            unit: true,
            weight: true,
            isMaster: true,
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
      where: { status: "APPROVED", ...inOrg },
      _sum: { amount: true },
    }),
    prisma.sharedCost.groupBy({
      by: ["projectId"],
      where: { status: "APPROVED", ...inOrg },
      _sum: { amount: true },
    }),
    prisma.activityUpdate.aggregate({
      where: { status: "VERIFIED", activity: inOrg },
      _sum: { participants: true },
    }),
    prisma.fundingRecord.groupBy({
      by: ["status"],
      where: inOrg,
      _sum: { amount: true },
    }),
    prisma.fundingRecord.findMany({
      where: inOrg,
      orderBy: { createdAt: "desc" },
      take: 3,
      select: {
        id: true,
        amount: true,
        status: true,
        donor: {
          select: {
            name: true,
            organizationName: true,
            type: true,
          },
        },
      },
    }),
    prisma.auditLog.findMany({
      where: { user: { organizationId } },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, action: true, module: true, details: true, createdAt: true },
    }),
    prisma.notification.findMany({
      where: { userId: manager.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, title: true, message: true, type: true, isRead: true, createdAt: true },
    }),
    prisma.expense.findMany({
      where: { status: "PENDING", ...inOrg },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        title: true,
        amount: true,
        createdAt: true,
        project: { select: { name: true } },
      },
    }),
    prisma.activityUpdate.findMany({
      where: { status: "PENDING", activity: inOrg },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        description: true,
        participants: true,
        createdAt: true,
        activity: {
          select: {
            title: true,
            project: { select: { name: true } },
          },
        },
      },
    }),
    prisma.targetUpdate.findMany({
      where: { status: "PENDING", target: inOrg },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        actualValue: true,
        createdAt: true,
        target: {
          select: {
            title: true,
            unit: true,
            project: { select: { name: true } },
          },
        },
      },
    }),
    prisma.expense.count({ where: { status: "PENDING", ...inOrg } }),
    prisma.activityUpdate.count({ where: { status: "PENDING", activity: inOrg } }),
    prisma.targetUpdate.count({ where: { status: "PENDING", target: inOrg } }),
  ]);

  // ---------- Expenses (approved direct + approved shared costs) ----------
  const spentByProject = new Map<string, number>();
  for (const e of expenseByProject) {
    spentByProject.set(
      e.projectId,
      (spentByProject.get(e.projectId) ?? 0) + Number(e._sum.amount ?? 0)
    );
  }
  for (const s of sharedCostByProject) {
    spentByProject.set(
      s.projectId,
      (spentByProject.get(s.projectId) ?? 0) + Number(s._sum.amount ?? 0)
    );
  }
  const totalExpenses = [...spentByProject.values()].reduce((a, b) => a + b, 0);
  const verifiedBeneficiaries = verifiedBeneficiariesAgg._sum.participants ?? 0;

  // ---------- Projects + target achievement ----------
  const projectProgressValues: number[] = [];

  const projectRows = projects.map((p) => {
    const goals = p.targets.map((t) => ({
      id: t.id,
      unit: t.unit,
      weight: t.weight,
      isMaster: t.isMaster,
      targetValue: Number(t.targetValue),
      verifiedActual: t.updates.reduce((sum, u) => sum + Number(u.actualValue), 0),
    }));

    const progressTargets = selectProjectProgressTargets(goals);
    const progress =
      progressTargets.length > 0
        ? computeProjectProgressInt(progressTargets)
        : p.status === "COMPLETED"
          ? 100
          : 0;

    if (progressTargets.length > 0) {
      projectProgressValues.push(progress);
    }

    const primary =
      (p.mainTargetId ? goals.find((g) => g.id === p.mainTargetId) : undefined) ??
      goals[0];
    const spent = spentByProject.get(p.id) ?? 0;

    return {
      id: p.id,
      name: p.name,
      sector: sectorLabel[p.sector],
      progress,
      budgetUsed: pct(spent, Number(p.budget)),
      unit: primary?.unit ?? "result",
      costPerResult: primary
        ? computeCostPerResult(spent, primary.verifiedActual)
        : null,
      budgetedCostPerUnit: primary
        ? computeBudgetedCostPerUnit(Number(p.budget), primary.targetValue)
        : null,
    };
  });

  // Never sum raw quantities across different target units (e.g. Units + Students);
  // average the unitless project progress percentages instead.
  const overallTargetAchievement =
    projectProgressValues.length > 0
      ? Math.round(
          projectProgressValues.reduce((s, v) => s + v, 0) /
            projectProgressValues.length
        )
      : 0;

  // ---------- Funding ----------
  const fundingSum = (s: FundingStatus) =>
    Number(fundingByStatus.find((f) => f.status === s)?._sum.amount ?? 0);
  const confirmed = fundingSum("CONFIRMED");
  const pending = fundingSum("WAITING");
  const disputed = fundingSum("DISPUTED");
  const remainingCash = computeRemainingCash(confirmed, totalExpenses);

  // ---------- Approvals ----------
  const approvalItems: DashboardApproval[] = [
    ...pendingExpenses.map((e) => ({
      id: `expense-${e.id}`,
      type: "Expense Request" as const,
      title: e.title,
      detail: `${e.project.name} · ${npr(Number(e.amount))}`,
      createdAt: e.createdAt,
    })),
    ...pendingActivityUpdates.map((a) => {
      const extra =
        a.participants !== null
          ? `${a.participants} participants`
          : a.description?.trim() ?? "";
      return {
        id: `activity-${a.id}`,
        type: "Activity Report" as const,
        title: a.activity.title,
        detail: extra ? `${a.activity.project.name} · ${extra}` : a.activity.project.name,
        createdAt: a.createdAt,
      };
    }),
    ...pendingTargetUpdates.map((g) => ({
      id: `goal-${g.id}`,
      type: "Goal Achievement" as const,
      title: g.target.title,
      detail: `${g.target.project.name} · ${Number(g.actualValue)} ${g.target.unit}`,
      createdAt: g.createdAt,
    })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 8)
    .map(({ createdAt: _createdAt, ...item }) => {
      void _createdAt;
      return item;
    });

  const now = new Date();
  const managerDisplayName = manager.name?.trim() || manager.email.split("@")[0];

  return {
    manager: {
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
    summary: {
      totalProjects: projects.length,
      ongoingProjects: projects.filter((p) => p.status === "ONGOING").length,
      completedProjects: projects.filter((p) => p.status === "COMPLETED").length,
      totalExpenses,
      targetAchievement: overallTargetAchievement,
      pendingApprovals: expenseCount + reportCount + goalCount,
      verifiedBeneficiaries,
      costPerBeneficiary: computeCostPerBeneficiary(
        totalExpenses,
        verifiedBeneficiaries
      ),
    },
    funding: {
      recorded: confirmed + pending + disputed,
      confirmed,
      pending,
      disputed,
      remainingCash,
    },
    projects: projectRows,
    approvals: { items: approvalItems, expenseCount, reportCount, goalCount },
    recentFunding: recentFundingRows.map((f) => ({
      id: f.id,
      source: f.donor.organizationName ?? f.donor.name,
      kind: donorKindLabel[f.donor.type],
      amount: Number(f.amount),
      status: fundingLabel[f.status],
    })),
    recentActivities: logs.map((l) => ({
      id: l.id,
      title: l.action.replaceAll("_", " "),
      detail: formatAuditDetails(l.action, l.details || l.module),
      time: timeAgo(l.createdAt, now),
    })),
  };
}
