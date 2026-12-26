"use server";

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireFinanceUser } from "@/lib/auth";
import { revalidateFinanceFlowPaths } from "@/lib/revalidation";
import {
  computeBudgetMetrics,
  computeBudgetedCostPerUnit,
  computeCostPerResult,
  computeFundingOverview,
  round2,
  type FundingOverview,
} from "@/lib/budget-metrics";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type FinanceExpenseStatus =
  | "Pending"
  | "Approved"
  | "Rejected"
  | "Withdrawn";

export type FinanceLinkKind = "activity" | "shared";

export type FinanceActivityOption = {
  id: string;
  code: string;
  title: string;
  allocatedBudget: number;
  approvedExpenses: number;
  pendingExpenses: number;
  remainingBudget: number;
  unitLabel?: string | null;
  budgetedCostPerUnit?: number | null;
  actualCostPerUnit?: number | null;
};

export type FinanceProjectOption = {
  id: string;
  code: string;
  name: string;
  status: string;
  plannedBudget: number;
  allocatedBudget: number;
  confirmedFunding: number;
  approvedExpenses: number;
  pendingExpenses: number;
  remainingBudget: number;
  remainingConfirmedFunding: number;
  startDate: string; // yyyy-mm-dd
  endDate: string; // yyyy-mm-dd
  activities: FinanceActivityOption[];
};

export type FinanceExpenseLink =
  | { kind: "activity"; id: string; code: string; name: string }
  | { kind: "shared"; category: string };

export type FinanceHistoryItem = { date: string; text: string };

export type FinanceExpense = {
  id: string;
  code: string;
  title: string;
  description: string;
  projectId: string;
  activityId: string | null;
  link: FinanceExpenseLink;
  category: string;
  amount: number;
  payee: string;
  invoiceRef: string;
  billFile: string;
  billUrl: string | null;
  recordedById: string;
  recordedBy: string;
  claimedById?: string;
  claimedBy?: string;
  isReimbursementPaid: boolean;
  reimbursementPaidAt?: string;
  date: string; // yyyy-mm-dd
  status: FinanceExpenseStatus;
  reviewedBy?: string;
  reviewedOn?: string;
  rejectionReason?: string;
  notes: string;
  resubmittedFrom?: string;
  resubmittedAs?: string;
  reversalOf?: string;
  history: FinanceHistoryItem[];
};

