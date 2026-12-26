"use server";

// Finance: Financial Reports (backend, read only).
//
// Gives the reports page the data it needs:
//  - one summary row per project (budget, recorded / confirmed / pending /
//    disputed funding, approved expenses, approved shared costs)
//  - expense records (not withdrawn)
//  - shared cost records (not withdrawn)
//
// Rules:
// - Scoped to the projects this finance user is authorized for (same scope
//   as the Finance Expenses page). Finance Manager sees all org projects.
// - Recorded funding = CONFIRMED + WAITING + DISPUTED. Withdrawn is left out.
// - Only APPROVED expenses and APPROVED shared costs count as spending.
// - Only non-cancelled projects are shown.

import { prisma } from "@/lib/prisma";
import { requireFinanceUser } from "@/lib/auth";
import {
  computeBudgetedCostPerUnit,
  computeCostPerResult,
} from "@/lib/budget-metrics";

/* ------------------------------------------------------------------ */
/* Types shared with page.tsx                                          */
/* ------------------------------------------------------------------ */

export type FinanceReportProject = {
  id: string;
  name: string;
  budget: number;
  confirmedFunding: number;
  approvedExpenses: number;
  recordedFunding: number;
  awaitingFunding: number;
  disputedFunding: number;
  sharedCosts: number;
  verifiedActual: number;
  unitLabel?: string | null;
  budgetedCostPerUnit?: number | null;
  actualCostPerUnit?: number | null;
};

export type FinanceReportFundingStatus = "Confirmed" | "Awaiting" | "Disputed";

export type FinanceReportFunding = {
  id: string;
  project: string;
  amount: number;
  date: string; // yyyy-mm-dd
  status: FinanceReportFundingStatus;
};

export type FinanceReportExpenseStatus = "Approved" | "Pending" | "Rejected";

export type FinanceReportExpense = {
  id: string;
  project: string;
  category: string;
  amount: number;
  date: string; // yyyy-mm-dd
  status: FinanceReportExpenseStatus;
};

export type FinanceReportSharedCostStatus =
  | "Approved"
  | "Pending"
  | "Rejected";

export type FinanceReportSharedCost = {
  id: string;
  project: string;
  category: string;
  amount: number;
  date: string; // yyyy-mm-dd
  status: FinanceReportSharedCostStatus;
};

export type FinanceReportsData = {
  currentUser: { id: string; name: string; roleLabel: string };
  projects: FinanceReportProject[];
  fundingRecords: FinanceReportFunding[];
  expenses: FinanceReportExpense[];
  sharedCosts: FinanceReportSharedCost[];
};

