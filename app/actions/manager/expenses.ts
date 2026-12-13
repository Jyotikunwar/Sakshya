"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import type { Prisma } from "@/app/generated/prisma/client";
import { revalidateFinanceFlowPaths } from "@/lib/revalidation";
import {
  computeBudgetMetrics,
  computeFundingOverview,
  round2,
  type FundingOverview,
} from "@/lib/budget-metrics";

/* ------------------------------------------------------------------ */
/* Types (page.tsx imports these with `import type`)                   */
/* ------------------------------------------------------------------ */

export type ExpenseStatus = "Pending" | "Approved" | "Rejected";

export type ActivityBudgetInfo = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  allocatedBudget: number;
  approvedExpenses: number;
  pendingExpenses: number;
  remainingBudget: number;
  utilizationPct: number;
  isOverrun: boolean;
  overrunAmount: number;
  status: string;
};

export type ProjectInfo = {
  id: string;
  code: string;
  name: string;
  budget: number; // planned/approved budget, NPR
  allocatedBudget: number; // allocated from confirmed funding, NPR
  confirmedFunding: number; // NPR, confirmed directly on project
  approvedExpenses: number;
  pendingExpenses: number;
  remainingBudget: number; // allocatedBudget - approvedExpenses
  utilizationPct: number;
  isOverrun: boolean;
  overrunAmount: number;
  allocatedToActivities: number;
  unallocatedForActivities: number;
  startDate: string; // yyyy-mm-dd
  endDate: string; // yyyy-mm-dd
  status: string;
};

export type ExpenseLink =
  | { kind: "activity"; id: string; code: string; name: string }
  | { kind: "shared"; category: string };

export type Expense = {
  id: string;
  code: string;
  title: string;
  description?: string;
  projectId: string;
  activityId: string | null;
  link: ExpenseLink;
  category: string;
  amount: number; // NPR
  payee: string;
  invoiceRef: string;
  billFile: string;
  billUrl: string | null;
  recordedById: string;
  recordedBy: string;
  recordedByRole: string;
  claimedBy?: string;
  date: string; // yyyy-mm-dd
  status: ExpenseStatus;
  reviewedBy?: string;
  reviewedOn?: string;
  rejectionReason?: string;
  notes?: string;
};

