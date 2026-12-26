"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireManager } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import {
  computeProjectProgressInt,
  computeRemainingCash,
  round2,
  selectProjectProgressTargets,
} from "@/lib/metrics";
import {
  computeNextProjectCodePreview,
  createProjectWithMasterTargets,
} from "@/lib/server/project-create-service";
import {
  evidenceFileNameFromUrl,
  signEvidenceUrlMap,
} from "@/lib/storage-evidence";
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
import type { Project, ProjectCategory } from "@/lib/projects-data";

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

// The detail page uses a smaller set of category labels than the project form.
function toProjectCategory(sector: ProjectSector): ProjectCategory {
  switch (sector) {
    case "HEALTH":
      return "Health & Nutrition";
    case "LIVELIHOOD":
      return "Skills & Livelihood";
    case "WASH":
      return "Water & Sanitation";
    case "AGRICULTURE":
    case "ENVIRONMENT":
      return "Climate & Agriculture";
    default:
      return "Education & Literacy";
  }
}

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
        district: true,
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
            weight: true,
            isMaster: true,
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
        role: "PROJECT_MANAGER",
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

  const nextProjectCodePreview = await computeNextProjectCodePreview(
    organizationId,
    projects.map((p) => p.code)
  );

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
    nextProjectCodePreview,
    projects: projects.map((p) => {
      const masterTargets = p.targets.filter((t) => t.isMaster);
      const progressTargets = selectProjectProgressTargets(p.targets);
      const computedProgress =
        progressTargets.length > 0
          ? computeProjectProgressInt(
              progressTargets.map((t) => ({
                weight: t.weight,
                targetValue: Number(t.targetValue),
                verifiedActual: t.updates.reduce(
                  (sum, u) => sum + Number(u.actualValue),
                  0
                ),
              }))
            )
          : p.status === "COMPLETED"
            ? 100
            : 0;

      const leadUser = p.members[0]?.user ?? p.createdBy;
      const primaryTarget = Number(p.targets[0]?.targetValue ?? 0);

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description ?? "",
        category: sectorToCategory[p.sector],
        location: p.location ?? "—",
        district: p.district ?? "—",
        province: p.province ?? "—",
        budget: Number(p.budget),
        spent: spentByProject.get(p.id) ?? 0,
        progress: computedProgress,
        status: dbStatusToUi(p.status),
        startDate: p.startDate.toISOString().slice(0, 10),
        endDate: p.endDate.toISOString().slice(0, 10),
        projectManager: leadUser.name?.trim() || leadUser.email,
        targetBeneficiaries: primaryTarget,
        masterTargetCount: masterTargets.length,
        masterTargetWeightTotal: masterTargets.reduce((sum, t) => sum + t.weight, 0),
        hasMasterTargets: masterTargets.length > 0,
      };
    }),
  };
}

/* ------------------------------------------------------------------ */
/* One project, with everything its detail page shows                  */
/* ------------------------------------------------------------------ */

export type ProjectEvidenceDoc = {
  id: string;
  title: string;
  fileName: string;
  fileType: "Photo" | "PDF Document" | "Attendance Sheet" | "Spreadsheet" | "Voucher / Bill";
  fileSize: string;
  url: string;
  projectName: string;
  activityCode: string;
  activityTitle: string;
  uploadedBy: string;
  uploadedDate: string;
  status: "Confirmed" | "Pending Review" | "Rejected";
  description: string;
};

export type ProjectClosureDetail = {
  confirmedFunding: number;
  approvedSpending: number;
  remainingBalance: number;
  pendingCount: number;
  closedRecord: {
    id: string;
    settlementMethod: string;
    agreementRef: string | null;
    decisionNotes: string;
    closedAt: string;
    closedByName: string;
  } | null;
};

export type ManagerProjectDetail = {
  project: Project;
  fieldEvidence: ProjectEvidenceDoc[];
  closureInfo: ProjectClosureDetail;
};

export type ProjectDetailResult =
  | { ok: true; data: ManagerProjectDetail }
  | { ok: false; error: string };

const fmtDay = (d: Date | null) =>
  d
    ? d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kathmandu",
      })
    : "Not set";

function fileLabel(url: string): string {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    return decodeURIComponent(parts.pop() ?? "file").replace(/^[0-9a-f-]{36}-/, "");
  } catch {
    const parts = url.split("?")[0].split("/").filter(Boolean);
    return parts.pop() ?? "file";
  }
}

function evidenceFileType(url: string, type: string): ProjectEvidenceDoc["fileType"] {
  if (type === "RECEIPT") return "Voucher / Bill";
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "webp", "gif", "heic"].includes(ext)) return "Photo";
  if (["xls", "xlsx", "csv"].includes(ext)) return "Spreadsheet";
  return "PDF Document";
}

