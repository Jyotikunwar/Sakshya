"use server";

// Project Manager: Documents Hub (backend).
// Field evidence comes from the Evidence table (staff uploads under Activities).
// Other documents come from ProjectDocument (files the PM or team added to a project).
// A PM can confirm or reject field evidence. Confirmed evidence becomes visible to donors.

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import type { Prisma } from "@/app/generated/prisma/client";
import type { DocType, UnifiedDocument } from "@/lib/unified-evidence";

/* ------------------------------------------------------------------ */
/* Types (shared with page.tsx)                                        */
/* ------------------------------------------------------------------ */

export type DocumentSource = "evidence" | "project-document";

export type ManagerDocument = UnifiedDocument & { source: DocumentSource };

export type ManagerDocumentsData = {
  documents: ManagerDocument[];
  projects: string[];
  activitiesByProject: Record<string, string[]>;
  staff: string[];
};

export type DocumentsResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type ManagerUser = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  organizationId: string | null;
};

const MAX_REASON = 1000;

function scopeOf(user: ManagerUser): Prisma.ProjectWhereInput {
  return user.role === "SUPER_ADMIN"
    ? {}
    : { organizationId: user.organizationId ?? "__none__" };
}

function evidenceScope(user: ManagerUser): Prisma.EvidenceWhereInput {
  const project = scopeOf(user);
  return {
    OR: [
      { activity: { project } },
      { target: { project } },
      { activityUpdate: { activity: { project } } },
      { targetUpdate: { target: { project } } },
    ],
  };
}

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });

function fileNameFromUrl(url: string): string {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    const last = parts.pop() ?? "file";
    return decodeURIComponent(last).replace(/^[0-9a-f-]{36}-/, "");
  } catch {
    const parts = url.split("?")[0].split("/").filter(Boolean);
    return parts.pop() ?? "file";
  }
}

function fileTypeFromUrl(url: string, evidenceType?: string): DocType {
  if (evidenceType === "RECEIPT") return "Voucher / Bill";
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "PDF Document";
  if (["jpg", "jpeg", "png", "webp", "gif", "heic"].includes(ext)) return "Photo";
  if (["xls", "xlsx", "csv"].includes(ext)) return "Spreadsheet";
  return "PDF Document";
}

function evidenceStatus(status: string): "Confirmed" | "Pending Review" | "Rejected" {
  if (status === "VERIFIED") return "Confirmed";
  if (status === "REJECTED") return "Rejected";
  return "Pending Review";
}

function projectDocumentCategory(type: string): ManagerDocument["category"] {
  switch (type) {
    case "REGISTRATION":
      return "Grant & Legal Agreements";
    case "TAX":
    case "FINANCIAL_DOCUMENT":
    case "AUDIT_REPORT":
      return "Financial & Invoices";
    default:
      return "Technical & Engineering Plans";
  }
}

async function requireManager(): Promise<
  { ok: true; user: ManagerUser } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user || !user.isActive) {
    return { ok: false, error: "You must be signed in." };
  }
  if (user.role !== "PROJECT_MANAGER" && user.role !== "SUPER_ADMIN") {
    return { ok: false, error: "Only a Project Manager can manage documents." };
  }
  if (user.role !== "SUPER_ADMIN" && !user.organizationId) {
    return { ok: false, error: "Your account is not linked to an organization." };
  }
  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getManagerDocuments(): Promise<DocumentsResult<ManagerDocumentsData>> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;
    const projectScope = scopeOf(me);

    const [evidenceRows, projectDocRows, projectRows, staffRows] = await Promise.all([
      prisma.evidence.findMany({
        where: evidenceScope(me),
        orderBy: { createdAt: "desc" },
        include: {
          activity: {
            select: {
              code: true,
              title: true,
              project: { select: { name: true } },
            },
          },
          target: {
            select: { title: true, project: { select: { name: true } } },
          },
          targetUpdate: {
            select: {
              target: { select: { project: { select: { name: true } } } },
            },
          },
          activityUpdate: {
            select: {
              activity: {
                select: {
                  code: true,
                  title: true,
                  project: { select: { name: true } },
                },
              },
            },
          },
          uploadedBy: { select: { name: true, email: true } },
          verifiedBy: { select: { name: true, email: true } },
        },
      }),
      prisma.projectDocument.findMany({
        where: { project: projectScope },
        orderBy: { createdAt: "desc" },
        include: {
          project: { select: { name: true } },
          uploadedBy: { select: { name: true, email: true } },
        },
      }),
      prisma.project.findMany({
        where: projectScope,
        orderBy: { name: "asc" },
        select: {
          name: true,
          activities: {
            orderBy: { code: "asc" },
            select: { code: true, title: true },
          },
        },
      }),
      prisma.user.findMany({
        where: {
          role: "STAFF",
          isActive: true,
          ...(me.role === "SUPER_ADMIN"
            ? {}
            : { organizationId: me.organizationId ?? "__none__" }),
        },
        orderBy: { name: "asc" },
        select: { name: true, email: true },
      }),
    ]);

    const evidenceDocs: ManagerDocument[] = evidenceRows.map((e) => {
      const activity = e.activity ?? e.activityUpdate?.activity ?? null;
      const projectName =
        activity?.project.name ??
        e.target?.project.name ??
        e.targetUpdate?.target.project.name ??
        "Unassigned project";
      const uploader = e.uploadedBy.name ?? e.uploadedBy.email;

      return {
        id: e.id,
        source: "evidence",
        title: e.title,
        fileName: fileNameFromUrl(e.fileUrl),
        fileType: fileTypeFromUrl(e.fileUrl, e.type),
        category: "Field Verification & Evidence",
        url: e.fileUrl,
        projectName,
        activityCode: activity?.code,
        activityTitle: activity?.title,
        uploadedBy: uploader,
        uploadedDate: fmtDate(e.createdAt),
        status: evidenceStatus(e.status),
        rejectionReason: e.status === "REJECTED" ? e.reviewNote ?? undefined : undefined,
        description: e.description ?? e.title,
        autoSyncedFromActivity: Boolean(activity),
        confirmedAt: e.verifiedAt ? fmtDate(e.verifiedAt) : undefined,
      };
    });

    const projectDocs: ManagerDocument[] = projectDocRows.map((d) => ({
      id: d.id,
      source: "project-document",
      title: d.name,
      fileName: fileNameFromUrl(d.fileUrl),
      fileType: fileTypeFromUrl(d.fileUrl),
      category: projectDocumentCategory(d.type),
      url: d.fileUrl,
      projectName: d.project.name,
      uploadedBy: d.uploadedBy.name ?? d.uploadedBy.email,
      uploadedDate: fmtDate(d.createdAt),
      // A project document is added by the team, so it is already published.
      status: "Confirmed",
      description: d.description ?? d.name,
      confirmedAt: fmtDate(d.createdAt),
    }));

    const documents = [...evidenceDocs, ...projectDocs];

    const activitiesByProject: Record<string, string[]> = {};
    for (const p of projectRows) {
      activitiesByProject[p.name] = p.activities.map(
        (a) => `${a.code}: ${a.title}`
      );
    }

    const staffNames = new Set<string>();
    for (const s of staffRows) staffNames.add(s.name ?? s.email);
    for (const d of documents) staffNames.add(d.uploadedBy);

    return {
      ok: true,
      data: {
        documents,
        projects: projectRows.map((p) => p.name),
        activitiesByProject,
        staff: Array.from(staffNames).sort((a, b) => a.localeCompare(b)),
      },
    };
  } catch (e) {
    console.error("getManagerDocuments", e);
    return { ok: false, error: "Could not load documents. Please try again." };
  }
}