export type ExpensePageData = {
  currentUser: { id: string; name: string };
  fundingOverview: FundingOverview;
  projects: ProjectInfo[];
  activities: ActivityBudgetInfo[];
  expenses: Expense[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers (private to server module)                                  */
/* ------------------------------------------------------------------ */

class ActionError extends Error {}

const ROLE_LABEL: Record<string, string> = {
  FINANCE_OFFICER: "Finance Officer",
  FINANCE_MANAGER: "Finance Manager",
  PROJECT_MANAGER: "Project Manager",
  SUPER_ADMIN: "Admin",
  STAFF: "Field Staff",
  DONOR: "Donor",
};

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;

async function requireManagerAuth(): Promise<
  | { ok: false; error: string }
  | { ok: true; user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>> }
> {
  const user = await getCurrentUser();
  if (!user || !user.isActive) {
    return { ok: false, error: "You must be signed in." };
  }
  if (user.role !== "PROJECT_MANAGER" && user.role !== "SUPER_ADMIN") {
    return {
      ok: false,
      error: "Only a Project Manager can manage budgets and expenses.",
    };
  }
  if (user.role !== "SUPER_ADMIN" && !user.organizationId) {
    return { ok: false, error: "Your account is not linked to an organization." };
  }
  return { ok: true, user };
}

const projectScope = (u: {
  role: string;
  organizationId: string | null;
}): Prisma.ProjectWhereInput =>
  u.role === "SUPER_ADMIN"
    ? {}
    : { organizationId: u.organizationId ?? "__none__" };

const errMsg = (e: unknown) =>
  e instanceof ActionError ? e.message : "Something went wrong. Please try again.";

function billFileName(url: string | null): string {
  if (!url) return "No bill attached";
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    return last
      ? decodeURIComponent(last).replace(/^[0-9a-f-]{36}-/, "")
      : "Bill";
  } catch {
    return url.split("?")[0].split("/").pop() || "Bill";
  }
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getExpensePageData(): Promise<ActionResult<ExpensePageData>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const [projectRows, activityRows, fundingRows, expenseRows] = await Promise.all([
      prisma.project.findMany({
        where: { ...scope, status: { not: "CANCELLED" } },
        select: {
          id: true,
          code: true,
          name: true,
          budget: true,
          allocatedBudget: true,
          startDate: true,
          endDate: true,
          status: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.activity.findMany({
        where: { project: { ...scope, status: { not: "CANCELLED" } } },
        select: {
          id: true,
          code: true,
          title: true,
          projectId: true,
          allocatedBudget: true,
          status: true,
          project: { select: { name: true, code: true } },
        },
        orderBy: [{ project: { code: "asc" } }, { code: "asc" }],
      }),
      prisma.fundingRecord.groupBy({
        by: ["projectId"],
        where: { status: "CONFIRMED", project: scope },
        _sum: { amount: true },
      }),
      prisma.expense.findMany({
        where: { project: scope, status: { not: "WITHDRAWN" } },
        orderBy: { expenseDate: "desc" },
        include: {
          createdBy: { select: { id: true, name: true, email: true, role: true } },
          claimedBy: { select: { name: true, email: true } },
          reviewedBy: { select: { name: true, email: true } },
          activity: { select: { id: true, code: true, title: true } },
        },
      }),
    ]);

    const fundingByProject = new Map(
      fundingRows.map((f) => [f.projectId, Number(f._sum.amount ?? 0)])
    );
    const totalConfirmedFunding = round2(
      fundingRows.reduce((sum, f) => sum + Number(f._sum.amount ?? 0), 0)
    );

    const expenses: Expense[] = expenseRows.map((e) => ({
      id: e.id,
      code: e.referenceNo,
      title: e.title,
      description: e.description ?? undefined,
      projectId: e.projectId,
      activityId: e.activityId ?? null,
      link: e.activity
        ? {
            kind: "activity",
            id: e.activity.id,
            code: e.activity.code,
            name: e.activity.title,
          }
        : { kind: "shared", category: e.sharedCategory || e.category },
      category: e.category,
      amount: Number(e.amount),
      payee: e.payee ?? "Not recorded",
      invoiceRef: e.invoiceRef ?? "Not recorded",
      billFile: billFileName(e.billUrl),
      billUrl: e.billUrl,
      recordedById: e.createdBy.id,
      recordedBy: e.createdBy.name ?? e.createdBy.email,
      recordedByRole: ROLE_LABEL[e.createdBy.role] ?? "Finance",
      claimedBy: e.claimedBy ? e.claimedBy.name ?? e.claimedBy.email : undefined,
      date: isoDay(e.expenseDate),
      status:
        e.status === "APPROVED"
          ? "Approved"
          : e.status === "REJECTED"
          ? "Rejected"
          : "Pending",
      reviewedBy: e.reviewedBy ? e.reviewedBy.name ?? e.reviewedBy.email : undefined,
      reviewedOn: e.reviewedAt ? isoDay(e.reviewedAt) : undefined,
      rejectionReason: e.status === "REJECTED" ? e.reviewNote ?? undefined : undefined,
      notes: e.notes ?? undefined,
    }));

    const activityApproved = new Map<string, number>();
    const activityPending = new Map<string, number>();
    const projectApproved = new Map<string, number>();
    const projectPending = new Map<string, number>();

    for (const exp of expenses) {
      if (exp.status === "Approved") {
        projectApproved.set(
          exp.projectId,
          (projectApproved.get(exp.projectId) ?? 0) + exp.amount
        );
        if (exp.activityId) {
          activityApproved.set(
            exp.activityId,
            (activityApproved.get(exp.activityId) ?? 0) + exp.amount
          );
        }
      } else if (exp.status === "Pending" && exp.amount > 0) {
        projectPending.set(
          exp.projectId,
          (projectPending.get(exp.projectId) ?? 0) + exp.amount
        );
        if (exp.activityId) {
          activityPending.set(
            exp.activityId,
            (activityPending.get(exp.activityId) ?? 0) + exp.amount
          );
        }
      }
    }

    const activitySumByProject = new Map<string, number>();
    const activities: ActivityBudgetInfo[] = activityRows.map((a) => {
      const alloc = Number(a.allocatedBudget);
      activitySumByProject.set(
        a.projectId,
        (activitySumByProject.get(a.projectId) ?? 0) + alloc
      );
      const metrics = computeBudgetMetrics({
        allocatedBudget: alloc,
        approvedExpenses: activityApproved.get(a.id) ?? 0,
        pendingExpenses: activityPending.get(a.id) ?? 0,
      });

      return {
        id: a.id,
        code: a.code,
        title: a.title,
        projectId: a.projectId,
        projectName: a.project.name,
        projectCode: a.project.code,
        allocatedBudget: metrics.allocatedBudget,
        approvedExpenses: metrics.approvedExpenses,
        pendingExpenses: metrics.pendingExpenses,
        remainingBudget: metrics.remainingBudget,
        utilizationPct: metrics.utilizationPct,
        isOverrun: metrics.isOverrun,
        overrunAmount: metrics.overrunAmount,
        status: a.status,
      };
    });

    const projects: ProjectInfo[] = projectRows.map((p) => {
      const alloc = Number(p.allocatedBudget);
      const actSum = round2(activitySumByProject.get(p.id) ?? 0);
      const metrics = computeBudgetMetrics({
        allocatedBudget: alloc,
        approvedExpenses: projectApproved.get(p.id) ?? 0,
        pendingExpenses: projectPending.get(p.id) ?? 0,
      });

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        budget: Number(p.budget),
        allocatedBudget: metrics.allocatedBudget,
        confirmedFunding: fundingByProject.get(p.id) ?? 0,
        approvedExpenses: metrics.approvedExpenses,
        pendingExpenses: metrics.pendingExpenses,
        remainingBudget: metrics.remainingBudget,
        utilizationPct: metrics.utilizationPct,
        isOverrun: metrics.isOverrun,
        overrunAmount: metrics.overrunAmount,
        allocatedToActivities: actSum,
        unallocatedForActivities: round2(metrics.allocatedBudget - actSum),
        startDate: isoDay(p.startDate),
        endDate: isoDay(p.endDate),
        status: p.status,
      };
    });

    const fundingOverview = computeFundingOverview({
      totalConfirmedFunding,
      projects: projects.map((p) => ({
        plannedBudget: p.budget,
        allocatedBudget: p.allocatedBudget,
      })),
      expenses: expenses.map((e) => ({ status: e.status, amount: e.amount })),
    });

    return {
      ok: true,
      data: {
        currentUser: { id: me.id, name: me.name ?? me.email },
        fundingOverview,
        projects,
        activities,
        expenses,
      },
    };
  } catch (e) {
    console.error("getExpensePageData", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Project Budget Allocation & Adjustment                              */
/* ------------------------------------------------------------------ */

export async function allocateProjectBudget(
  projectId: string,
  amountInput: number,
  note?: string
): Promise<ActionResult<{ projectName: string; allocatedBudget: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const amount = round2(Number(amountInput));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Budget allocation must be greater than 0 NPR." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const [project, allProjects, confirmedAgg] = await Promise.all([
        tx.project.findFirst({
          where: { id: projectId, ...scope, status: { not: "CANCELLED" } },
          select: { id: true, code: true, name: true, budget: true, allocatedBudget: true },
        }),
        tx.project.findMany({
          where: { ...scope, status: { not: "CANCELLED" } },
          select: { id: true, budget: true, allocatedBudget: true },
        }),
        tx.fundingRecord.aggregate({
          where: { status: "CONFIRMED", project: scope },
          _sum: { amount: true },
        }),
      ]);

      if (!project) throw new ActionError("Project not found.");
      const prevAllocated = Number(project.allocatedBudget);
      if (prevAllocated > 0) {
        throw new ActionError(
          `${project.name} already has an allocated budget (${npr(prevAllocated)}). Use Adjust Budget instead.`
        );
      }

      const plannedProjectBudget = Number(project.budget);
      if (plannedProjectBudget > 0 && amount > plannedProjectBudget) {
        throw new ActionError(
          `Allocation (${npr(amount)}) cannot exceed ${project.name}'s approved project budget (${npr(plannedProjectBudget)}).`
        );
      }

      const totalConfirmed = Number(confirmedAgg._sum.amount ?? 0);
      const currentOrgAllocated = allProjects.reduce(
        (sum, p) => sum + Number(p.allocatedBudget),
        0
      );
      const totalOrgApprovedBudget = allProjects.reduce(
        (sum, p) => sum + Number(p.budget),
        0
      );

      if (round2(currentOrgAllocated + amount) > round2(totalConfirmed)) {
        const available = round2(Math.max(0, totalConfirmed - currentOrgAllocated));
        throw new ActionError(
          `Allocation exceeds unallocated confirmed funding (${npr(available)} available).`
        );
      }
      if (
        totalOrgApprovedBudget > 0 &&
        round2(currentOrgAllocated + amount) > round2(totalOrgApprovedBudget)
      ) {
        throw new ActionError(
          `Total project allocations cannot exceed the organization's approved budget (${npr(totalOrgApprovedBudget)}).`
        );
      }

      await tx.project.update({
        where: { id: project.id },
        data: { allocatedBudget: amount },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "ALLOCATE_PROJECT_BUDGET",
          module: "BUDGET",
          recordId: project.id,
          details: JSON.stringify({
            projectCode: project.code,
            projectName: project.name,
            previousBudget: prevAllocated,
            newBudget: amount,
            note: note?.trim() || null,
          }),
        },
      });

      return { projectName: project.name, allocatedBudget: amount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("allocateProjectBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function adjustProjectBudget(
  projectId: string,
  newAmountInput: number,
  reason: string
): Promise<ActionResult<{ projectName: string; allocatedBudget: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const newAmount = round2(Number(newAmountInput));
    if (!Number.isFinite(newAmount) || newAmount < 0) {
      return { ok: false, error: "Adjusted budget cannot be negative." };
    }
    const cleanedReason = reason.trim();
    if (!cleanedReason) {
      return { ok: false, error: "A reason is required to adjust a project budget." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const [project, allProjects, confirmedAgg, activityAgg] = await Promise.all([
        tx.project.findFirst({
          where: { id: projectId, ...scope, status: { not: "CANCELLED" } },
          select: { id: true, code: true, name: true, budget: true, allocatedBudget: true },
        }),
        tx.project.findMany({
          where: { ...scope, status: { not: "CANCELLED" } },
          select: { id: true, budget: true, allocatedBudget: true },
        }),
        tx.fundingRecord.aggregate({
          where: { status: "CONFIRMED", project: scope },
          _sum: { amount: true },
        }),
        tx.activity.aggregate({
          where: { projectId },
          _sum: { allocatedBudget: true },
        }),
      ]);

      if (!project) throw new ActionError("Project not found.");
      const prevAllocated = Number(project.allocatedBudget);
      const activitySum = round2(Number(activityAgg._sum.allocatedBudget ?? 0));
      if (newAmount < activitySum) {
        throw new ActionError(
          `Cannot reduce project budget below the ${npr(activitySum)} already allocated to its activities.`
        );
      }

      const plannedProjectBudget = Number(project.budget);
      if (plannedProjectBudget > 0 && newAmount > plannedProjectBudget) {
        throw new ActionError(
          `Adjusted budget (${npr(newAmount)}) cannot exceed ${project.name}'s approved budget (${npr(plannedProjectBudget)}).`
        );
      }

      const totalConfirmed = Number(confirmedAgg._sum.amount ?? 0);
      const otherOrgAllocated = allProjects
        .filter((p) => p.id !== project.id)
        .reduce((sum, p) => sum + Number(p.allocatedBudget), 0);
      const totalOrgApprovedBudget = allProjects.reduce(
        (sum, p) => sum + Number(p.budget),
        0
      );

      if (round2(otherOrgAllocated + newAmount) > round2(totalConfirmed)) {
        const maxAllowed = round2(Math.max(0, totalConfirmed - otherOrgAllocated));
        throw new ActionError(
          `Total project allocations cannot exceed confirmed funding. Maximum for this project is ${npr(maxAllowed)}.`
        );
      }
      if (
        totalOrgApprovedBudget > 0 &&
        round2(otherOrgAllocated + newAmount) > round2(totalOrgApprovedBudget)
      ) {
        throw new ActionError(
          `Total project allocations cannot exceed the organization's approved budget (${npr(totalOrgApprovedBudget)}).`
        );
      }

      await tx.project.update({
        where: { id: project.id },
        data: { allocatedBudget: newAmount },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "ADJUST_PROJECT_BUDGET",
          module: "BUDGET",
          recordId: project.id,
          details: JSON.stringify({
            projectCode: project.code,
            projectName: project.name,
            previousBudget: prevAllocated,
            newBudget: newAmount,
            reason: cleanedReason,
          }),
        },
      });

      return { projectName: project.name, allocatedBudget: newAmount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("adjustProjectBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Activity Budget Allocation & Adjustment                             */
/* ------------------------------------------------------------------ */

export async function allocateActivityBudget(
  activityId: string,
  amountInput: number,
  note?: string
): Promise<ActionResult<{ activityTitle: string; allocatedBudget: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const amount = round2(Number(amountInput));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Activity budget must be greater than 0 NPR." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const activity = await tx.activity.findFirst({
        where: {
          id: activityId,
          project: { ...scope, status: { not: "CANCELLED" } },
        },
        select: {
          id: true,
          code: true,
          title: true,
          projectId: true,
          allocatedBudget: true,
          project: { select: { name: true, allocatedBudget: true } },
        },
      });
      if (!activity) throw new ActionError("Activity not found.");

      const prevAllocated = Number(activity.allocatedBudget);
      if (prevAllocated > 0) {
        throw new ActionError(
          `${activity.code} already has an allocated budget (${npr(prevAllocated)}). Use Adjust Budget instead.`
        );
      }

      const projectAllocated = Number(activity.project.allocatedBudget);
      if (projectAllocated <= 0) {
        throw new ActionError(
          `Allocate confirmed funding to ${activity.project.name} before dividing it among activities.`
        );
      }

      const siblingAgg = await tx.activity.aggregate({
        where: { projectId: activity.projectId, id: { not: activity.id } },
        _sum: { allocatedBudget: true },
      });
      const siblingSum = Number(siblingAgg._sum.allocatedBudget ?? 0);
      if (round2(siblingSum + amount) > round2(projectAllocated)) {
        const available = round2(Math.max(0, projectAllocated - siblingSum));
        throw new ActionError(
          `Activity allocations exceed ${activity.project.name}'s budget. Available for activities: ${npr(available)}.`
        );
      }

      await tx.activity.update({
        where: { id: activity.id },
        data: { allocatedBudget: amount },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "ALLOCATE_ACTIVITY_BUDGET",
          module: "BUDGET",
          recordId: activity.id,
          details: JSON.stringify({
            projectId: activity.projectId,
            projectName: activity.project.name,
            activityCode: activity.code,
            activityTitle: activity.title,
            previousBudget: prevAllocated,
            newBudget: amount,
            note: note?.trim() || null,
          }),
        },
      });

      return { activityTitle: activity.title, allocatedBudget: amount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("allocateActivityBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function adjustActivityBudget(
  activityId: string,
  newAmountInput: number,
  reason: string
): Promise<ActionResult<{ activityTitle: string; allocatedBudget: number }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const newAmount = round2(Number(newAmountInput));
    if (!Number.isFinite(newAmount) || newAmount < 0) {
      return { ok: false, error: "Activity budget cannot be negative." };
    }
    const cleanedReason = reason.trim();
    if (!cleanedReason) {
      return { ok: false, error: "A reason is required to adjust an activity budget." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const activity = await tx.activity.findFirst({
        where: {
          id: activityId,
          project: { ...scope, status: { not: "CANCELLED" } },
        },
        select: {
          id: true,
          code: true,
          title: true,
          projectId: true,
          allocatedBudget: true,
          project: { select: { name: true, allocatedBudget: true } },
        },
      });
      if (!activity) throw new ActionError("Activity not found.");

      const prevAllocated = Number(activity.allocatedBudget);
      const projectAllocated = Number(activity.project.allocatedBudget);

      const siblingAgg = await tx.activity.aggregate({
        where: { projectId: activity.projectId, id: { not: activity.id } },
        _sum: { allocatedBudget: true },
      });
      const siblingSum = Number(siblingAgg._sum.allocatedBudget ?? 0);
      if (round2(siblingSum + newAmount) > round2(projectAllocated)) {
        const maxAllowed = round2(Math.max(0, projectAllocated - siblingSum));
        throw new ActionError(
          `Total activity budgets cannot exceed ${activity.project.name}'s allocated budget (${npr(projectAllocated)}). Maximum for ${activity.code}: ${npr(maxAllowed)}.`
        );
      }

      await tx.activity.update({
        where: { id: activity.id },
        data: { allocatedBudget: newAmount },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "ADJUST_ACTIVITY_BUDGET",
          module: "BUDGET",
          recordId: activity.id,
          details: JSON.stringify({
            projectId: activity.projectId,
            projectName: activity.project.name,
            activityCode: activity.code,
            activityTitle: activity.title,
            previousBudget: prevAllocated,
            newBudget: newAmount,
            reason: cleanedReason,
          }),
        },
      });

      return { activityTitle: activity.title, allocatedBudget: newAmount };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("adjustActivityBudget", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Approve                                                             */
/* ------------------------------------------------------------------ */

export async function approveExpense(
  expenseId: string,
  acknowledgeOverspend: boolean
): Promise<ActionResult<{ code: string; amount: number; projectName: string }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const out = await prisma.$transaction(async (tx) => {
      const e = await tx.expense.findFirst({
        where: { id: expenseId, project: scope },
        include: {
          project: {
            select: { id: true, name: true, allocatedBudget: true },
          },
          activity: {
            select: { id: true, code: true, title: true, allocatedBudget: true },
          },
        },
      });
      if (!e) throw new ActionError("Expense not found.");
      if (e.status !== "PENDING") {
        throw new ActionError("This expense was already reviewed.");
      }
      if (e.createdById === me.id) {
        throw new ActionError(
          "You recorded this expense yourself, so another manager must approve it."
        );
      }
      if (!e.billUrl) {
        throw new ActionError(
          "This expense has no bill attached, so it cannot be approved."
        );
      }

      const amount = Number(e.amount);
      const [projectApprovedAgg, orgFundingAgg, activityApprovedAgg] = await Promise.all([
        tx.expense.aggregate({
          where: { projectId: e.projectId, status: "APPROVED" },
          _sum: { amount: true },
        }),
        tx.fundingRecord.aggregate({
          where: { status: "CONFIRMED", project: scope },
          _sum: { amount: true },
        }),
        e.activityId
          ? tx.expense.aggregate({
              where: { activityId: e.activityId, status: "APPROVED" },
              _sum: { amount: true },
            })
          : Promise.resolve({ _sum: { amount: null } }),
      ]);

      const projectApproved = Number(projectApprovedAgg._sum.amount ?? 0);
      const projectAllocated = Number(e.project.allocatedBudget);
      const orgConfirmed = Number(orgFundingAgg._sum.amount ?? 0);
      const activityApproved = Number(activityApprovedAgg._sum.amount ?? 0);
      const activityAllocated = e.activity ? Number(e.activity.allocatedBudget) : 0;

      const exceedsProjectBudget =
        projectAllocated > 0
          ? round2(projectApproved + amount) > round2(projectAllocated)
          : round2(projectApproved + amount) > round2(orgConfirmed);
      const exceedsActivityBudget =
        e.activity && activityAllocated > 0
          ? round2(activityApproved + amount) > round2(activityAllocated)
          : false;
      const exceeds = exceedsProjectBudget || exceedsActivityBudget;

      if (exceeds && !acknowledgeOverspend) {
        throw new ActionError(
          "Spending will exceed the allocated budget. Tick the acknowledgement box first."
        );
      }

      const changed = await tx.expense.updateMany({
        where: { id: e.id, status: "PENDING" },
        data: {
          status: "APPROVED",
          reviewedById: me.id,
          reviewedAt: new Date(),
          reviewNote: null,
        },
      });
      if (changed.count !== 1) {
        throw new ActionError("This expense was already reviewed.");
      }

      await tx.notification.create({
        data: {
          userId: e.createdById,
          title: "Expense approved",
          message: `${e.referenceNo} (${npr(amount)}) was approved.`,
          type: "EXPENSE",
          link: "/finance/expenses",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "APPROVE_EXPENSE",
          module: "EXPENSE",
          recordId: e.id,
          details: JSON.stringify({
            code: e.referenceNo,
            amount,
            approvedBefore: projectApproved,
            approvedAfter: projectApproved + amount,
            projectAllocatedBudget: projectAllocated,
            activityId: e.activityId,
            activityAllocatedBudget: activityAllocated,
            overspendAcknowledged: exceeds,
          }),
        },
      });

      return { code: e.referenceNo, amount, projectName: e.project.name };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("approveExpense", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Reject                                                              */
/* ------------------------------------------------------------------ */

export async function rejectExpense(
  expenseId: string,
  reason: string
): Promise<ActionResult<{ code: string; recordedBy: string }>> {
  try {
    const auth = await requireManagerAuth();
    if (!auth.ok) return { ok: false, error: auth.error };
    const me = auth.user;
    const scope = projectScope(me);

    const cleaned = reason.trim();
    if (!cleaned) {
      return {
        ok: false,
        error: "Rejection reason is required before rejecting this expense.",
      };
    }

    const out = await prisma.$transaction(async (tx) => {
      const e = await tx.expense.findFirst({
        where: { id: expenseId, project: scope },
        include: { createdBy: { select: { name: true, email: true } } },
      });
      if (!e) throw new ActionError("Expense not found.");
      if (e.createdById === me.id) {
        throw new ActionError(
          "You recorded this expense yourself, so another manager must review it."
        );
      }

      const changed = await tx.expense.updateMany({
        where: { id: e.id, status: "PENDING" },
        data: {
          status: "REJECTED",
          reviewedById: me.id,
          reviewedAt: new Date(),
          reviewNote: cleaned,
        },
      });
      if (changed.count !== 1) {
        throw new ActionError("This expense was already reviewed.");
      }

      await tx.notification.create({
        data: {
          userId: e.createdById,
          title: "Expense rejected",
          message: `${e.referenceNo} was rejected: ${cleaned}`,
          type: "EXPENSE",
          link: "/finance/expenses",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REJECT_EXPENSE",
          module: "EXPENSE",
          recordId: e.id,
          details: JSON.stringify({
            code: e.referenceNo,
            amount: Number(e.amount),
            reason: cleaned,
          }),
        },
      });

      return {
        code: e.referenceNo,
        recordedBy: e.createdBy.name ?? e.createdBy.email,
      };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("rejectExpense", e);
    return { ok: false, error: errMsg(e) };
  }
}
