"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma"; // your PrismaClient singleton
import { createClient } from "@/lib/supabase/server"; // your Supabase server client (auth only)

/* ------------------------------------------------------------------ */
/* Types (page.tsx imports these with `import type`)                   */
/* ------------------------------------------------------------------ */

export type ExpenseStatus = "Pending" | "Approved" | "Rejected";

export type ProjectInfo = {
  id: string;
  name: string;
  budget: number; // planned budget, NPR
  confirmedFunding: number; // NPR, funding records the donor confirmed
  startDate: string; // yyyy-mm-dd
  endDate: string; // yyyy-mm-dd
};

export type ExpenseLink =
  | { kind: "activity"; code: string; name: string }
  | { kind: "shared"; category: string };

export type Expense = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  link: ExpenseLink;
  category: string;
  amount: number; // NPR
  payee: string;
  invoiceRef: string;
  billFile: string; // file name shown to the manager
  billUrl: string | null;
  recordedById: string;
  recordedBy: string; // person who entered it (Finance)
  recordedByRole: string;
  claimedBy?: string; // field staff who made the claim, if any
  date: string; // yyyy-mm-dd of the expense
  status: ExpenseStatus;
  reviewedBy?: string;
  reviewedOn?: string;
  rejectionReason?: string;
  notes?: string;
};