/* ------------------------------------------------------------------ */
/* Confirm / reject a piece of field evidence                          */
/* ------------------------------------------------------------------ */

async function reviewEvidence(
  documentId: string,
  next: "VERIFIED" | "REJECTED",
  reason: string | null
): Promise<DocumentsResult> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;

    if (!documentId) return { ok: false, error: "Document not found." };

    const changed = await prisma.$transaction(async (tx) => {
      const evidence = await tx.evidence.findFirst({
        where: { id: documentId, ...evidenceScope(me) },
        select: {
          id: true,
          title: true,
          status: true,
          uploadedById: true,
          activity: { select: { code: true, title: true } },
          activityUpdate: {
            select: { activity: { select: { code: true, title: true } } },
          },
        },
      });

      if (!evidence) throw new Error("NOT_FOUND");
      if (evidence.status !== "PENDING") throw new Error("ALREADY_REVIEWED");

      const updated = await tx.evidence.updateMany({
        where: { id: evidence.id, status: "PENDING" },
        data: {
          status: next,
          verifiedById: me.id,
          verifiedAt: new Date(),
          reviewNote: next === "REJECTED" ? reason : null,
        },
      });
      if (updated.count !== 1) throw new Error("ALREADY_REVIEWED");

      const activity = evidence.activity ?? evidence.activityUpdate?.activity ?? null;
      const where = activity ? ` (${activity.code})` : "";

      await tx.notification.create({
        data: {
          userId: evidence.uploadedById,
          type: "ACTIVITY",
          title:
            next === "VERIFIED"
              ? "Evidence confirmed by Project Manager"
              : "Evidence sent back for correction",
          message:
            next === "VERIFIED"
              ? `"${evidence.title}"${where} was confirmed and is now visible to donors.`
              : `"${evidence.title}"${where} was rejected: ${reason}`,
          link: "/staff/documents",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: next === "VERIFIED" ? "DOCUMENT_CONFIRMED" : "DOCUMENT_REJECTED",
          module: "DOCUMENT",
          recordId: evidence.id,
          details: JSON.stringify({
            title: evidence.title,
            activityCode: activity?.code ?? null,
            reason,
          }),
        },
      });

      return { title: evidence.title };
    });

    revalidatePath("/manager/documents");
    revalidatePath("/manager/activities");
    revalidatePath("/staff/documents");
    revalidatePath("/donor/projects");
    revalidatePath("/donor/results");

    void changed;
    return { ok: true, data: null };
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") {
      return { ok: false, error: "Document not found." };
    }
    if (e instanceof Error && e.message === "ALREADY_REVIEWED") {
      return {
        ok: false,
        error: "This document was already reviewed. The page has been refreshed.",
      };
    }
    console.error("reviewEvidence", e);
    return { ok: false, error: "Could not save the review. Please try again." };
  }
}

export async function confirmDocument(documentId: string): Promise<DocumentsResult> {
  return reviewEvidence(documentId, "VERIFIED", null);
}

export async function rejectDocument(
  documentId: string,
  reason: string
): Promise<DocumentsResult> {
  const cleaned = typeof reason === "string" ? reason.trim() : "";
  if (!cleaned) {
    return {
      ok: false,
      error: "A reason is required so the field staff can fix the evidence.",
    };
  }
  if (cleaned.length > MAX_REASON) {
    return { ok: false, error: `The reason must be ${MAX_REASON} characters or less.` };
  }
  return reviewEvidence(documentId, "REJECTED", cleaned);
}