export type ActionResult =
  | { ok: true; data: FinanceReportsData }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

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

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getFinanceReportsData(): Promise<ActionResult> {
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

    const [projectRows, fundingRows, expenseRows, sharedCostRows] =
      await Promise.all([
        prisma.project.findMany({
          where: {
            id: { in: allowedProjectIds },
            organizationId: me.organizationId,
            status: { not: "CANCELLED" },
          },
          select: {
            id: true,
            name: true,
            budget: true,
            mainTargetId: true,
            targets: {
              where: { status: { not: "CANCELLED" } },
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                unit: true,
                targetValue: true,
                updates: {
                  where: { status: "VERIFIED" },
                  select: { actualValue: true },
                },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        }),
        prisma.fundingRecord.findMany({
          where: {
            projectId: { in: allowedProjectIds },
            project: { organizationId: me.organizationId },
            status: { not: "WITHDRAWN" },
          },
          orderBy: [{ receivedDate: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            referenceNo: true,
            projectId: true,
            amount: true,
            status: true,
            receivedDate: true,
            createdAt: true,
          },
        }),
        prisma.expense.findMany({
          where: {
            projectId: { in: allowedProjectIds },
            project: { organizationId: me.organizationId },
            status: { not: "WITHDRAWN" },
          },
          orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            referenceNo: true,
            projectId: true,
            category: true,
            sharedCategory: true,
            amount: true,
            expenseDate: true,
            status: true,
          },
        }),
        prisma.sharedCost.findMany({
          where: {
            projectId: { in: allowedProjectIds },
            project: { organizationId: me.organizationId },
            status: { not: "WITHDRAWN" },
          },
          orderBy: [{ costDate: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            projectId: true,
            title: true,
            amount: true,
            costDate: true,
            status: true,
          },
        }),
      ]);

    const projectName = new Map(projectRows.map((p) => [p.id, p.name]));

    const confirmed = new Map<string, number>();
    const awaiting = new Map<string, number>();
    const disputed = new Map<string, number>();
    const recorded = new Map<string, number>();

    for (const f of fundingRows) {
      const amount = Number(f.amount);
      recorded.set(f.projectId, (recorded.get(f.projectId) ?? 0) + amount);
      if (f.status === "CONFIRMED") {
        confirmed.set(f.projectId, (confirmed.get(f.projectId) ?? 0) + amount);
      } else if (f.status === "DISPUTED") {
        disputed.set(f.projectId, (disputed.get(f.projectId) ?? 0) + amount);
      } else {
        awaiting.set(f.projectId, (awaiting.get(f.projectId) ?? 0) + amount);
      }
    }

    const approvedExpensesByProject = new Map<string, number>();
    for (const e of expenseRows) {
      if (e.status !== "APPROVED") continue;
      approvedExpensesByProject.set(
        e.projectId,
        (approvedExpensesByProject.get(e.projectId) ?? 0) + Number(e.amount)
      );
    }

    const approvedSharedByProject = new Map<string, number>();
    for (const c of sharedCostRows) {
      if (c.status !== "APPROVED") continue;
      approvedSharedByProject.set(
        c.projectId,
        (approvedSharedByProject.get(c.projectId) ?? 0) + Number(c.amount)
      );
    }

    const projects: FinanceReportProject[] = projectRows.map((p) => {
      const approvedDirect = approvedExpensesByProject.get(p.id) ?? 0;
      const approvedShared = approvedSharedByProject.get(p.id) ?? 0;
      const totalApprovedSpending = approvedDirect + approvedShared;
      const mainTarget =
        (p.mainTargetId
          ? p.targets.find((t) => t.id === p.mainTargetId)
          : undefined) ??
        p.targets[0] ??
        null;
      const targetUnits = mainTarget ? Number(mainTarget.targetValue) : 0;
      const verifiedActual = mainTarget
        ? mainTarget.updates.reduce((s, u) => s + Number(u.actualValue), 0)
        : 0;

      return {
        id: p.id,
        name: p.name,
        budget: Number(p.budget),
        confirmedFunding: confirmed.get(p.id) ?? 0,
        approvedExpenses: totalApprovedSpending,
        recordedFunding: recorded.get(p.id) ?? 0,
        awaitingFunding: awaiting.get(p.id) ?? 0,
        disputedFunding: disputed.get(p.id) ?? 0,
        sharedCosts: approvedShared,
        verifiedActual,
        unitLabel: mainTarget?.unit ?? null,
        budgetedCostPerUnit: computeBudgetedCostPerUnit(
          Number(p.budget),
          targetUnits
        ),
        actualCostPerUnit: computeCostPerResult(
          totalApprovedSpending,
          verifiedActual
        ),
      };
    });

    const fundingRecords: FinanceReportFunding[] = fundingRows.map((f) => ({
      id: f.referenceNo || `FND-${f.id.slice(-6).toUpperCase()}`,
      project: projectName.get(f.projectId) ?? "Unknown project",
      amount: Number(f.amount),
      date: isoDay(f.receivedDate ?? f.createdAt),
      status:
        f.status === "CONFIRMED"
          ? "Confirmed"
          : f.status === "DISPUTED"
          ? "Disputed"
          : "Awaiting",
    }));

    const expenses: FinanceReportExpense[] = expenseRows.map((e) => ({
      id: e.referenceNo,
      project: projectName.get(e.projectId) ?? "Unknown project",
      category: e.sharedCategory || e.category,
      amount: Number(e.amount),
      date: isoDay(e.expenseDate),
      status:
        e.status === "APPROVED"
          ? "Approved"
          : e.status === "REJECTED"
          ? "Rejected"
          : "Pending",
    }));

    const sharedCosts: FinanceReportSharedCost[] = sharedCostRows.map((c) => ({
      id: `SHC-${c.id.slice(-6).toUpperCase()}`,
      project: projectName.get(c.projectId) ?? "Unknown project",
      category: c.title,
      amount: Number(c.amount),
      date: isoDay(c.costDate),
      status:
        c.status === "APPROVED"
          ? "Approved"
          : c.status === "REJECTED"
          ? "Rejected"
          : "Pending",
    }));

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
        fundingRecords,
        expenses,
        sharedCosts,
      },
    };
  } catch (e) {
    console.error("getFinanceReportsData", e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