export async function getManagerProjectDetail(
  projectId: string
): Promise<ProjectDetailResult> {
  try {
    const manager = await requireManager();
    const { organizationId } = manager;
    const wanted = String(projectId ?? "").trim();
    if (!wanted) return { ok: false, error: "Project not found." };

    const row = await prisma.project.findFirst({
      where: {
        organizationId,
        OR: [{ id: wanted }, { code: wanted.toUpperCase() }],
      },
      include: {
        createdBy: { select: { name: true, email: true } },
        members: {
          orderBy: { assignedAt: "asc" },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
          },
        },
        targets: {
          where: { status: { not: "CANCELLED" } },
          orderBy: { createdAt: "asc" },
          include: {
            updates: {
              where: { status: "VERIFIED" },
              select: { actualValue: true },
            },
          },
        },
        activities: {
          orderBy: { createdAt: "asc" },
          include: {
            assignedTo: { select: { name: true, email: true } },
          },
        },
      },
    });

    if (!row) {
      return { ok: false, error: "This project was not found in your organization." };
    }

    const [fundingRows, expenseRows, sharedCostRows, documentRows, evidenceRows, closureRow] = await Promise.all([
      prisma.fundingRecord.findMany({
        where: { projectId: row.id },
        orderBy: { createdAt: "desc" },
        include: { donor: { select: { name: true, organizationName: true } } },
      }),
      prisma.expense.findMany({
        where: { projectId: row.id, status: { not: "WITHDRAWN" } },
        orderBy: { expenseDate: "desc" },
        include: { createdBy: { select: { name: true, email: true } } },
      }),
      prisma.sharedCost.findMany({
        where: { projectId: row.id, status: { in: ["APPROVED", "PENDING"] } },
        select: { amount: true, status: true },
      }),
      prisma.projectDocument.findMany({
        where: { projectId: row.id },
        orderBy: { createdAt: "desc" },
        include: { uploadedBy: { select: { name: true, email: true } } },
      }),
      prisma.evidence.findMany({
        where: {
          OR: [
            { activity: { projectId: row.id } },
            { target: { projectId: row.id } },
            { activityUpdate: { activity: { projectId: row.id } } },
            { targetUpdate: { target: { projectId: row.id } } },
          ],
        },
        orderBy: { createdAt: "desc" },
        include: {
          activity: { select: { code: true, title: true } },
          activityUpdate: {
            select: { activity: { select: { code: true, title: true } } },
          },
          uploadedBy: { select: { name: true, email: true } },
        },
      }),
      prisma.projectClosure.findFirst({
        where: { projectId: row.id, status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        include: {
          approvedBy: { select: { name: true, email: true } },
          initiatedBy: { select: { name: true, email: true } },
        },
      }),
    ]);

    const masterTargets = row.targets.filter((t) => t.isMaster);
    const progressTargets = selectProjectProgressTargets(row.targets);
    const goals = row.targets.map((t) => {
      const actual = t.updates.reduce((sum, u) => sum + Number(u.actualValue), 0);
      return { target: Number(t.targetValue), actual };
    });
    const progress =
      progressTargets.length > 0
        ? computeProjectProgressInt(
            progressTargets.map((t) => ({
              weight: t.weight,
              targetValue: Number(t.targetValue),
              verifiedActual: t.updates.reduce(
                (sum, u) => sum + Number(u.actualValue),
                0
              ),
            }))
          )
        : row.status === "COMPLETED"
          ? 100
          : 0;

    const spent = expenseRows
      .filter((e) => e.status === "APPROVED")
      .reduce((sum, e) => sum + Number(e.amount), 0);

    const leadMember = row.members[0]?.user ?? row.createdBy;
    const projectName = row.name;

    const project: Project = {
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description ?? "No description recorded for this project.",
      category: toProjectCategory(row.sector),
      location: row.location ?? row.district ?? "—",
      district: row.district ?? undefined,
      province: row.province ?? "—",
      budget: Number(row.budget),
      spent,
      progress,
      status: dbStatusToUi(row.status),
      startDate: fmtDay(row.startDate),
      endDate: fmtDay(row.endDate),
      projectManager: leadMember?.name?.trim() || leadMember?.email || "—",
      targetBeneficiaries: goals[0]?.target ?? 0,
      hasMasterTargets: masterTargets.length > 0,
      masterTargetCount: masterTargets.length,
      targets: row.targets.map((t) => {
        const actual = t.updates.reduce((sum, u) => sum + Number(u.actualValue), 0);
        const target = Number(t.targetValue);
        const overdue = t.deadline ? t.deadline.getTime() < Date.now() : false;
        return {
          id: t.id,
          indicator: t.title,
          target,
          actual,
          unit: t.unit,
          level: t.level === "OUTCOME" ? "Outcome" : "Output",
          weight: t.weight,
          isMaster: t.isMaster,
          status:
            target > 0 && actual >= target
              ? "Achieved"
              : overdue
                ? "Behind"
                : "On Track",
        };
      }),
      activities: row.activities.map((a) => ({
        id: a.id,
        code: a.code,
        title: a.title,
        assignedStaff: a.assignedTo?.name ?? a.assignedTo?.email ?? "Unassigned",
        dueDate: fmtDay(a.endDate),
        progress:
          a.status === "COMPLETED" || a.status === "VERIFIED"
            ? 100
            : a.status === "IN_PROGRESS" || a.status === "PENDING_REVIEW"
              ? 50
              : 0,
        status:
          a.status === "COMPLETED" || a.status === "VERIFIED"
            ? "Completed"
            : a.status === "IN_PROGRESS" || a.status === "PENDING_REVIEW"
              ? "In Progress"
              : "Pending",
      })),
      funding: fundingRows.map((f) => ({
        id: f.id,
        donor: f.donor.organizationName ?? f.donor.name,
        pledgedAmount: Number(f.amount),
        receivedAmount: f.status === "CONFIRMED" ? Number(f.amount) : 0,
        status: f.status === "CONFIRMED" ? "Verified" : "Pending",
        date: fmtDay(f.receivedDate ?? f.createdAt),
        agreementDoc: f.paymentProofName ?? "No proof uploaded",
      })),
      expenses: expenseRows.map((e) => ({
        id: e.id,
        code: e.referenceNo,
        title: e.title,
        category: e.category,
        amount: Number(e.amount),
        date: fmtDay(e.expenseDate),
        submittedBy: e.createdBy.name ?? e.createdBy.email,
        status: e.status === "APPROVED" ? "Approved" : "Pending",
      })),
      team: row.members.map((m) => ({
        id: m.user.id,
        name: m.user.name ?? m.user.email,
        role: m.role ?? "Team member",
        email: m.user.email,
        phone: m.user.phone ?? "",
      })),
      documents: documentRows.map((d) => ({
        id: d.id,
        title: d.name,
        category: d.type.replaceAll("_", " "),
        fileName: fileLabel(d.fileUrl),
        size: "Stored file",
        date: fmtDay(d.createdAt),
      })),
    };

    const signedMap = await signEvidenceUrlMap(evidenceRows.map((e) => e.fileUrl));

    const fieldEvidence: ProjectEvidenceDoc[] = evidenceRows.map((e) => {
      const activity = e.activity ?? e.activityUpdate?.activity ?? null;
      return {
        id: e.id,
        title: e.title,
        fileName: evidenceFileNameFromUrl(e.fileUrl),
        fileType: evidenceFileType(e.fileUrl, e.type),
        fileSize: "",
        url: signedMap.get(e.fileUrl) ?? e.fileUrl,
        projectName,
        activityCode: activity?.code ?? "Project",
        activityTitle: activity?.title ?? "Project wide",
        uploadedBy: e.uploadedBy.name ?? e.uploadedBy.email,
        uploadedDate: fmtDay(e.createdAt),
        status:
          e.status === "VERIFIED"
            ? "Confirmed"
            : e.status === "REJECTED"
              ? "Rejected"
              : "Pending Review",
        description: e.description ?? e.title,
      };
    });

    const confirmedFundingTotal = round2(
      fundingRows
        .filter((f) => f.status === "CONFIRMED")
        .reduce((sum, f) => sum + Number(f.amount), 0)
    );
    const approvedSharedTotal = round2(
      sharedCostRows
        .filter((s) => s.status === "APPROVED")
        .reduce((sum, s) => sum + Number(s.amount), 0)
    );
    const approvedSpendingTotal = round2(spent + approvedSharedTotal);
    const pendingCountTotal =
      expenseRows.filter((e) => e.status === "PENDING").length +
      sharedCostRows.filter((s) => s.status === "PENDING").length;

    const closureInfo: ProjectClosureDetail = {
      confirmedFunding: confirmedFundingTotal,
      approvedSpending: approvedSpendingTotal,
      remainingBalance: computeRemainingCash(
        confirmedFundingTotal,
        approvedSpendingTotal
      ),
      pendingCount: pendingCountTotal,
      closedRecord: closureRow
        ? {
            id: closureRow.id,
            settlementMethod: closureRow.settlementMethod,
            agreementRef: closureRow.agreementRef,
            decisionNotes: closureRow.decisionNotes,
            closedAt: fmtDay(closureRow.closedAt ?? closureRow.createdAt),
            closedByName:
              closureRow.approvedBy?.name ??
              closureRow.approvedBy?.email ??
              closureRow.initiatedBy.name ??
              closureRow.initiatedBy.email,
          }
        : null,
    };

    return { ok: true, data: { project, fieldEvidence, closureInfo } };
  } catch (e) {
    console.error("getManagerProjectDetail", e);
    return { ok: false, error: "Could not load this project. Please try again." };
  }
}

