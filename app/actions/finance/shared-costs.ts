"use server";

// Finance: Shared Costs (backend).
//
// Finance Officers record common shared expenses (e.g. Salary, Office Rent,
// Electricity, Internet) with a mandatory supporting bill/receipt and split them either:
//  - across multiple projects (Equal / Proportional / Manual), OR
//  - within one project across its activities.
//
// New entries start as PENDING and wait for Project Manager approval before
// counting toward project/activity spending. Pending entries owned by the
// user can be edited; Rejected entries can be fixed & resubmitted as a new
// PENDING entry; Approved entries are immutable.

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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
  isMine: boolean;
  billUrl: string | null;
  billFile: string;
  resubmittedFrom?: string;
  resubmittedAs?: string;
  projectShares: FinanceSharedCostProjectShare[];
  allocations: FinanceSharedCostAllocation[];
};

export type FinanceSharedCostActivity = {
  id: string;
  code: string;
  title: string;
  allocatedBudget: number;
  approvedExpenses: number;
  pendingExpenses: number;
  remainingBudget: number;
};

export type FinanceSharedCostProject = {
  id: string;
  code: string;
  name: string;
  budget: number;
  allocatedBudget: number;
  approvedExpenses: number;
  pendingExpenses: number;
  remainingBudget: number;
  activities: FinanceSharedCostActivity[];
};

