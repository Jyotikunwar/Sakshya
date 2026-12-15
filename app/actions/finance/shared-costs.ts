"use server";

// Finance: Shared Costs (backend).
//
// Finance Officers record common shared expenses (e.g. Salary, Office Rent,
// Electricity, Internet) and split them either:
//  - across multiple projects (Equal / Proportional / Manual), OR
//  - within one project across its activities.
//
// New entries start as PENDING and wait for Project Manager approval before
// counting toward project/activity spending.

import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { requireFinanceUser } from "@/lib/auth";
import { revalidateFinanceFlowPaths } from "@/lib/revalidation";
import { revalidatePath } from "next/cache";
import { round2 } from "@/lib/budget-metrics";

/* ------------------------------------------------------------------ */
/* Types shared with page.tsx                                          */
/* ------------------------------------------------------------------ */

export type FinanceSharedCostStatus =
  | "Pending Approval"
  | "Approved"
  | "Rejected"
  | "Withdrawn";

export type FinanceAllocationMethod = "Equal" | "Proportional" | "Manual";

export type FinanceSharedCostAllocation = {
  activityId: string;
  activityCode: string;
  activityName: string;
  amount: number;
};

export type FinanceSharedCostProjectShare = {
  projectId: string;
  projectCode: string;
  projectName: string;
  amount: number;
};

export type FinanceSharedCost = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  project: string;
  category: string;
  allocationMethod: FinanceAllocationMethod;
  amount: number;
  date: string; // yyyy-mm-dd
  status: FinanceSharedCostStatus;
  notes: string;
  reviewNote?: string;
  allocatedByName: string;
  projectShares: FinanceSharedCostProjectShare[];
  allocations: FinanceSharedCostAllocation[];
};

export type FinanceSharedCostActivity = {
  id: string;
  code: string;
  title: string;
  allocatedBudget: number;
};

export type FinanceSharedCostProject = {
  id: string;
  code: string;
  name: string;
  budget: number;
  allocatedBudget: number;
  activities: FinanceSharedCostActivity[];
};

export type FinanceSharedCostsPageData = {
  currentUser: { id: string; name: string; roleLabel: string };
  projects: FinanceSharedCostProject[];
  costs: FinanceSharedCost[];
};

