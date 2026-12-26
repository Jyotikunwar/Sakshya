"use server";

// Finance: Dashboard (backend, read only).
//
// Provides real database metrics for the Finance Officer Dashboard:
// - Summary cards (Total Submitted Expenses, Approved Expenses, Pending Approval,
//   Rejected Expenses + Withdrawn, Correction Requests, Missing Bills, Rejected Shared Costs)
// - Project-wise expense overview (Approved, Pending, Remaining Funding, Budget Remaining)
// - Expense status distribution (Approved, Pending, Rejected, Withdrawn)
// - Recent expense records with activity/shared cost link & category
// - Rejected expenses needing correction + real DB notifications & reminders

import { prisma } from "@/lib/prisma";
import { requireFinanceUser } from "@/lib/auth";
import { npr } from "@/lib/format";
import {
  computeBudgetMetrics,
  computeBudgetedCostPerUnit,
  computeCostPerResult,
  pct1,
  round2,
} from "@/lib/budget-metrics";

/* ------------------------------------------------------------------ */
/* Types shared with page.tsx                                          */
/* ------------------------------------------------------------------ */

export type FinanceDashboardExpenseStatus =
  | "Pending"
  | "Approved"
  | "Rejected"
  | "Withdrawn";

export type FinanceDashboardExpense = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  projectName: string;
  linkLabel: string;
  category: string;
  amount: number;
  date: string; // yyyy-mm-dd
  status: FinanceDashboardExpenseStatus;
  createdById: string;
  hasBill: boolean;
  resubmittedAs?: string;
  resubmittedFrom?: string;
  reversalOf?: string;
  reviewedBy?: string;
  reviewedOn?: string;
  rejectionReason?: string;
};

export type FinanceDashboardProject = {
  id: string;
  code: string;
  name: string;
  status: string;
  plannedBudget: number;
  allocatedBudget: number;
  confirmedFunding: number;
  approvedSpending: number;
  pendingSpending: number;
  remainingFunding: number;
  remainingBudget: number;
  unitLabel?: string | null;
  budgetedCostPerUnit?: number | null;
  actualCostPerUnit?: number | null;
};

export type FinanceDashboardSummary = {
  totalSubmittedAmount: number;
  totalSubmittedCount: number;
  approvedAmount: number;
  approvedCount: number;
  pendingAmount: number;
  pendingCount: number;
  rejectedAmount: number;
  rejectedCount: number;
  withdrawnCount: number;
  correctionRequestedCount: number;
  missingBillCount: number;
  rejectedSharedCostCount: number;
};

export type FinanceDashboardStatusSlice = {
  status: FinanceDashboardExpenseStatus;
  count: number;
  amount: number;
  percentage: number;
};

export type FinanceDashboardNotification = {
  id: string;
  title: string;
  message: string;
  tone: "emerald" | "rose" | "amber" | "blue" | "violet";
  date: string;
  href: string;
  isReminder?: boolean;
};

export type FinanceDashboardData = {
  currentUser: { id: string; name: string; roleLabel: string };
  summary: FinanceDashboardSummary;
  projects: FinanceDashboardProject[];
  statusDistribution: FinanceDashboardStatusSlice[];
  recentExpenses: FinanceDashboardExpense[];
  rejectedExpenses: FinanceDashboardExpense[];
  pendingExpenses: FinanceDashboardExpense[];
  notifications: FinanceDashboardNotification[];
};

export type ActionResult =
  | { ok: true; data: FinanceDashboardData }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

async function getAuthorizedProjectIds(organizationId: string) {
  const orgProjects = await prisma.project.findMany({
    where: {
      organizationId,
      organization: { status: "APPROVED" },
      status: { not: "CANCELLED" },
    },
    select: { id: true },
  });
  return orgProjects.map((p) => p.id);
}