export type FinanceSharedCostsPageData = {
  currentUser: { id: string; name: string; roleLabel: string };
  projects: FinanceSharedCostProject[];
  costs: FinanceSharedCost[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const BUCKET = "expense-bills";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_BILL_MIME: Record<string, true> = {
  "application/pdf": true,
  "image/jpeg": true,
  "image/jpg": true,
  "image/png": true,
  "image/webp": true,
};

class ActionError extends Error {}

const errMsg = (e: unknown) =>
  e instanceof ActionError ? e.message : "Something went wrong. Please try again.";

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;
const addPaisa = (map: Map<string, number>, key: string, amount: number) => {
  map.set(key, (map.get(key) ?? 0) + Math.round(amount * 100));
};
const fromPaisa = (paisa: number) => Math.round(paisa) / 100;

function billFileName(url?: string | null): string {
  if (!url) return "No bill attached";
  try {
    const clean = url.split("?")[0];
    const last = decodeURIComponent(clean.split("/").pop() || "");
    return last.replace(/^[0-9a-f-]{36}-/i, "") || "Supporting bill";
  } catch {
    return url.split("?")[0].split("/").pop() || "Supporting bill";
  }
}

async function getAuthorizedProjectIds(
  _userId: string,
  _role: string,
  organizationId: string
) {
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

function parseDateOnly(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const d = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || isoDay(d) !== trimmed) return null;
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

function toDbMethod(m?: string): string {
  const u = (m ?? "").trim().toUpperCase();
  if (u === "EQUAL") return "EQUAL";
  if (u === "PROPORTIONAL") return "PROPORTIONAL";
  return "MANUAL";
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
    console.error("Shared cost bill upload error:", error);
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

type ParsedSplitResult =
  | {
      mode: "project";
      projectAllocations: { projectId: string; amount: number }[];
    }
  | {
      mode: "activity";
      projectId: string;
      allocations: { activityId: string; amount: number }[];
    };

async function parseAndValidateSplit(
  formData: FormData,
  amount: number,
  organizationId: string,
  allowedProjectIds: string[]
): Promise<ParsedSplitResult> {
  const rawProjAllocs = String(formData.get("projectAllocations") ?? "").trim();
  const rawActAllocs = String(formData.get("allocations") ?? "").trim();

  let parsedProj: { projectId: string; amount: number }[] = [];
  if (rawProjAllocs) {
    try {
      const arr = JSON.parse(rawProjAllocs);
      if (Array.isArray(arr)) {
        parsedProj = arr
          .map((p) => ({
            projectId: String(p?.projectId ?? "").trim(),
            amount: round2(Number(p?.amount)),
          }))
          .filter((p) => p.projectId && Number.isFinite(p.amount) && p.amount > 0);
      }
    } catch {
      throw new ActionError("Invalid project split format.");
    }
  }

  if (parsedProj.length > 0) {
    const seenProjects = new Set<string>();
    for (const p of parsedProj) {
      if (seenProjects.has(p.projectId)) {
        throw new ActionError("Each project can appear only once in a shared cost split.");
      }
      seenProjects.add(p.projectId);
      if (!allowedProjectIds.includes(p.projectId)) {
        throw new ActionError("All selected projects must belong to your organization.");
      }
    }

    const projTotal = round2(parsedProj.reduce((sum, p) => sum + p.amount, 0));
    if (projTotal !== amount) {
      throw new ActionError(
        `Allocated project total (${npr(projTotal)}) must equal the original expense amount (${npr(amount)}).`
      );
    }

    return { mode: "project", projectAllocations: parsedProj };
  }

  const projectId = String(formData.get("projectId") ?? "").trim();
  if (!projectId) throw new ActionError("Choose an authorized project.");
  if (!allowedProjectIds.includes(projectId)) {
    throw new ActionError("You are not authorized to record shared costs for this project.");
  }

  let parsedAct: { activityId: string; amount: number }[] = [];
  if (rawActAllocs) {
    try {
      const arr = JSON.parse(rawActAllocs);
      if (Array.isArray(arr)) {
        parsedAct = arr
          .map((a) => ({
            activityId: String(a?.activityId ?? "").trim(),
            amount: round2(Number(a?.amount)),
          }))
          .filter((a) => a.activityId && Number.isFinite(a.amount) && a.amount > 0);
      }
    } catch {
      throw new ActionError("Invalid activity allocation format.");
    }
  }

  if (parsedAct.length === 0) {
    throw new ActionError("Allocate the cost to at least one activity.");
  }

  const allocationTotal = round2(parsedAct.reduce((sum, a) => sum + a.amount, 0));
  if (allocationTotal !== amount) {
    throw new ActionError("Activity allocation total must equal the shared cost amount.");
  }

  const seen = new Set<string>();
  for (const a of parsedAct) {
    if (seen.has(a.activityId)) {
      throw new ActionError("Each activity can receive only one allocation.");
    }
    seen.add(a.activityId);
  }

  const validActivities = await prisma.activity.findMany({
    where: {
      id: { in: parsedAct.map((a) => a.activityId) },
      projectId,
      project: { organizationId },
    },
    select: { id: true },
  });
  const validIds = new Set(validActivities.map((a) => a.id));
  if (parsedAct.some((a) => !validIds.has(a.activityId))) {
    throw new ActionError("Each allocation must use an activity of the selected project.");
  }

  return { mode: "activity", projectId, allocations: parsedAct };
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

    const [projectRows, activityRows, costRows, expProjAgg, expActAgg] = await Promise.all([
      prisma.project.findMany({
        where: {
          id: { in: allowedProjectIds },
          organizationId: me.organizationId,
          status: { not: "CANCELLED" },
        },
        select: { id: true, code: true, name: true, budget: true },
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
      prisma.expense.groupBy({
        by: ["projectId", "status"],
        where: {
          projectId: { in: allowedProjectIds },
          project: { organizationId: me.organizationId },
          status: { in: ["APPROVED", "PENDING"] },
        },
        _sum: { amount: true },
      }),
      prisma.expense.groupBy({
        by: ["activityId", "status"],
        where: {
          projectId: { in: allowedProjectIds },
          project: { organizationId: me.organizationId },
          activityId: { not: null },
          status: { in: ["APPROVED", "PENDING"] },
        },
        _sum: { amount: true },
      }),
    ]);

    const projApprovedPaisa = new Map<string, number>();
    const projPendingPaisa = new Map<string, number>();
    for (const row of expProjAgg) {
      const amt = Number(row._sum.amount ?? 0);
      if (row.status === "APPROVED") addPaisa(projApprovedPaisa, row.projectId, amt);
      else if (row.status === "PENDING" && amt > 0) addPaisa(projPendingPaisa, row.projectId, amt);
    }

    const actApprovedPaisa = new Map<string, number>();
    const actPendingPaisa = new Map<string, number>();
    for (const row of expActAgg) {
      if (!row.activityId) continue;
      const amt = Number(row._sum.amount ?? 0);
      if (row.status === "APPROVED") addPaisa(actApprovedPaisa, row.activityId, amt);
      else if (row.status === "PENDING" && amt > 0) addPaisa(actPendingPaisa, row.activityId, amt);
    }

    const resubmittedAsByCode = new Map<string, string>();
    for (const c of costRows) {
      const amt = Number(c.amount);
      if (c.status === "APPROVED") {
        addPaisa(projApprovedPaisa, c.projectId, amt);
        for (const a of c.allocations) {
          addPaisa(actApprovedPaisa, a.activityId, Number(a.amount));
        }
      } else if (c.status === "PENDING" && amt > 0) {
        addPaisa(projPendingPaisa, c.projectId, amt);
        for (const a of c.allocations) {
          addPaisa(actPendingPaisa, a.activityId, Number(a.amount));
        }
      }
      if (c.resubmittedFromCode && c.status !== "WITHDRAWN") {
        const code = c.groupCode || `SHC-${c.id.slice(-6).toUpperCase()}`;
        if (!resubmittedAsByCode.has(c.resubmittedFromCode)) {
          resubmittedAsByCode.set(c.resubmittedFromCode, code);
        }
      }
    }

    const activitiesByProject = new Map<string, FinanceSharedCostActivity[]>();
    for (const a of activityRows) {
      const allocatedBudget = Number(a.allocatedBudget);
      const approvedExpenses = fromPaisa(actApprovedPaisa.get(a.id) ?? 0);
      const pendingExpenses = fromPaisa(actPendingPaisa.get(a.id) ?? 0);
      const list = activitiesByProject.get(a.projectId) ?? [];
      list.push({
        id: a.id,
        code: a.code,
        title: a.title,
        allocatedBudget,
        approvedExpenses,
        pendingExpenses,
        remainingBudget: round2(allocatedBudget - approvedExpenses),
      });
      activitiesByProject.set(a.projectId, list);
    }

    const projects: FinanceSharedCostProject[] = projectRows.map((p) => {
      const budget = Number(p.budget);
      const approvedExpenses = fromPaisa(projApprovedPaisa.get(p.id) ?? 0);
      const pendingExpenses = fromPaisa(projPendingPaisa.get(p.id) ?? 0);
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        budget,
        allocatedBudget: budget,
        approvedExpenses,
        pendingExpenses,
        remainingBudget: round2(budget - approvedExpenses),
        activities: activitiesByProject.get(p.id) ?? [],
      };
    });

    const grouped = new Map<string, FinanceSharedCost>();

    for (const c of costRows) {
      const key = c.groupCode || c.id;
      const code = c.groupCode || `SHC-${c.id.slice(-6).toUpperCase()}`;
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
          code,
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
          isMine: c.createdById === me.id,
          billUrl: c.billUrl ?? null,
          billFile: billFileName(c.billUrl),
          resubmittedFrom: c.resubmittedFromCode ?? undefined,
          resubmittedAs: resubmittedAsByCode.get(code),
          projectShares: [projShare],
          allocations: actAllocs,
        });
      } else {
        existing.amount = round2(existing.amount + amt);
        existing.projectShares.push(projShare);
        existing.project = `${existing.projectShares.length} Projects`;
        existing.allocations.push(...actAllocs);
        if (!existing.billUrl && c.billUrl) {
          existing.billUrl = c.billUrl;
          existing.billFile = billFileName(c.billUrl);
        }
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
/* Create (and Resubmit Rejected)                                      */
/* ------------------------------------------------------------------ */

export async function createFinanceSharedCost(
  formData: FormData
): Promise<ActionResult<{ id: string; code: string }>> {
  let uploadedUrl: string | null = null;
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer or Finance Manager.",
      };
    }

    const title = String(formData.get("title") ?? "").trim();
    const category = String(formData.get("category") ?? "").trim() || "General";
    const notes = String(formData.get("notes") ?? "").trim();
    const dateRaw = String(formData.get("date") ?? "").trim();
    const methodDb = toDbMethod(String(formData.get("allocationMethod") ?? ""));
    const resubmittedFromRaw = String(formData.get("resubmittedFromCode") ?? "").trim() || null;

    if (!title) return { ok: false, error: "Cost title is required." };

    const amount = round2(Number(formData.get("amount")));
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
    const split = await parseAndValidateSplit(
      formData,
      amount,
      me.organizationId,
      allowedProjectIds
    );

    let canonicalResubmittedFrom: string | null = null;
    let sourceBillUrl: string | null = null;
    if (resubmittedFromRaw) {
      const sourceRows = await prisma.sharedCost.findMany({
        where: {
          project: { organizationId: me.organizationId },
          OR: [{ groupCode: resubmittedFromRaw }, { id: resubmittedFromRaw }],
        },
        select: { id: true, groupCode: true, status: true, billUrl: true },
      });
      if (sourceRows.length === 0) {
        return { ok: false, error: "Rejected shared cost record not found." };
      }
      if (sourceRows.some((r) => r.status !== "REJECTED")) {
        return { ok: false, error: "Only rejected shared costs can be resubmitted." };
      }
      canonicalResubmittedFrom =
        sourceRows[0].groupCode || `SHC-${sourceRows[0].id.slice(-6).toUpperCase()}`;
      sourceBillUrl = sourceRows.find((r) => r.billUrl)?.billUrl ?? null;

      const existingResubmit = await prisma.sharedCost.findFirst({
        where: {
          project: { organizationId: me.organizationId },
          resubmittedFromCode: canonicalResubmittedFrom,
          status: { not: "WITHDRAWN" },
        },
        select: { id: true },
      });
      if (existingResubmit) {
        return {
          ok: false,
          error: `${canonicalResubmittedFrom} has already been resubmitted.`,
        };
      }
    }

    const maybeFile = formData.get("billFile");
    const hasNewFile = maybeFile instanceof File && maybeFile.size > 0;
    const reuseBill =
      String(formData.get("reuseExistingBill") ?? "") === "true" && sourceBillUrl;

    if (!hasNewFile && !reuseBill) {
      return {
        ok: false,
        error: "Supporting bill / receipt (PDF, JPG, PNG, or WebP) is required.",
      };
    }

    let billUrl = sourceBillUrl;
    if (hasNewFile) {
      const uploaded = await uploadBillFile(
        maybeFile,
        `${me.organizationId}/shared-costs`
      );
      uploadedUrl = uploaded.url;
      billUrl = uploaded.url;
    }
    if (!billUrl) {
      return { ok: false, error: "Supporting bill / receipt is required." };
    }

    const groupCode = `SHC-${randomUUID().slice(0, 6).toUpperCase()}`;

    const created = await prisma.$transaction(async (tx) => {
      const createdIds: string[] = [];

      if (split.mode === "project") {
        for (const p of split.projectAllocations) {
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
              billUrl,
              resubmittedFromCode: canonicalResubmittedFrom,
              status: "PENDING",
            },
            select: { id: true },
          });
          createdIds.push(row.id);
        }
      } else {
        const row = await tx.sharedCost.create({
          data: {
            projectId: split.projectId,
            createdById: me.id,
            groupCode,
            title,
            category,
            allocationMethod: methodDb,
            description: notes || null,
            amount,
            costDate,
            billUrl,
            resubmittedFromCode: canonicalResubmittedFrom,
            status: "PENDING",
            allocations: {
              create: split.allocations.map((a) => ({
                activityId: a.activityId,
                amount: a.amount,
              })),
            },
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
            title: canonicalResubmittedFrom
              ? "Shared cost corrected and resubmitted"
              : "New shared cost waiting for approval",
            message: `${groupCode}: ${title} (${npr(amount)}) submitted by ${me.name ?? me.email}.`,
            type: "EXPENSE" as const,
            link: "/manager/expenses",
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: canonicalResubmittedFrom
            ? "RESUBMIT_SHARED_COST"
            : "RECORD_SHARED_COST",
          module: "EXPENSE",
          recordId: createdIds[0],
          details: JSON.stringify({
            groupCode,
            resubmittedFromCode: canonicalResubmittedFrom,
            amount,
            title,
            category,
            method: methodDb,
            split,
          }),
        },
      });

      return { id: groupCode, code: groupCode };
    });

    revalidateFinanceFlowPaths();
    revalidatePath("/finance/shared-costs");
    return { ok: true, data: created };
  } catch (e) {
    if (uploadedUrl) {
      await removeStorageByUrls([uploadedUrl]);
    }
    console.error("createFinanceSharedCost", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Update (Pending & owned by Finance user only)                       */
/* ------------------------------------------------------------------ */

export async function updateFinanceSharedCost(
  formData: FormData
): Promise<ActionResult<{ id: string; code: string }>> {
  let uploadedUrl: string | null = null;
  let oldBillToRemove: string | null = null;

  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer or Finance Manager.",
      };
    }

    const idOrGroup = String(formData.get("id") ?? "").trim();
    if (!idOrGroup) return { ok: false, error: "Shared cost ID is required." };

    const title = String(formData.get("title") ?? "").trim();
    const category = String(formData.get("category") ?? "").trim() || "General";
    const notes = String(formData.get("notes") ?? "").trim();
    const dateRaw = String(formData.get("date") ?? "").trim();
    const methodDb = toDbMethod(String(formData.get("allocationMethod") ?? ""));

    if (!title) return { ok: false, error: "Cost title is required." };

    const amount = round2(Number(formData.get("amount")));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Amount in NPR must be greater than 0." };
    }

    const costDate = parseDateOnly(dateRaw);
    if (!costDate) return { ok: false, error: "Enter a valid expense date." };
    if (dateRaw > isoDay(new Date())) {
      return { ok: false, error: "Expense date cannot be in the future." };
    }

    const existingRows = await prisma.sharedCost.findMany({
      where: {
        project: { organizationId: me.organizationId },
        OR: [{ groupCode: idOrGroup }, { id: idOrGroup }],
      },
      select: {
        id: true,
        groupCode: true,
        status: true,
        createdById: true,
        billUrl: true,
        resubmittedFromCode: true,
      },
    });

    if (existingRows.length === 0) {
      return { ok: false, error: "Shared cost record not found." };
    }
    if (existingRows.some((r) => r.status !== "PENDING")) {
      return {
        ok: false,
        error: "Only Pending shared costs can be edited. Approved records are locked.",
      };
    }
    if (existingRows.some((r) => r.createdById !== me.id)) {
      return {
        ok: false,
        error: "You can only edit pending shared costs you created yourself.",
      };
    }

    const allowedProjectIds = await getAuthorizedProjectIds(
      me.id,
      me.role,
      me.organizationId
    );
    const split = await parseAndValidateSplit(
      formData,
      amount,
      me.organizationId,
      allowedProjectIds
    );

    const existingBillUrl = existingRows.find((r) => r.billUrl)?.billUrl ?? null;
    const maybeFile = formData.get("billFile");
    const hasNewFile = maybeFile instanceof File && maybeFile.size > 0;

    let finalBillUrl = existingBillUrl;
    if (hasNewFile) {
      const uploaded = await uploadBillFile(
        maybeFile,
        `${me.organizationId}/shared-costs`
      );
      uploadedUrl = uploaded.url;
      finalBillUrl = uploaded.url;
      if (existingBillUrl && existingBillUrl !== uploaded.url) {
        oldBillToRemove = existingBillUrl;
      }
    }

    if (!finalBillUrl) {
      return {
        ok: false,
        error: "Supporting bill / receipt (PDF, JPG, PNG, or WebP) is required.",
      };
    }

    const stableCode =
      existingRows[0].groupCode || `SHC-${existingRows[0].id.slice(-6).toUpperCase()}`;
    const existingResubmittedFrom = existingRows[0].resubmittedFromCode ?? null;
    const existingIds = existingRows.map((r) => r.id);

    await prisma.$transaction(async (tx) => {
      const deleted = await tx.sharedCost.deleteMany({
        where: {
          id: { in: existingIds },
          status: "PENDING",
          createdById: me.id,
        },
      });
      if (deleted.count !== existingIds.length) {
        throw new ActionError("This shared cost was already reviewed or changed.");
      }

      const newIds: string[] = [];
      if (split.mode === "project") {
        for (const p of split.projectAllocations) {
          const row = await tx.sharedCost.create({
            data: {
              projectId: p.projectId,
              createdById: me.id,
              groupCode: stableCode,
              title,
              category,
              allocationMethod: methodDb,
              description: notes || null,
              amount: p.amount,
              costDate,
              billUrl: finalBillUrl,
              resubmittedFromCode: existingResubmittedFrom,
              status: "PENDING",
            },
            select: { id: true },
          });
          newIds.push(row.id);
        }
      } else {
        const row = await tx.sharedCost.create({
          data: {
            projectId: split.projectId,
            createdById: me.id,
            groupCode: stableCode,
            title,
            category,
            allocationMethod: methodDb,
            description: notes || null,
            amount,
            costDate,
            billUrl: finalBillUrl,
            resubmittedFromCode: existingResubmittedFrom,
            status: "PENDING",
            allocations: {
              create: split.allocations.map((a) => ({
                activityId: a.activityId,
                amount: a.amount,
              })),
            },
          },
          select: { id: true },
        });
        newIds.push(row.id);
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "UPDATE_SHARED_COST",
          module: "EXPENSE",
          recordId: newIds[0],
          details: JSON.stringify({
            groupCode: stableCode,
            amount,
            title,
            category,
            method: methodDb,
            split,
          }),
        },
      });
    });

    if (oldBillToRemove) {
      const stillReferenced = await prisma.sharedCost.count({
        where: { billUrl: oldBillToRemove },
      });
      if (stillReferenced === 0) {
        await removeStorageByUrls([oldBillToRemove]);
      }
    }

    revalidateFinanceFlowPaths();
    revalidatePath("/finance/shared-costs");
    return { ok: true, data: { id: stableCode, code: stableCode } };
  } catch (e) {
    if (uploadedUrl) {
      await removeStorageByUrls([uploadedUrl]);
    }
    console.error("updateFinanceSharedCost", e);
    return { ok: false, error: errMsg(e) };
  }
}