export type FinanceExpensesPageData = {
  currentUser: { id: string; name: string; roleLabel: string };
  fundingOverview: FundingOverview;
  projects: FinanceProjectOption[];
  staffList: { id: string; name: string }[];
  expenses: FinanceExpense[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const BUCKET = "expense-bills";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_BILL_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

class ActionError extends Error {}

const errMsg = (e: unknown) =>
  e instanceof ActionError ? e.message : "Something went wrong. Please try again.";

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;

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

async function getAuthorizedProjectIds(_userId: string, _role: string, organizationId: string) {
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

async function getStorageClient() {
  const admin = createAdminClient();
  if (admin) return { storage: admin, admin };
  const client = await createClient();
  return { storage: client, admin: null };
}

function storagePathFromUrl(url: string): string | null {
  try {
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const parsed = new URL(url);
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const raw = parsed.pathname.slice(idx + marker.length);
    return raw ? decodeURIComponent(raw) : null;
  } catch {
    return null;
  }
}

function resolveBillMime(file: File): string | null {
  const rawType = file.type.toLowerCase().trim();
  if (rawType && ALLOWED_BILL_MIME[rawType]) {
    return rawType === "image/jpg" ? "image/jpeg" : rawType;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "application/pdf";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return null;
}

async function uploadBillFile(file: File, folder: string): Promise<{ url: string; path: string }> {
  const contentType = resolveBillMime(file);
  if (!contentType) {
    throw new ActionError("Use a PDF, JPG, JPEG, PNG, or WebP bill file.");
  }
  if (file.size <= 0) {
    throw new ActionError("The selected bill file is empty.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new ActionError("The bill file is larger than 5 MB.");
  }

  const { storage, admin } = await getStorageClient();
  const safeName = file.name.replace(/[^\w.\- ]/g, "_").slice(0, 80);
  const path = `${folder}/${randomUUID()}-${safeName}`;
  const body = Buffer.from(await file.arrayBuffer());

  let { error } = await storage.storage
    .from(BUCKET)
    .upload(path, body, { contentType });

  if (error && admin && /bucket|not found/i.test(error.message ?? "")) {
    await admin.storage.createBucket(BUCKET, { public: true }).catch(() => null);
    const retry = await storage.storage
      .from(BUCKET)
      .upload(path, body, { contentType });
    error = retry.error;
  }

  if (error) {
    console.error("Bill upload error:", error);
    throw new ActionError(`Bill upload failed (${error.message || "storage error"}).`);
  }

  const { data } = storage.storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

async function removeStorageByUrls(urls: string[]) {
  const paths = urls
    .map(storagePathFromUrl)
    .filter((p): p is string => Boolean(p));
  if (paths.length === 0) return;
  try {
    const { storage } = await getStorageClient();
    await storage.storage.from(BUCKET).remove(paths);
  } catch (e) {
    console.error("removeStorageByUrls", e);
  }
}

function parseDateOnly(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const d = new Date(`${trimmed}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getFinanceExpensesData(): Promise<
  ActionResult<FinanceExpensesPageData>
> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return { ok: false, error: "You must be signed in as a Finance Officer or Finance Manager." };
    }

    const allowedProjectIds = await getAuthorizedProjectIds(
      me.id,
      me.role,
      me.organizationId
    );

    const [
      projectRows,
      activityRows,
      orgFundingRows,
      projectFundingRows,
      expenseRows,
      staffRows,
      sharedCostRows,
    ] = await Promise.all([
      prisma.project.findMany({
        where: { id: { in: allowedProjectIds }, organizationId: me.organizationId },
        select: {
          id: true,
          code: true,
          name: true,
          status: true,
          budget: true,
          allocatedBudget: true,
          startDate: true,
          endDate: true,
        },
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
          linkedTarget: {
            select: {
              targetValue: true,
              unit: true,
              updates: {
                where: { status: "VERIFIED" },
                select: { actualValue: true },
              },
            },
          },
          primaryTargets: {
            where: { status: { not: "CANCELLED" } },
            take: 1,
            select: {
              targetValue: true,
              unit: true,
              updates: {
                where: { status: "VERIFIED" },
                select: { actualValue: true },
              },
            },
          },
        },
        orderBy: { code: "asc" },
      }),
      prisma.fundingRecord.aggregate({
        where: {
          status: "CONFIRMED",
          project: { organizationId: me.organizationId },
        },
        _sum: { amount: true },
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
        include: {
          createdBy: { select: { id: true, name: true, email: true } },
          claimedBy: { select: { id: true, name: true, email: true } },
          reviewedBy: { select: { name: true, email: true } },
          activity: { select: { id: true, code: true, title: true } },
        },
      }),
      prisma.user.findMany({
        where: {
          organizationId: me.organizationId,
          isActive: true,
          role: { in: ["STAFF", "FINANCE_OFFICER"] },
        },
        select: { id: true, name: true, email: true },
        orderBy: { name: "asc" },
      }),
      prisma.sharedCost.findMany({
        where: {
          projectId: { in: allowedProjectIds },
          project: { organizationId: me.organizationId },
        },
        select: {
          projectId: true,
          amount: true,
          status: true,
          allocations: {
            select: { activityId: true, amount: true },
          },
        },
      }),
    ]);

    const resubmittedAsByCode = new Map<string, string>();
    for (const row of expenseRows) {
      if (row.resubmittedFromCode) {
        resubmittedAsByCode.set(row.resubmittedFromCode, row.referenceNo);
      }
    }

    const expenses: FinanceExpense[] = expenseRows.map((e) => {
      const uiStatus: FinanceExpenseStatus =
        e.status === "APPROVED"
          ? "Approved"
          : e.status === "REJECTED"
          ? "Rejected"
          : e.status === "WITHDRAWN"
          ? "Withdrawn"
          : "Pending";
      const recorder = e.createdBy.name ?? e.createdBy.email;
      const history: FinanceHistoryItem[] = [
        {
          date: isoDay(e.createdAt),
          text: e.resubmittedFromCode
            ? `Resubmitted by ${recorder} (replaces ${e.resubmittedFromCode})`
            : e.reversalOfCode
            ? `Correction requested by ${recorder} (reverses ${e.reversalOfCode})`
            : `Recorded by ${recorder}`,
        },
      ];
      if (e.reviewedBy && e.reviewedAt) {
        history.push({
          date: isoDay(e.reviewedAt),
          text: `${uiStatus === "Rejected" ? "Rejected" : "Approved"} by ${
            e.reviewedBy.name ?? e.reviewedBy.email
          }`,
        });
      }
      const resubmittedAs = resubmittedAsByCode.get(e.referenceNo);
      if (resubmittedAs) {
        history.push({
          date: isoDay(e.updatedAt),
          text: `Resubmitted as ${resubmittedAs}`,
        });
      }

      return {
        id: e.id,
        code: e.referenceNo,
        title: e.title,
        description: e.description ?? "",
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
        recordedBy: recorder,
        claimedById: e.claimedBy?.id ?? undefined,
        claimedBy: e.claimedBy ? e.claimedBy.name ?? e.claimedBy.email : undefined,
        isReimbursementPaid: Boolean(e.isReimbursementPaid),
        reimbursementPaidAt: e.reimbursementPaidAt
          ? isoDay(e.reimbursementPaidAt)
          : undefined,
        date: isoDay(e.expenseDate),
        status: uiStatus,
        reviewedBy: e.reviewedBy ? e.reviewedBy.name ?? e.reviewedBy.email : undefined,
        reviewedOn: e.reviewedAt ? isoDay(e.reviewedAt) : undefined,
        rejectionReason: e.status === "REJECTED" ? e.reviewNote ?? undefined : undefined,
        notes: e.notes ?? "",
        resubmittedFrom: e.resubmittedFromCode ?? undefined,
        resubmittedAs,
        reversalOf: e.reversalOfCode ?? undefined,
        history,
      };
    });

    const projectApproved = new Map<string, number>();
    const projectPending = new Map<string, number>();
    const activityApproved = new Map<string, number>();
    const activityPending = new Map<string, number>();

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

    for (const sc of sharedCostRows) {
      const scAmount = Number(sc.amount);
      if (sc.status === "APPROVED") {
        projectApproved.set(
          sc.projectId,
          (projectApproved.get(sc.projectId) ?? 0) + scAmount
        );
        for (const a of sc.allocations) {
          activityApproved.set(
            a.activityId,
            (activityApproved.get(a.activityId) ?? 0) + Number(a.amount)
          );
        }
      } else if (sc.status === "PENDING" && scAmount > 0) {
        projectPending.set(
          sc.projectId,
          (projectPending.get(sc.projectId) ?? 0) + scAmount
        );
        for (const a of sc.allocations) {
          activityPending.set(
            a.activityId,
            (activityPending.get(a.activityId) ?? 0) + Number(a.amount)
          );
        }
      }
    }

    const fundingByProject = new Map(
      projectFundingRows.map((f) => [f.projectId, Number(f._sum.amount ?? 0)])
    );

    const activitiesByProject = new Map<string, FinanceActivityOption[]>();
    for (const a of activityRows) {
      const m = computeBudgetMetrics({
        allocatedBudget: Number(a.allocatedBudget),
        approvedExpenses: activityApproved.get(a.id) ?? 0,
        pendingExpenses: activityPending.get(a.id) ?? 0,
      });
      const tgt = a.linkedTarget ?? a.primaryTargets[0] ?? null;
      const targetUnits = tgt ? Number(tgt.targetValue) : 0;
      const verifiedActual = tgt
        ? tgt.updates.reduce((s, u) => s + Number(u.actualValue), 0)
        : 0;
      const list = activitiesByProject.get(a.projectId) ?? [];
      list.push({
        id: a.id,
        code: a.code,
        title: a.title,
        allocatedBudget: m.allocatedBudget,
        approvedExpenses: m.approvedExpenses,
        pendingExpenses: m.pendingExpenses,
        remainingBudget: m.remainingBudget,
        unitLabel: tgt?.unit ?? null,
        budgetedCostPerUnit: computeBudgetedCostPerUnit(
          m.allocatedBudget,
          targetUnits
        ),
        actualCostPerUnit: computeCostPerResult(
          m.approvedExpenses,
          verifiedActual
        ),
      });
      activitiesByProject.set(a.projectId, list);
    }

    const projects: FinanceProjectOption[] = projectRows.map((p) => {
      const m = computeBudgetMetrics({
        allocatedBudget: Number(p.budget),
        approvedExpenses: projectApproved.get(p.id) ?? 0,
        pendingExpenses: projectPending.get(p.id) ?? 0,
      });
      const confirmedFunding = fundingByProject.get(p.id) ?? 0;
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        status: p.status,
        plannedBudget: Number(p.budget),
        allocatedBudget: m.allocatedBudget,
        confirmedFunding,
        approvedExpenses: m.approvedExpenses,
        pendingExpenses: m.pendingExpenses,
        remainingBudget: m.remainingBudget,
        remainingConfirmedFunding: round2(confirmedFunding - m.approvedExpenses),
        startDate: isoDay(p.startDate),
        endDate: isoDay(p.endDate),
        activities: activitiesByProject.get(p.id) ?? [],
      };
    });

    const orgProjectsAll = await prisma.project.findMany({
      where: {
        organizationId: me.organizationId,
        organization: { status: "APPROVED" },
        status: { not: "CANCELLED" },
      },
      select: { budget: true },
    });

    const fundingOverview = computeFundingOverview({
      totalConfirmedFunding: Number(orgFundingRows._sum.amount ?? 0),
      projects: orgProjectsAll.map((p) => ({
        plannedBudget: Number(p.budget),
        allocatedBudget: Number(p.budget),
      })),
      expenses: expenses.map((e) => ({ status: e.status, amount: e.amount })),
      sharedCosts: sharedCostRows.map((s) => ({
        status:
          s.status === "APPROVED"
            ? "Approved"
            : s.status === "REJECTED"
            ? "Rejected"
            : s.status === "WITHDRAWN"
            ? "Withdrawn"
            : "Pending",
        amount: Number(s.amount),
      })),
    });

    return {
      ok: true,
      data: {
        currentUser: {
          id: me.id,
          name: me.name ?? me.email,
          roleLabel:
            me.role === "FINANCE_MANAGER" ? "Finance Manager" : "Finance Officer",
        },
        fundingOverview,
        projects,
        staffList: staffRows.map((s) => ({ id: s.id, name: s.name ?? s.email })),
        expenses,
      },
    };
  } catch (e) {
    console.error("getFinanceExpensesData", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Create / Resubmit Expense                                           */
/* ------------------------------------------------------------------ */

export async function createFinanceExpense(
  formData: FormData
): Promise<ActionResult<{ id: string; code: string }>> {
  let uploadedUrl: string | null = null;

  try {
    const me = await requireFinanceUser();
    if (!me) {
      return { ok: false, error: "You must be signed in as a Finance Officer." };
    }

    const projectId = String(formData.get("projectId") ?? "").trim();
    const linkKind = String(formData.get("linkKind") ?? "activity").trim();
    const activityIdParam = String(formData.get("activityId") ?? "").trim();
    const sharedCategory = String(formData.get("sharedCategory") ?? "").trim();
    const category = String(formData.get("category") ?? "").trim();
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const amountRaw = String(formData.get("amount") ?? "").trim();
    const dateRaw = String(formData.get("date") ?? "").trim();
    const payee = String(formData.get("payee") ?? "").trim();
    const invoiceRef = String(formData.get("invoiceRef") ?? "").trim();
    const paymentType = String(formData.get("paymentType") ?? "").trim();
    const claimedByIdParam = String(formData.get("claimedById") ?? "").trim();
    const notes = String(formData.get("notes") ?? "").trim();
    const resubmittedFromCode = String(
      formData.get("resubmittedFromCode") ?? ""
    ).trim();
    const billFileRaw = formData.get("billFile");
    const existingBillUrl = String(formData.get("existingBillUrl") ?? "").trim();

    if (!projectId) return { ok: false, error: "Choose an authorized project." };
    if (linkKind === "activity" && !activityIdParam) {
      return { ok: false, error: "Choose the activity this expense belongs to." };
    }
    if (linkKind === "shared" && !sharedCategory) {
      return { ok: false, error: "Choose a shared cost category." };
    }
    if (!category) return { ok: false, error: "Choose an expense category." };
    if (!title) return { ok: false, error: "Expense title is required." };
    if (!description) return { ok: false, error: "Expense description is required." };

    const amount = round2(Number(amountRaw));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Amount in NPR must be greater than 0." };
    }

    const expenseDate = parseDateOnly(dateRaw);
    if (!expenseDate) return { ok: false, error: "Enter a valid expense date." };
    const today = isoDay(new Date());
    if (dateRaw > today) {
      return { ok: false, error: "Expense date cannot be in the future." };
    }

    if (!payee) return { ok: false, error: "Vendor or paid-to name is required." };
    if (!invoiceRef) return { ok: false, error: "Invoice or bill reference is required." };
    if (paymentType === "reimbursement" && !claimedByIdParam) {
      return { ok: false, error: "Select the staff member claiming reimbursement." };
    }

    const billFile =
      billFileRaw instanceof File && billFileRaw.size > 0 ? billFileRaw : null;
    if (!billFile && (!resubmittedFromCode || !existingBillUrl)) {
      return {
        ok: false,
        error: "Upload a bill, receipt, or invoice file (PDF, JPG, PNG, WebP).",
      };
    }

    const activeProject = await prisma.project.findFirst({
      where: {
        id: projectId,
        organizationId: me.organizationId,
        organization: { status: "APPROVED" },
        status: { in: ["PLANNED", "ONGOING"] },
      },
      select: { id: true },
    });
    if (!activeProject) {
      return { ok: false, error: "You are not authorized to record expenses for this project." };
    }

    let resolvedActivityId: string | null = null;
    if (linkKind === "activity") {
      const act = await prisma.activity.findFirst({
        where: {
          id: activityIdParam,
          projectId,
          project: { organizationId: me.organizationId },
        },
        select: { id: true },
      });
      if (!act) {
        return {
          ok: false,
          error: "The selected activity does not belong to this project.",
        };
      }
      resolvedActivityId = act.id;
    }

    let resolvedClaimedById: string | null = null;
    if (paymentType !== "direct" && claimedByIdParam) {
      const claimUser = await prisma.user.findFirst({
        where: {
          id: claimedByIdParam,
          organizationId: me.organizationId,
          isActive: true,
        },
        select: { id: true },
      });
      if (!claimUser) {
        return { ok: false, error: "Claiming staff member was not found in your organization." };
      }
      resolvedClaimedById = claimUser.id;
    }

    const dupBill = await prisma.expense.findFirst({
      where: {
        project: { organizationId: me.organizationId },
        status: { not: "WITHDRAWN" },
        amount: { gt: 0 },
        payee: { equals: payee, mode: "insensitive" },
        invoiceRef: { equals: invoiceRef, mode: "insensitive" },
        ...(resubmittedFromCode
          ? { referenceNo: { not: resubmittedFromCode } }
          : {}),
      },
      select: { referenceNo: true, payee: true, invoiceRef: true },
    });
    if (dupBill) {
      return {
        ok: false,
        error: `Duplicate bill: "${dupBill.payee ?? payee}" already has invoice "${dupBill.invoiceRef ?? invoiceRef}" (${dupBill.referenceNo}).`,
      };
    }

    if (billFile) {
      const uploaded = await uploadBillFile(billFile, projectId);
      uploadedUrl = uploaded.url;
    }
    const finalBillUrl = uploadedUrl ?? existingBillUrl;

    const created = await prisma.$transaction(async (tx) => {
      if (resubmittedFromCode) {
        const old = await tx.expense.findFirst({
          where: {
            referenceNo: resubmittedFromCode,
            project: { organizationId: me.organizationId },
            status: "REJECTED",
          },
          select: { id: true },
        });
        if (!old) {
          throw new ActionError("The rejected expense to resubmit was not found.");
        }
        const already = await tx.expense.findFirst({
          where: { resubmittedFromCode },
          select: { id: true },
        });
        if (already) {
          throw new ActionError("This rejected expense was already resubmitted.");
        }
      }

      const existingRefs = await tx.expense.findMany({
        where: { referenceNo: { startsWith: "EXP-" } },
        select: { referenceNo: true },
      });
      const maxNum = existingRefs.reduce((max, r) => {
        const n = Number(r.referenceNo.replace("EXP-", ""));
        return Number.isFinite(n) && n > max ? n : max;
      }, 100);
      const referenceNo = `EXP-${maxNum + 1}`;

      const exp = await tx.expense.create({
        data: {
          projectId,
          createdById: me.id,
          activityId: resolvedActivityId,
          claimedById: resolvedClaimedById,
          referenceNo,
          title,
          description,
          notes,
          sharedCategory: linkKind === "shared" ? sharedCategory : null,
          category,
          amount,
          expenseDate,
          billUrl: finalBillUrl,
          payee,
          invoiceRef,
          resubmittedFromCode: resubmittedFromCode || null,
          status: "PENDING",
        },
        select: { id: true, referenceNo: true },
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
            title: resubmittedFromCode
              ? "Corrected expense waiting for approval"
              : "New expense waiting for approval",
            message: `${exp.referenceNo}: ${title} (${npr(amount)}) submitted by ${
              me.name ?? me.email
            }.`,
            type: "EXPENSE" as const,
            link: "/manager/expenses",
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: resubmittedFromCode ? "RESUBMIT_EXPENSE" : "RECORD_EXPENSE",
          module: "EXPENSE",
          recordId: exp.id,
          details: JSON.stringify({
            code: exp.referenceNo,
            projectId,
            activityId: resolvedActivityId,
            amount,
            title,
            resubmittedFromCode: resubmittedFromCode || null,
          }),
        },
      });

      return exp;
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: { id: created.id, code: created.referenceNo } };
  } catch (e) {
    if (uploadedUrl) await removeStorageByUrls([uploadedUrl]);
    console.error("createFinanceExpense", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Edit Pending Expense                                                */
/* ------------------------------------------------------------------ */

export async function updateFinanceExpense(
  formData: FormData
): Promise<ActionResult<{ code: string }>> {
  let newUploadedUrl: string | null = null;

  try {
    const me = await requireFinanceUser();
    if (!me) {
      return { ok: false, error: "You must be signed in as a Finance Officer." };
    }

    const expenseId = String(formData.get("expenseId") ?? "").trim();
    const projectId = String(formData.get("projectId") ?? "").trim();
    const linkKind = String(formData.get("linkKind") ?? "activity").trim();
    const activityIdParam = String(formData.get("activityId") ?? "").trim();
    const sharedCategory = String(formData.get("sharedCategory") ?? "").trim();
    const category = String(formData.get("category") ?? "").trim();
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const amountRaw = String(formData.get("amount") ?? "").trim();
    const dateRaw = String(formData.get("date") ?? "").trim();
    const payee = String(formData.get("payee") ?? "").trim();
    const invoiceRef = String(formData.get("invoiceRef") ?? "").trim();
    const paymentType = String(formData.get("paymentType") ?? "").trim();
    const claimedByIdParam = String(formData.get("claimedById") ?? "").trim();
    const notes = String(formData.get("notes") ?? "").trim();
    const billFileRaw = formData.get("billFile");
    const existingBillUrl = String(formData.get("existingBillUrl") ?? "").trim();

    if (!expenseId) return { ok: false, error: "Expense ID is required." };
    if (!projectId) return { ok: false, error: "Choose an authorized project." };
    if (linkKind === "activity" && !activityIdParam) {
      return { ok: false, error: "Choose the activity this expense belongs to." };
    }
    if (linkKind === "shared" && !sharedCategory) {
      return { ok: false, error: "Choose a shared cost category." };
    }
    if (!category || !title || !description || !payee || !invoiceRef) {
      return { ok: false, error: "Please complete all required expense fields." };
    }
    if (paymentType === "reimbursement" && !claimedByIdParam) {
      return { ok: false, error: "Select the staff member claiming reimbursement." };
    }

    const amount = round2(Number(amountRaw));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Amount in NPR must be greater than 0." };
    }
    const expenseDate = parseDateOnly(dateRaw);
    if (!expenseDate || dateRaw > isoDay(new Date())) {
      return { ok: false, error: "Enter a valid expense date not in the future." };
    }

    const existing = await prisma.expense.findFirst({
      where: {
        id: expenseId,
        project: { organizationId: me.organizationId },
      },
      select: {
        id: true,
        projectId: true,
        referenceNo: true,
        createdById: true,
        status: true,
        billUrl: true,
      },
    });
    if (!existing) return { ok: false, error: "Expense not found." };
    if (existing.createdById !== me.id) {
      return { ok: false, error: "You can only edit pending expenses that you recorded." };
    }
    if (existing.status !== "PENDING") {
      return { ok: false, error: "Only pending expenses can be edited." };
    }

    const billFile =
      billFileRaw instanceof File && billFileRaw.size > 0 ? billFileRaw : null;
    if (!billFile && (!existing.billUrl || !existingBillUrl)) {
      return {
        ok: false,
        error: "Upload a supporting bill, receipt, or invoice file (PDF, JPG, PNG, WebP).",
      };
    }

    const validProject = await prisma.project.findFirst({
      where: {
        id: projectId,
        organizationId: me.organizationId,
        organization: { status: "APPROVED" },
        ...(projectId === existing.projectId
          ? { status: { not: "CANCELLED" } }
          : { status: { in: ["PLANNED", "ONGOING"] } }),
      },
      select: { id: true },
    });
    if (!validProject) {
      return { ok: false, error: "You are not authorized for this project." };
    }

    let resolvedActivityId: string | null = null;
    if (linkKind === "activity") {
      const act = await prisma.activity.findFirst({
        where: {
          id: activityIdParam,
          projectId,
          project: { organizationId: me.organizationId },
        },
        select: { id: true },
      });
      if (!act) {
        return { ok: false, error: "Selected activity does not belong to this project." };
      }
      resolvedActivityId = act.id;
    }

    let resolvedClaimedById: string | null = null;
    if (paymentType !== "direct" && claimedByIdParam) {
      const claimUser = await prisma.user.findFirst({
        where: { id: claimedByIdParam, organizationId: me.organizationId, isActive: true },
        select: { id: true },
      });
      if (!claimUser) {
        return { ok: false, error: "Claiming staff member not found." };
      }
      resolvedClaimedById = claimUser.id;
    }

    const dupBill = await prisma.expense.findFirst({
      where: {
        id: { not: existing.id },
        project: { organizationId: me.organizationId },
        status: { not: "WITHDRAWN" },
        amount: { gt: 0 },
        payee: { equals: payee, mode: "insensitive" },
        invoiceRef: { equals: invoiceRef, mode: "insensitive" },
      },
      select: { referenceNo: true, payee: true, invoiceRef: true },
    });
    if (dupBill) {
      return {
        ok: false,
        error: `Duplicate bill: "${dupBill.payee ?? payee}" already has invoice "${dupBill.invoiceRef ?? invoiceRef}" (${dupBill.referenceNo}).`,
      };
    }

    if (billFile) {
      const uploaded = await uploadBillFile(billFile, projectId);
      newUploadedUrl = uploaded.url;
    }

    await prisma.$transaction(async (tx) => {
      const updated = await tx.expense.updateMany({
        where: { id: existing.id, status: "PENDING", createdById: me.id },
        data: {
          projectId,
          activityId: resolvedActivityId,
          claimedById: resolvedClaimedById,
          title,
          description,
          notes,
          sharedCategory: linkKind === "shared" ? sharedCategory : null,
          category,
          amount,
          expenseDate,
          payee,
          invoiceRef,
          ...(newUploadedUrl ? { billUrl: newUploadedUrl } : {}),
        },
      });
      if (updated.count !== 1) {
        throw new ActionError("This expense is no longer pending and cannot be edited.");
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "EDIT_EXPENSE",
          module: "EXPENSE",
          recordId: existing.id,
          details: JSON.stringify({
            code: existing.referenceNo,
            projectId,
            activityId: resolvedActivityId,
            amount,
            title,
          }),
        },
      });
    });

    if (newUploadedUrl && existing.billUrl && existing.billUrl !== newUploadedUrl) {
      await removeStorageByUrls([existing.billUrl]);
    }
    revalidateFinanceFlowPaths();
    return { ok: true, data: { code: existing.referenceNo } };
  } catch (e) {
    if (newUploadedUrl) await removeStorageByUrls([newUploadedUrl]);
    console.error("updateFinanceExpense", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Withdraw / Request Correction                                       */
/* ------------------------------------------------------------------ */

export async function withdrawFinanceExpense(
  expenseId: string
): Promise<ActionResult<{ code: string }>> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return { ok: false, error: "You must be signed in as a Finance Officer." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const exp = await tx.expense.findFirst({
        where: {
          id: expenseId,
          project: { organizationId: me.organizationId },
        },
        select: { id: true, referenceNo: true, createdById: true, status: true },
      });
      if (!exp) throw new ActionError("Expense not found.");
      if (exp.createdById !== me.id) {
        throw new ActionError("You can only withdraw pending expenses that you recorded.");
      }

      const changed = await tx.expense.updateMany({
        where: { id: exp.id, status: "PENDING", createdById: me.id },
        data: { status: "WITHDRAWN" },
      });
      if (changed.count !== 1) {
        throw new ActionError("Only pending expenses can be withdrawn.");
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "WITHDRAW_EXPENSE",
          module: "EXPENSE",
          recordId: exp.id,
          details: JSON.stringify({ code: exp.referenceNo }),
        },
      });

      return { code: exp.referenceNo };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("withdrawFinanceExpense", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function requestExpenseCorrection(
  expenseId: string,
  reason: string
): Promise<ActionResult<{ code: string; originalCode: string }>> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return { ok: false, error: "You must be signed in as a Finance Officer." };
    }

    const cleaned = reason.trim();
    if (!cleaned) {
      return { ok: false, error: "Reason is required before requesting a correction." };
    }

    const allowedProjectIds = await getAuthorizedProjectIds(
      me.id,
      me.role,
      me.organizationId
    );

    const out = await prisma.$transaction(async (tx) => {
      const target = await tx.expense.findFirst({
        where: {
          id: expenseId,
          projectId: { in: allowedProjectIds },
          project: { organizationId: me.organizationId },
        },
      });
      if (!target) throw new ActionError("Expense not found.");
      if (target.status !== "APPROVED") {
        throw new ActionError("Only approved expenses can have a correction reversal requested.");
      }
      if (target.reversalOfCode) {
        throw new ActionError("Reversal entries cannot be reversed again.");
      }

      const existingReversal = await tx.expense.findFirst({
        where: {
          reversalOfCode: target.referenceNo,
          status: { in: ["PENDING", "APPROVED"] },
        },
        select: { referenceNo: true },
      });
      if (existingReversal) {
        throw new ActionError(
          `Correction ${existingReversal.referenceNo} already exists for ${target.referenceNo}.`
        );
      }

      const existingRefs = await tx.expense.findMany({
        where: { referenceNo: { startsWith: "EXP-" } },
        select: { referenceNo: true },
      });
      const maxNum = existingRefs.reduce((max, r) => {
        const n = Number(r.referenceNo.replace("EXP-", ""));
        return Number.isFinite(n) && n > max ? n : max;
      }, 100);
      const code = `EXP-${maxNum + 1}`;

      const reversal = await tx.expense.create({
        data: {
          projectId: target.projectId,
          createdById: me.id,
          activityId: target.activityId,
          claimedById: target.claimedById,
          referenceNo: code,
          title: `Reversal of ${target.referenceNo}: ${target.title}`,
          description: `Correction reversal for ${target.referenceNo}: ${cleaned}`,
          notes: `Reason for correction: ${cleaned}`,
          sharedCategory: target.sharedCategory,
          category: target.category,
          amount: -Number(target.amount),
          expenseDate: new Date(),
          billUrl: target.billUrl,
          payee: target.payee,
          invoiceRef: target.invoiceRef,
          reversalOfCode: target.referenceNo,
          status: "PENDING",
        },
        select: { id: true, referenceNo: true },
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
            title: "Expense correction requested",
            message: `${code} reverses ${target.referenceNo} (-${npr(
              Number(target.amount)
            )}): ${cleaned}`,
            type: "EXPENSE" as const,
            link: "/manager/expenses",
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REQUEST_EXPENSE_REVERSAL",
          module: "EXPENSE",
          recordId: reversal.id,
          details: JSON.stringify({
            code,
            reversalOf: target.referenceNo,
            amount: -Number(target.amount),
            reason: cleaned,
          }),
        },
      });

      return { code, originalCode: target.referenceNo };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("requestExpenseCorrection", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Mark Reimbursement Paid                                             */
/* ------------------------------------------------------------------ */

export async function markReimbursementPaid(
  expenseId: string
): Promise<ActionResult<{ code: string }>> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return { ok: false, error: "You must be signed in as a Finance Officer." };
    }

    const out = await prisma.$transaction(async (tx) => {
      const exp = await tx.expense.findFirst({
        where: {
          id: expenseId,
          project: { organizationId: me.organizationId },
        },
        select: {
          id: true,
          referenceNo: true,
          title: true,
          amount: true,
          status: true,
          claimedById: true,
          isReimbursementPaid: true,
        },
      });
      if (!exp) throw new ActionError("Expense not found.");
      if (!exp.claimedById) {
        throw new ActionError("Only staff reimbursements can be marked as paid.");
      }
      if (exp.status !== "APPROVED" || Number(exp.amount) <= 0) {
        throw new ActionError("Reimbursement can be marked paid only after PM approval.");
      }
      if (exp.isReimbursementPaid) {
        throw new ActionError("This reimbursement is already marked as paid.");
      }

      const now = new Date();
      const updated = await tx.expense.updateMany({
        where: { id: exp.id, status: "APPROVED", isReimbursementPaid: false },
        data: {
          isReimbursementPaid: true,
          reimbursementPaidAt: now,
          reimbursementPaidById: me.id,
        },
      });
      if (updated.count !== 1) {
        throw new ActionError("This reimbursement was already updated.");
      }

      await tx.notification.create({
        data: {
          userId: exp.claimedById,
          title: "Reimbursement paid",
          message: `Your reimbursement claim for ${exp.referenceNo} (${exp.title}, ${npr(
            Number(exp.amount)
          )}) has been paid.`,
          type: "EXPENSE",
          link: "/staff/dashboard",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "MARK_REIMBURSEMENT_PAID",
          module: "EXPENSE",
          recordId: exp.id,
          details: JSON.stringify({
            code: exp.referenceNo,
            claimedById: exp.claimedById,
            amount: Number(exp.amount),
            paidAt: now.toISOString(),
          }),
        },
      });

      return { code: exp.referenceNo };
    });

    revalidateFinanceFlowPaths();
    return { ok: true, data: out };
  } catch (e) {
    console.error("markReimbursementPaid", e);
    return { ok: false, error: errMsg(e) };
  }
}