export type FinanceSharedCostInput = {
  title: string;
  category: string;
  amount: number;
  date: string; // yyyy-mm-dd
  notes: string;
  allocationMethod?: FinanceAllocationMethod;
  // Option A: single project split across activities
  projectId?: string;
  allocations?: { activityId: string; amount: number }[];
  // Option B: multi-project split
  projectAllocations?: { projectId: string; amount: number }[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

class ActionError extends Error {}

const errMsg = (e: unknown) =>
  e instanceof ActionError ? e.message : "Something went wrong. Please try again.";

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;

async function getAuthorizedProjectIds(
  _userId: string,
  _role: string,
  organizationId: string
) {
  const orgProjects = await prisma.project.findMany({
    where: { organizationId, status: { not: "CANCELLED" } },
    select: { id: true },
  });
  return orgProjects.map((p) => p.id);
}

function parseDateOnly(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const d = new Date(`${trimmed}T00:00:00.000Z`);
  if (isNaN(d.getTime()) || isoDay(d) !== trimmed) return null;
  return d;
}

function mapStatus(status: string): FinanceSharedCostStatus {
  if (status === "APPROVED") return "Approved";
  if (status === "REJECTED") return "Rejected";
  if (status === "WITHDRAWN") return "Withdrawn";
  return "Pending Approval";
}

function mapMethod(raw: string): FinanceAllocationMethod {
  const u = raw.toUpperCase();
  if (u === "EQUAL") return "Equal";
  if (u === "PROPORTIONAL") return "Proportional";
  return "Manual";
}

function toDbMethod(m?: FinanceAllocationMethod): string {
  if (m === "Equal") return "EQUAL";
  if (m === "Proportional") return "PROPORTIONAL";
  return "MANUAL";
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getFinanceSharedCostsData(): Promise<
  ActionResult<FinanceSharedCostsPageData>
> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer or Finance Manager.",
      };
    }

    const allowedProjectIds = await getAuthorizedProjectIds(
      me.id,
      me.role,
      me.organizationId
    );

    const [projectRows, activityRows, costRows] = await Promise.all([
      prisma.project.findMany({
        where: {
          id: { in: allowedProjectIds },
          organizationId: me.organizationId,
          status: { not: "CANCELLED" },
        },
        select: { id: true, code: true, name: true, budget: true, allocatedBudget: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.activity.findMany({
        where: {
          projectId: { in: allowedProjectIds },
          project: { organizationId: me.organizationId },
        },
        select: {
          id: true,
          code: true,
          title: true,
          projectId: true,
          allocatedBudget: true,
        },
        orderBy: { code: "asc" },
      }),
      prisma.sharedCost.findMany({
        where: {
          projectId: { in: allowedProjectIds },
          project: { organizationId: me.organizationId },
        },
        orderBy: [{ costDate: "desc" }, { createdAt: "desc" }],
        include: {
          project: { select: { id: true, code: true, name: true } },
          createdBy: { select: { name: true, email: true } },
          allocations: {
            include: {
              activity: { select: { id: true, code: true, title: true } },
            },
          },
        },
      }),
    ]);

    const activitiesByProject = new Map<string, FinanceSharedCostActivity[]>();
    for (const a of activityRows) {
      const list = activitiesByProject.get(a.projectId) ?? [];
      list.push({
        id: a.id,
        code: a.code,
        title: a.title,
        allocatedBudget: Number(a.allocatedBudget),
      });
      activitiesByProject.set(a.projectId, list);
    }

    const projects: FinanceSharedCostProject[] = projectRows.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      budget: Number(p.budget),
      allocatedBudget: Number(p.allocatedBudget),
      activities: activitiesByProject.get(p.id) ?? [],
    }));

    const grouped = new Map<string, FinanceSharedCost>();

    for (const c of costRows) {
      const key = c.groupCode || c.id;
      const amt = Number(c.amount);
      const actAllocs: FinanceSharedCostAllocation[] = c.allocations
        .slice()
        .sort((a, b) => a.activity.code.localeCompare(b.activity.code))
        .map((a) => ({
          activityId: a.activity.id,
          activityCode: a.activity.code,
          activityName: a.activity.title,
          amount: Number(a.amount),
        }));
      const projShare: FinanceSharedCostProjectShare = {
        projectId: c.project.id,
        projectCode: c.project.code,
        projectName: c.project.name,
        amount: amt,
      };

      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, {
          id: key,
          code: c.groupCode || `SHC-${c.id.slice(-6).toUpperCase()}`,
          title: c.title,
          projectId: c.projectId,
          project: c.project.name,
          category: c.category || "General",
          allocationMethod: mapMethod(c.allocationMethod || "MANUAL"),
          amount: amt,
          date: isoDay(c.costDate),
          status: mapStatus(c.status),
          notes: c.description ?? "",
          reviewNote: c.reviewNote ?? undefined,
          allocatedByName: c.createdBy.name ?? c.createdBy.email,
          projectShares: [projShare],
          allocations: actAllocs,
        });
      } else {
        existing.amount = round2(existing.amount + amt);
        existing.projectShares.push(projShare);
        existing.project = `${existing.projectShares.length} Projects`;
        existing.allocations.push(...actAllocs);
      }
    }

    return {
      ok: true,
      data: {
        currentUser: {
          id: me.id,
          name: me.name ?? me.email,
          roleLabel:
            me.role === "FINANCE_MANAGER" ? "Finance Manager" : "Finance Officer",
        },
        projects,
        costs: Array.from(grouped.values()),
      },
    };
  } catch (e) {
    console.error("getFinanceSharedCostsData", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */

export async function createFinanceSharedCost(
  input: FinanceSharedCostInput
): Promise<ActionResult<{ id: string; code: string }>> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer or Finance Manager.",
      };
    }

    const title = String(input.title ?? "").trim();
    const category = String(input.category ?? "").trim() || "General";
    const notes = String(input.notes ?? "").trim();
    const dateRaw = String(input.date ?? "").trim();
    const methodDb = toDbMethod(input.allocationMethod);

    if (!title) return { ok: false, error: "Cost title is required." };

    const amount = round2(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Amount in NPR must be greater than 0." };
    }

    const costDate = parseDateOnly(dateRaw);
    if (!costDate) return { ok: false, error: "Enter a valid expense date." };
    if (dateRaw > isoDay(new Date())) {
      return { ok: false, error: "Expense date cannot be in the future." };
    }

    const allowedProjectIds = await getAuthorizedProjectIds(
      me.id,
      me.role,
      me.organizationId
    );

    const projectAllocationsRaw = Array.isArray(input.projectAllocations)
      ? input.projectAllocations
          .map((p) => ({
            projectId: String(p.projectId ?? "").trim(),
            amount: round2(Number(p.amount)),
          }))
          .filter((p) => p.projectId && Number.isFinite(p.amount) && p.amount > 0)
      : [];

    // Multi-project Shared Cost Mode
    if (projectAllocationsRaw.length > 0) {
      const seenProjects = new Set<string>();
      for (const p of projectAllocationsRaw) {
        if (seenProjects.has(p.projectId)) {
          return {
            ok: false,
            error: "Each project can appear only once in a shared cost split.",
          };
        }
        seenProjects.add(p.projectId);
        if (!allowedProjectIds.includes(p.projectId)) {
          return {
            ok: false,
            error: "All selected projects must belong to your organization.",
          };
        }
      }

      const projTotal = round2(
        projectAllocationsRaw.reduce((sum, p) => sum + p.amount, 0)
      );
      if (projTotal !== amount) {
        return {
          ok: false,
          error: `Allocated project total (${npr(projTotal)}) must equal the original expense amount (${npr(amount)}).`,
        };
      }

      const groupCode = `SHC-${randomUUID().slice(0, 6).toUpperCase()}`;

      const created = await prisma.$transaction(async (tx) => {
        const createdIds: string[] = [];
        for (const p of projectAllocationsRaw) {
          const row = await tx.sharedCost.create({
            data: {
              projectId: p.projectId,
              createdById: me.id,
              groupCode,
              title,
              category,
              allocationMethod: methodDb,
              description: notes || null,
              amount: p.amount,
              costDate,
              status: "PENDING",
            },
            select: { id: true },
          });
          createdIds.push(row.id);
        }

        const managers = await tx.user.findMany({
          where: {
            organizationId: me.organizationId,
            role: "PROJECT_MANAGER",
            isActive: true,
          },
          select: { id: true },
        });
        if (managers.length > 0) {
          await tx.notification.createMany({
            data: managers.map((m) => ({
              userId: m.id,
              title: "New shared cost waiting for approval",
              message: `${groupCode}: ${title} (${npr(amount)}) across ${projectAllocationsRaw.length} project(s) submitted by ${me.name ?? me.email}.`,
              type: "EXPENSE" as const,
              link: "/manager/expenses",
            })),
          });
        }

        await tx.auditLog.create({
          data: {
            userId: me.id,
            action: "RECORD_SHARED_COST",
            module: "EXPENSE",
            recordId: createdIds[0],
            details: JSON.stringify({
              groupCode,
              amount,
              title,
              category,
              method: methodDb,
              projectAllocations: projectAllocationsRaw,
            }),
          },
        });

        return { id: groupCode, code: groupCode };
      });

      revalidateFinanceFlowPaths();
      revalidatePath("/finance/shared-costs");
      return { ok: true, data: created };
    }

    // Single-project Activity-split Mode
    const projectId = String(input.projectId ?? "").trim();
    if (!projectId) return { ok: false, error: "Choose an authorized project." };

    const rawAllocations = Array.isArray(input.allocations)
      ? input.allocations
      : [];
    const allocations = rawAllocations
      .map((a) => ({
        activityId: String(a.activityId ?? "").trim(),
        amount: round2(Number(a.amount)),
      }))
      .filter((a) => a.activityId && Number.isFinite(a.amount) && a.amount > 0);

    if (allocations.length === 0) {
      return {
        ok: false,
        error: "Allocate the cost to at least one activity.",
      };
    }

    const allocationTotal = round2(
      allocations.reduce((sum, a) => sum + a.amount, 0)
    );
    if (allocationTotal !== amount) {
      return {
        ok: false,
        error: "Activity allocation total must equal the shared cost amount.",
      };
    }

    const seen = new Set<string>();
    for (const a of allocations) {
      if (seen.has(a.activityId)) {
        return {
          ok: false,
          error: "Each activity can receive only one allocation.",
        };
      }
      seen.add(a.activityId);
    }

    if (!allowedProjectIds.includes(projectId)) {
      return {
        ok: false,
        error: "You are not authorized to record shared costs for this project.",
      };
    }

    const validActivities = await prisma.activity.findMany({
      where: {
        id: { in: allocations.map((a) => a.activityId) },
        projectId,
        project: { organizationId: me.organizationId },
      },
      select: { id: true },
    });
    const validIds = new Set(validActivities.map((a) => a.id));
    if (allocations.some((a) => !validIds.has(a.activityId))) {
      return {
        ok: false,
        error: "Each allocation must use an activity of the selected project.",
      };
    }

    const created = await prisma.$transaction(async (tx) => {
      const cost = await tx.sharedCost.create({
        data: {
          projectId,
          createdById: me.id,
          title,
          category,
          allocationMethod: methodDb,
          description: notes || null,
          amount,
          costDate,
          status: "PENDING",
          allocations: {
            create: allocations.map((a) => ({
              activityId: a.activityId,
              amount: a.amount,
            })),
          },
        },
        select: { id: true },
      });

      const managers = await tx.user.findMany({
        where: {
          organizationId: me.organizationId,
          role: "PROJECT_MANAGER",
          isActive: true,
        },
        select: { id: true },
      });
      if (managers.length > 0) {
        await tx.notification.createMany({
          data: managers.map((m) => ({
            userId: m.id,
            title: "New shared cost waiting for approval",
            message: `Shared cost: ${title} (${npr(amount)}) submitted by ${me.name ?? me.email}.`,
            type: "EXPENSE" as const,
            link: "/manager/expenses",
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "RECORD_SHARED_COST",
          module: "EXPENSE",
          recordId: cost.id,
          details: JSON.stringify({
            projectId,
            amount,
            title,
            category,
            method: methodDb,
            allocations,
          }),
        },
      });

      return cost;
    });

    revalidateFinanceFlowPaths();
    revalidatePath("/finance/shared-costs");
    return {
      ok: true,
      data: { id: created.id, code: `SHC-${created.id.slice(-6).toUpperCase()}` },
    };
  } catch (e) {
    console.error("createFinanceSharedCost", e);
    return { ok: false, error: errMsg(e) };
  }
}