export type CreateProjectActionResult =
  | {
      ok: true;
      data: ManagerProjectsPageData;
      createdProject: {
        id: string;
        code: string;
        name: string;
        targetCount: number;
      };
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string>;
      targetErrors?: Record<number, Record<string, string>>;
    };

export async function createManagerProjectAction(
  input: CreateProjectInput
): Promise<CreateProjectActionResult> {
  try {
    const actor = await getCurrentUser();
    const result = await createProjectWithMasterTargets(actor, input);
    if (!result.ok) {
      return result;
    }

    revalidatePath("/manager/projects");
    revalidatePath("/manager/dashboard");
    revalidatePath("/manager/target");
    revalidatePath("/manager/activities");

    return {
      ok: true,
      data: await getManagerProjectsData(),
      createdProject: result.project,
    };
  } catch (err) {
    console.error("createManagerProjectAction", err);
    return {
      ok: false,
      error: "Could not create project. Your entered values are still preserved — please try again.",
    };
  }
}

export async function updateManagerProjectAction(
  input: UpdateProjectInput
): Promise<{ ok: true; data: ManagerProjectsPageData } | { ok: false; error: string }> {
  const manager = await requireManager();
  const { organizationId } = manager;

  const name = input.name.trim();
  const location = input.location.trim();
  const district = input.district !== undefined ? input.district.trim() : undefined;
  const description = input.description.trim();
  const budget = Number(input.budget);
  const endDate = new Date(`${input.endDate}T00:00:00.000Z`);

  if (!input.id) return { ok: false, error: "Project ID is required." };
  if (!name) return { ok: false, error: "Project title is required." };
  if (!location) return { ok: false, error: "Location is required." };
  if (district !== undefined && !district) {
    return { ok: false, error: "District is required." };
  }
  if (!(budget > 0)) return { ok: false, error: "Budget must be greater than 0 NPR." };
  if (isNaN(endDate.getTime())) {
    return { ok: false, error: "Valid target completion date is required." };
  }

  const existing = await prisma.project.findFirst({
    where: { id: input.id, organizationId },
    select: {
      id: true,
      code: true,
      budget: true,
      allocatedBudget: true,
      startDate: true,
      district: true,
    },
  });
  if (!existing) {
    return { ok: false, error: "Project not found in your organization." };
  }

  if (endDate <= existing.startDate) {
    return {
      ok: false,
      error: "Project end date must be after the project start date.",
    };
  }

  const [approvedExpenseAgg, activityAgg] = await Promise.all([
    prisma.expense.aggregate({
      where: { projectId: existing.id, status: "APPROVED" },
      _sum: { amount: true },
    }),
    prisma.activity.aggregate({
      where: { projectId: existing.id },
      _sum: { allocatedBudget: true },
    }),
  ]);
  const approvedSpend = Number(approvedExpenseAgg._sum.amount ?? 0);
  const allocatedBudget = Number(existing.allocatedBudget);
  const activityBudgetSum = Number(activityAgg._sum.allocatedBudget ?? 0);
  const previousBudget = Number(existing.budget);

  if (budget < approvedSpend) {
    return {
      ok: false,
      error: `Project budget cannot be reduced below already approved expenses (NPR ${approvedSpend.toLocaleString("en-IN")}).`,
    };
  }
  if (budget < allocatedBudget) {
    return {
      ok: false,
      error: `Project budget cannot be less than confirmed funding already allocated to this project (NPR ${allocatedBudget.toLocaleString("en-IN")}).`,
    };
  }
  if (budget < activityBudgetSum) {
    return {
      ok: false,
      error: `Project budget cannot be less than activity budgets already allocated (NPR ${activityBudgetSum.toLocaleString("en-IN")}).`,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: existing.id },
      data: {
        name,
        status: uiStatusToDb(input.status),
        budget,
        location,
        ...(district ? { district } : {}),
        endDate,
        description: description || null,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: manager.id,
        action: previousBudget !== budget ? "Project budget updated" : "Project updated",
        module: "PROJECT",
        recordId: existing.id,
        details: JSON.stringify({
          projectCode: existing.code,
          projectName: name,
          previousBudget,
          newBudget: budget,
        }),
      },
    });
  });

  revalidatePath("/manager/projects");
  revalidatePath("/manager/dashboard");
  return { ok: true, data: await getManagerProjectsData() };
}