export type ExpensePageData = {
  currentUser: { id: string; name: string };
  projects: ProjectInfo[];
  expenses: Expense[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers (not exported, so they stay private to the server)          */
/* ------------------------------------------------------------------ */

const PAGE_PATH = "/manager/expenses"; // change to your real route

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

async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();
  if (!authUser) return null;

  const user = await prisma.user.findUnique({
    where: { supabaseId: authUser.id },
    select: { id: true, name: true, email: true, role: true, organizationId: true, isActive: true },
  });
  if (!user || !user.isActive) return null;
  return user;
}

type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

const canManage = (u: CurrentUser) => u.role === "PROJECT_MANAGER" || u.role === "SUPER_ADMIN";

const projectScope = (u: CurrentUser) =>
  u.role === "SUPER_ADMIN" ? {} : { organizationId: u.organizationId ?? "__none__" };

const errMsg = (e: unknown) =>
  e instanceof ActionError ? e.message : "Something went wrong. Please try again.";

// Name of the bill file taken from its URL, for example "INV-2026-8841.pdf"
function billFileName(url: string | null): string {
  if (!url) return "No bill attached";
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    return last ? decodeURIComponent(last) : "Bill";
  } catch {
    return url.split("?")[0].split("/").pop() || "Bill";
  }
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getExpensePageData(): Promise<ActionResult<ExpensePageData>> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can open this page." };

    const [projectRows, fundingRows, expenseRows] = await Promise.all([
      prisma.project.findMany({
        where: projectScope(me),
        select: { id: true, name: true, budget: true, startDate: true, endDate: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.fundingRecord.groupBy({
        by: ["projectId"],
        where: { status: "CONFIRMED", project: projectScope(me) },
        _sum: { amount: true },
      }),
      prisma.expense.findMany({
        where: { project: projectScope(me) },
        orderBy: { expenseDate: "desc" },
        include: {
          createdBy: { select: { id: true, name: true, email: true, role: true } },
          claimedBy: { select: { name: true, email: true } },
          reviewedBy: { select: { name: true, email: true } },
          activity: { select: { code: true, title: true } },
        },
      }),
    ]);

    const fundingByProject = new Map(fundingRows.map((f) => [f.projectId, Number(f._sum.amount ?? 0)]));

    const projects: ProjectInfo[] = projectRows.map((p) => ({
      id: p.id,
      name: p.name,
      budget: Number(p.budget),
      confirmedFunding: fundingByProject.get(p.id) ?? 0,
      startDate: isoDay(p.startDate),
      endDate: isoDay(p.endDate),
    }));

    const expenses: Expense[] = expenseRows.map((e) => ({
      id: e.id,
      code: e.referenceNo,
      title: e.title,
      projectId: e.projectId,
      link: e.activity
        ? { kind: "activity", code: e.activity.code, name: e.activity.title }
        : { kind: "shared", category: e.category },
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
      status: e.status === "APPROVED" ? "Approved" : e.status === "REJECTED" ? "Rejected" : "Pending",
      reviewedBy: e.reviewedBy ? e.reviewedBy.name ?? e.reviewedBy.email : undefined,
      reviewedOn: e.reviewedAt ? isoDay(e.reviewedAt) : undefined,
      rejectionReason: e.status === "REJECTED" ? e.reviewNote ?? undefined : undefined,
      notes: e.description ?? undefined,
    }));

    return {
      ok: true,
      data: { currentUser: { id: me.id, name: me.name ?? me.email }, projects, expenses },
    };
  } catch (e) {
    console.error("getExpensePageData", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Approve                                                             */
/* ------------------------------------------------------------------ */

// All the rules are checked here on the server, so they cannot be skipped from the browser:
//  - only a pending expense can be approved, and only once
//  - the person who recorded it cannot approve it
//  - a bill must be attached
//  - going above the confirmed funding needs an explicit acknowledgement
export async function approveExpense(
  expenseId: string,
  acknowledgeOverspend: boolean
): Promise<ActionResult<{ code: string; amount: number; projectName: string }>> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can approve expenses." };

    const out = await prisma.$transaction(async (tx) => {
      const e = await tx.expense.findFirst({
        where: { id: expenseId, project: projectScope(me) },
        include: { project: { select: { id: true, name: true } } },
      });
      if (!e) throw new ActionError("Expense not found.");
      if (e.status !== "PENDING") throw new ActionError("This expense was already reviewed.");
      if (e.createdById === me.id) {
        throw new ActionError("You recorded this expense yourself, so another manager must approve it.");
      }
      if (!e.billUrl) throw new ActionError("This expense has no bill attached, so it cannot be approved.");

      const amount = Number(e.amount);
      const [approved, funding] = await Promise.all([
        tx.expense.aggregate({
          where: { projectId: e.projectId, status: "APPROVED" },
          _sum: { amount: true },
        }),
        tx.fundingRecord.aggregate({
          where: { projectId: e.projectId, status: "CONFIRMED" },
          _sum: { amount: true },
        }),
      ]);
      const approvedTotal = Number(approved._sum.amount ?? 0);
      const confirmed = Number(funding._sum.amount ?? 0);
      const exceeds = approvedTotal + amount > confirmed;

      if (exceeds && !acknowledgeOverspend) {
        throw new ActionError("Spending will exceed confirmed funding. Tick the box to acknowledge it first.");
      }

      // The status inside `where` stops two people approving the same expense.
      const changed = await tx.expense.updateMany({
        where: { id: e.id, status: "PENDING" },
        data: { status: "APPROVED", reviewedById: me.id, reviewedAt: new Date(), reviewNote: null },
      });
      if (changed.count !== 1) throw new ActionError("This expense was already reviewed.");

      await tx.notification.create({
        data: {
          userId: e.createdById,
          title: "Expense approved",
          message: `${e.referenceNo} (${npr(amount)}) was approved.`,
          type: "EXPENSE",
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
            approvedBefore: approvedTotal,
            approvedAfter: approvedTotal + amount,
            confirmedFunding: confirmed,
            overspendAcknowledged: exceeds,
          }),
        },
      });

      return { code: e.referenceNo, amount, projectName: e.project.name };
    });

    revalidatePath(PAGE_PATH);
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
    const me = await getCurrentUser();
    if (!me) return { ok: false, error: "You must be signed in." };
    if (!canManage(me)) return { ok: false, error: "Only a Project Manager can reject expenses." };

    const cleaned = reason.trim();
    if (!cleaned) {
      return { ok: false, error: "Rejection reason is required before rejecting this expense." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const e = await tx.expense.findFirst({
        where: { id: expenseId, project: projectScope(me) },
        include: { createdBy: { select: { name: true, email: true } } },
      });
      if (!e) throw new ActionError("Expense not found.");

      const changed = await tx.expense.updateMany({
        where: { id: e.id, status: "PENDING" },
        data: { status: "REJECTED", reviewedById: me.id, reviewedAt: new Date(), reviewNote: cleaned },
      });
      if (changed.count !== 1) throw new ActionError("This expense was already reviewed.");

      await tx.notification.create({
        data: {
          userId: e.createdById,
          title: "Expense rejected",
          message: `${e.referenceNo} was rejected: ${cleaned}`,
          type: "EXPENSE",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REJECT_EXPENSE",
          module: "EXPENSE",
          recordId: e.id,
          details: JSON.stringify({ code: e.referenceNo, amount: Number(e.amount), reason: cleaned }),
        },
      });

      return { code: e.referenceNo, recordedBy: e.createdBy.name ?? e.createdBy.email };
    });

    revalidatePath(PAGE_PATH);
    return { ok: true, data: out };
  } catch (e) {
    console.error("rejectExpense", e);
    return { ok: false, error: errMsg(e) };
  }
}