function toUiStatus(dbStatus: string): FinanceDashboardExpenseStatus {
  if (dbStatus === "APPROVED") return "Approved";
  if (dbStatus === "REJECTED") return "Rejected";
  if (dbStatus === "WITHDRAWN") return "Withdrawn";
  return "Pending";
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getFinanceDashboardData(): Promise<ActionResult> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer or Finance Manager.",
      };
    }

    const allowedProjectIds = await getAuthorizedProjectIds(me.organizationId);

    const [
      projectRows,
      fundingByProject,
      expenseRows,
      sharedCostRows,
      notificationRows,
      userSettingsRow,
    ] = await Promise.all([
      prisma.project.findMany({
        where: {
          id: { in: allowedProjectIds },
          organizationId: me.organizationId,
        },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          code: true,
          name: true,
          status: true,
          budget: true,
          allocatedBudget: true,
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
      }),
      prisma.fundingRecord.groupBy({
        by: ["projectId"],
        where: {
          status: "CONFIRMED",
          projectId: { in: allowedProjectIds },
          project: { organizationId: me.organizationId },
        },
        _sum: { amount: true },
      }),
      prisma.expense.findMany({
        where: {
          projectId: { in: allowedProjectIds },
          project: { organizationId: me.organizationId },
        },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          referenceNo: true,
          title: true,
          projectId: true,
          category: true,
          sharedCategory: true,
          amount: true,
          expenseDate: true,
          status: true,
          createdById: true,
          billUrl: true,
          resubmittedFromCode: true,
          reversalOfCode: true,
          activity: { select: { code: true, title: true } },
          reviewedBy: { select: { name: true, email: true } },
          reviewedAt: true,
          reviewNote: true,
        },
      }),
      prisma.sharedCost.findMany({
        where: {
          projectId: { in: allowedProjectIds },
          project: { organizationId: me.organizationId },
        },
        select: {
          id: true,
          title: true,
          projectId: true,
          amount: true,
          status: true,
          reviewNote: true,
          createdAt: true,
        },
      }),
      prisma.notification.findMany({
        where: { userId: me.id },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          title: true,
          message: true,
          type: true,
          link: true,
          createdAt: true,
        },
      }),
      prisma.userSettings.findUnique({
        where: { userId: me.id },
        select: {
          emailProjectCompleted: true,
          emailSharedCostUpdates: true,
          emailFundingConfirmation: true,
          emailDisputedFunding: true,
          emailOverspendingAlerts: true,
          emailReportReminders: true,
          emailMonthlySummary: true,
        },
      }),
    ]);

    const projectNameMap = new Map(projectRows.map((p) => [p.id, p.name]));
    const fundingMap = new Map(
      fundingByProject.map((f) => [f.projectId, Number(f._sum.amount ?? 0)])
    );

    const resubmittedAsByCode = new Map<string, string>();
    for (const row of expenseRows) {
      if (row.resubmittedFromCode) {
        resubmittedAsByCode.set(row.resubmittedFromCode, row.referenceNo);
      }
    }

    const expenses: FinanceDashboardExpense[] = expenseRows.map((e) => ({
      id: e.id,
      code: e.referenceNo,
      title: e.title,
      projectId: e.projectId,
      projectName: projectNameMap.get(e.projectId) ?? "Unknown project",
      linkLabel: e.activity
        ? `${e.activity.code} · ${e.activity.title}`
        : `Shared: ${e.sharedCategory ?? "Project cost"}`,
      category: e.category,
      amount: Number(e.amount),
      date: isoDay(e.expenseDate),
      status: toUiStatus(e.status),
      createdById: e.createdById,
      hasBill: Boolean(e.billUrl),
      resubmittedAs: resubmittedAsByCode.get(e.referenceNo),
      resubmittedFrom: e.resubmittedFromCode ?? undefined,
      reversalOf: e.reversalOfCode ?? undefined,
      reviewedBy: e.reviewedBy
        ? e.reviewedBy.name ?? e.reviewedBy.email
        : undefined,
      reviewedOn: e.reviewedAt ? isoDay(e.reviewedAt) : undefined,
      rejectionReason:
        e.status === "REJECTED" ? e.reviewNote ?? undefined : undefined,
    }));

    const projectApproved = new Map<string, number>();
    const projectPending = new Map<string, number>();

    for (const exp of expenses) {
      if (exp.status === "Approved") {
        projectApproved.set(
          exp.projectId,
          (projectApproved.get(exp.projectId) ?? 0) + exp.amount
        );
      } else if (exp.status === "Pending" && exp.amount > 0) {
        projectPending.set(
          exp.projectId,
          (projectPending.get(exp.projectId) ?? 0) + exp.amount
        );
      }
    }

    for (const sc of sharedCostRows) {
      const scAmt = Number(sc.amount);
      if (sc.status === "APPROVED") {
        projectApproved.set(
          sc.projectId,
          (projectApproved.get(sc.projectId) ?? 0) + scAmt
        );
      } else if (sc.status === "PENDING" && scAmt > 0) {
        projectPending.set(
          sc.projectId,
          (projectPending.get(sc.projectId) ?? 0) + scAmt
        );
      }
    }

    const projects: FinanceDashboardProject[] = projectRows.map((p) => {
      const m = computeBudgetMetrics({
        allocatedBudget: Number(p.budget),
        approvedExpenses: projectApproved.get(p.id) ?? 0,
        pendingExpenses: projectPending.get(p.id) ?? 0,
      });
      const confirmedFunding = fundingMap.get(p.id) ?? 0;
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
        code: p.code,
        name: p.name,
        status: p.status,
        plannedBudget: Number(p.budget),
        allocatedBudget: m.allocatedBudget,
        confirmedFunding,
        approvedSpending: m.approvedExpenses,
        pendingSpending: m.pendingExpenses,
        remainingFunding: round2(confirmedFunding - m.approvedExpenses),
        remainingBudget: m.remainingBudget,
        unitLabel: mainTarget?.unit ?? null,
        budgetedCostPerUnit: computeBudgetedCostPerUnit(
          Number(p.budget),
          targetUnits
        ),
        actualCostPerUnit: computeCostPerResult(
          m.approvedExpenses,
          verifiedActual
        ),
      };
    });

    const submittedPositive = expenses.filter(
      (e) => e.status !== "Withdrawn" && e.amount > 0
    );
    const approvedList = expenses.filter((e) => e.status === "Approved");
    const pendingList = expenses.filter(
      (e) => e.status === "Pending" && e.amount > 0
    );
    const rejectedList = expenses.filter(
      (e) => e.status === "Rejected" && !e.resubmittedAs
    );
    const withdrawnList = expenses.filter((e) => e.status === "Withdrawn");
    const correctionRequests = expenses.filter((e) => Boolean(e.reversalOf));
    const missingBillList = submittedPositive.filter((e) => !e.hasBill);
    const rejectedSharedCosts = sharedCostRows.filter(
      (s) => s.status === "REJECTED"
    );

    const totalApprovedWithShared = round2(
      projects.reduce((s, p) => s + p.approvedSpending, 0)
    );
    const totalPendingWithShared = round2(
      projects.reduce((s, p) => s + p.pendingSpending, 0)
    );

    const summary: FinanceDashboardSummary = {
      totalSubmittedAmount: round2(
        submittedPositive.reduce((s, e) => s + e.amount, 0)
      ),
      totalSubmittedCount: submittedPositive.length,
      approvedAmount: totalApprovedWithShared,
      approvedCount: approvedList.filter((e) => e.amount > 0).length,
      pendingAmount: totalPendingWithShared,
      pendingCount: pendingList.length,
      rejectedAmount: round2(rejectedList.reduce((s, e) => s + e.amount, 0)),
      rejectedCount: rejectedList.length,
      withdrawnCount: withdrawnList.length,
      correctionRequestedCount: correctionRequests.length,
      missingBillCount: missingBillList.length,
      rejectedSharedCostCount: rejectedSharedCosts.length,
    };

    const totalForDist = Math.max(
      0,
      expenses.filter((e) => e.amount > 0).length
    );
    const approvedPositive = expenses.filter(
      (e) => e.status === "Approved" && e.amount > 0
    );
    const rejectedPositive = expenses.filter(
      (e) => e.status === "Rejected" && e.amount > 0
    );
    const withdrawnPositive = expenses.filter(
      (e) => e.status === "Withdrawn" && e.amount > 0
    );

    const statusDistribution: FinanceDashboardStatusSlice[] = [
      {
        status: "Approved",
        count: approvedPositive.length,
        amount: round2(approvedPositive.reduce((s, e) => s + e.amount, 0)),
        percentage: pct1(approvedPositive.length, totalForDist),
      },
      {
        status: "Pending",
        count: pendingList.length,
        amount: round2(pendingList.reduce((s, e) => s + e.amount, 0)),
        percentage: pct1(pendingList.length, totalForDist),
      },
      {
        status: "Rejected",
        count: rejectedPositive.length,
        amount: round2(rejectedPositive.reduce((s, e) => s + e.amount, 0)),
        percentage: pct1(rejectedPositive.length, totalForDist),
      },
      ...(withdrawnPositive.length > 0
        ? [
            {
              status: "Withdrawn" as const,
              count: withdrawnPositive.length,
              amount: round2(
                withdrawnPositive.reduce((s, e) => s + e.amount, 0)
              ),
              percentage: pct1(withdrawnPositive.length, totalForDist),
            },
          ]
        : []),
    ];

    // Build reminders + DB notifications honoring saved UserSettings preferences
    const prefExpenseUpdates = userSettingsRow?.emailProjectCompleted ?? true;
    const prefSharedCostUpdates = userSettingsRow?.emailSharedCostUpdates ?? true;
    const prefFundingUpdates = userSettingsRow?.emailFundingConfirmation ?? true;
    const prefBudgetAlerts = userSettingsRow?.emailDisputedFunding ?? true;
    const prefOverspendingAlerts = userSettingsRow?.emailOverspendingAlerts ?? true;
    const prefReportReminders = userSettingsRow?.emailReportReminders ?? true;

    const reminders: FinanceDashboardNotification[] = [];
    if (prefOverspendingAlerts) {
      const overProjects = projects.filter(
        (p) => p.approvedSpending > p.confirmedFunding || (p.plannedBudget > 0 && p.approvedSpending > p.plannedBudget)
      );
      if (overProjects.length > 0) {
        reminders.push({
          id: "rem-overspending",
          title: `Overspending alert on ${overProjects[0].code}`,
          message: `${overProjects[0].name}: approved spending (${npr(overProjects[0].approvedSpending)}) exceeds confirmed funding or budget.`,
          tone: "rose",
          date: isoDay(new Date()),
          href: "/finance/budget-vs-expense",
          isReminder: true,
        });
      }
    }
    if (prefExpenseUpdates && rejectedList.length > 0) {
      const first = rejectedList[0];
      reminders.push({
        id: "rem-rejected",
        title: `${rejectedList.length} rejected ${
          rejectedList.length === 1 ? "expense needs" : "expenses need"
        } correction`,
        message: first.rejectionReason
          ? `${first.code}: "${first.rejectionReason}"`
          : `${first.code} was rejected by the Project Manager.`,
        tone: "rose",
        date: first.reviewedOn ?? first.date,
        href: "/finance/expenses?status=Rejected",
        isReminder: true,
      });
    }
    if (prefSharedCostUpdates && rejectedSharedCosts.length > 0) {
      const firstSc = rejectedSharedCosts[0];
      reminders.push({
        id: "rem-shared-rejected",
        title: `${rejectedSharedCosts.length} shared cost allocation ${
          rejectedSharedCosts.length === 1 ? "needs" : "need"
        } correction`,
        message: firstSc.reviewNote
          ? `${firstSc.title}: "${firstSc.reviewNote}"`
          : `${firstSc.title} was rejected by the Project Manager.`,
        tone: "rose",
        date: isoDay(firstSc.createdAt),
        href: "/finance/shared-costs",
        isReminder: true,
      });
    }
    if (prefExpenseUpdates && missingBillList.length > 0) {
      reminders.push({
        id: "rem-missing-bills",
        title: `${missingBillList.length} submitted ${
          missingBillList.length === 1 ? "expense lacks" : "expenses lack"
        } a supporting bill`,
        message: "Upload a readable bill or receipt before PM review.",
        tone: "amber",
        date: missingBillList[0].date,
        href: "/finance/expenses",
        isReminder: true,
      });
    }
    const pendingCorrections = correctionRequests.filter(
      (c) => c.status === "Pending"
    );
    if (prefExpenseUpdates && pendingCorrections.length > 0) {
      reminders.push({
        id: "rem-corrections",
        title: `${pendingCorrections.length} correction ${
          pendingCorrections.length === 1 ? "request" : "requests"
        } awaiting PM approval`,
        message: `${pendingCorrections[0].code} reversal for ${pendingCorrections[0].reversalOf}.`,
        tone: "violet",
        date: pendingCorrections[0].date,
        href: "/finance/expenses?filter=corrections",
        isReminder: true,
      });
    }
    if (prefBudgetAlerts) {
      const unfunded = projects.filter((p) => p.confirmedFunding <= 0);
      if (unfunded.length > 0) {
        reminders.push({
          id: "rem-no-funding",
          title: `Funding chhaina on ${unfunded.length} project(s)`,
          message: `${unfunded.map((p) => p.code).join(", ")} have NPR 0 confirmed funding.`,
          tone: "amber",
          date: isoDay(new Date()),
          href: "/finance/funding",
          isReminder: true,
        });
      }
    }
    if (prefReportReminders && pendingList.length > 0) {
      reminders.push({
        id: "rem-pending",
        title: `${pendingList.length} ${
          pendingList.length === 1 ? "expense is" : "expenses are"
        } pending PM approval`,
        message: `Latest: ${pendingList[0].code} (${pendingList[0].title}).`,
        tone: "amber",
        date: pendingList[0].date,
        href: "/finance/expenses?status=Pending",
        isReminder: true,
      });
    }

    const dbNotifications: FinanceDashboardNotification[] = notificationRows
      .filter((n) => {
        const lower = `${n.title} ${n.message}`.toLowerCase();
        if (lower.includes("shared cost") && !prefSharedCostUpdates) return false;
        if (n.type === "FUNDING" && !prefFundingUpdates) return false;
        if (n.type === "EXPENSE" && !lower.includes("shared cost") && !prefExpenseUpdates) {
          return false;
        }
        return true;
      })
      .map((n) => {
        const lower = `${n.title} ${n.message}`.toLowerCase();
        const tone: FinanceDashboardNotification["tone"] = lower.includes(
          "reject"
        )
          ? "rose"
          : lower.includes("approve")
          ? "emerald"
          : lower.includes("correction") || lower.includes("revers")
          ? "violet"
          : n.type === "EXPENSE"
          ? "amber"
          : "blue";
        return {
          id: n.id,
          title: n.title,
          message: n.message,
          tone,
          date: isoDay(n.createdAt),
          href: n.link || "/finance/expenses",
        };
      }
    );

    const notifications = [...reminders, ...dbNotifications].slice(0, 8);

    return {
      ok: true,
      data: {
        currentUser: {
          id: me.id,
          name: me.name ?? me.email,
          roleLabel:
            me.role === "FINANCE_MANAGER"
              ? "Finance Manager"
              : "Finance Officer",
        },
        summary,
        projects,
        statusDistribution,
        recentExpenses: expenses.slice(0, 8),
        rejectedExpenses: rejectedList.filter((e) => e.createdById === me.id),
        pendingExpenses: pendingList.filter((e) => e.createdById === me.id),
        notifications,
      },
    };
  } catch (e) {
    console.error("getFinanceDashboardData", e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
