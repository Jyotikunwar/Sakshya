"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  evidenceFileNameFromUrl,
  signEvidenceUrlMap,
} from "@/lib/storage-evidence";
import type { StaffTaskStatus } from "./activities";

/* ------------------------------------------------------------------ */
/* Types (the documents page imports these with `import type`)         */
/* ------------------------------------------------------------------ */

export type StaffDocumentFileType =
  | "Photo"
  | "Attendance Sheet"
  | "PDF Document"
  | "Voucher / Bill"
  | "Spreadsheet";

export type StaffDocumentStatus = "Confirmed" | "Pending Review" | "Rejected";

export type StaffDocumentItem = {
  id: string;
  title: string;
  fileName: string;
  fileType: StaffDocumentFileType;
  url: string;
  caption: string;
  uploadedAt: string;
  location?: string;
  status: StaffDocumentStatus;
  rejectionReason?: string;
  activityCode: string;
  activityTitle: string;
  activityStatus: StaffTaskStatus;
  projectName: string;
  projectManager: string;
};

export type StaffDocumentsCounts = {
  total: number;
  confirmed: number;
  pending: number;
  rejected: number;
};

export type StaffDocumentsData = {
  documents: StaffDocumentItem[];
  counts: StaffDocumentsCounts;
};

export type StaffDocumentsResult =
  | { ok: true; data: StaffDocumentsData }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const TZ = "Asia/Kathmandu";

const fmtDateTime = (d: Date) =>
  d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: TZ,
  });

const FROM_DB: Record<string, StaffDocumentFileType> = {
  PHOTO: "Photo",
  VIDEO: "Photo",
  DOCUMENT: "PDF Document",
  RECEIPT: "Voucher / Bill",
  OTHER: "Spreadsheet",
};

function fileNameFromUrl(url: string): string {
  return evidenceFileNameFromUrl(url);
}

function toStaffTaskStatus(status: string): StaffTaskStatus {
  if (status === "COMPLETED" || status === "VERIFIED") return "Completed";
  if (status === "PENDING_REVIEW") return "Pending Review";
  return "In Progress";
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getStaffDocuments(): Promise<StaffDocumentsResult> {
  try {
    const me = await getCurrentUser();
    if (!me || !me.isActive || me.role !== "STAFF") {
      return { ok: false, error: "You must be signed in as field staff." };
    }
    if (!me.organizationId) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const organizationId = me.organizationId;

    const rows = await prisma.evidence.findMany({
      where: {
        uploadedById: me.id,
        OR: [
          { activity: { project: { organizationId } } },
          { target: { project: { organizationId } } },
        ],
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        fileUrl: true,
        type: true,
        description: true,
        location: true,
        status: true,
        reviewNote: true,
        createdAt: true,
        activityId: true,
        targetId: true,
        activity: {
          select: {
            code: true,
            title: true,
            status: true,
            project: {
              select: {
                name: true,
                createdBy: { select: { name: true, email: true } },
                members: {
                  where: { user: { role: "PROJECT_MANAGER" } },
                  take: 1,
                  select: { user: { select: { name: true, email: true } } },
                },
              },
            },
          },
        },
        target: {
          select: {
            code: true,
            title: true,
            project: {
              select: {
                name: true,
                createdBy: { select: { name: true, email: true } },
                members: {
                  where: { user: { role: "PROJECT_MANAGER" } },
                  take: 1,
                  select: { user: { select: { name: true, email: true } } },
                },
              },
            },
          },
        },
      },
    });

    // Target-only evidence has no activity, so it points at the target row.
    const targetCodes = [
      ...new Set(
        rows
          .filter((r) => !r.activity && r.targetId)
          .map((r) => r.targetId as string)
      ),
    ];
    const targetActivities =
      targetCodes.length > 0
        ? await prisma.activity.findMany({
            where: { primaryTargets: { some: { id: { in: targetCodes } } } },
            select: { code: true, title: true, status: true, primaryTargets: { select: { id: true } } },
          })
        : [];
    const activityByTarget = new Map<string, (typeof targetActivities)[number]>();
    for (const act of targetActivities) {
      for (const t of act.primaryTargets) {
        if (!activityByTarget.has(t.id)) activityByTarget.set(t.id, act);
      }
    }

    const signedMap = await signEvidenceUrlMap(rows.map((r) => r.fileUrl));

    const documents: StaffDocumentItem[] = rows.map((r) => {
      const project = r.activity?.project ?? r.target?.project;
      const pmUser = project?.members[0]?.user ?? project?.createdBy;
      const linkedActivity = r.activity ?? activityByTarget.get(r.targetId ?? "");
      const signedUrl = signedMap.get(r.fileUrl) ?? r.fileUrl;

      const rejectionReason =
        r.status === "REJECTED" ? r.reviewNote ?? undefined : undefined;

      return {
        id: r.id,
        title: r.title,
        fileName: fileNameFromUrl(r.fileUrl),
        fileType: FROM_DB[r.type] ?? "PDF Document",
        url: signedUrl,
        caption: r.description ?? "",
        uploadedAt: fmtDateTime(r.createdAt),
        location: r.location ?? undefined,
        status:
          r.status === "VERIFIED"
            ? "Confirmed"
            : r.status === "REJECTED"
            ? "Rejected"
            : "Pending Review",
        rejectionReason,
        activityCode: linkedActivity?.code ?? r.target?.code ?? "No activity",
        activityTitle: linkedActivity?.title ?? r.target?.title ?? "No activity",
        activityStatus: toStaffTaskStatus(linkedActivity?.status ?? "PLANNED"),
        projectName: project?.name ?? "No project",
        projectManager: pmUser
          ? pmUser.name?.trim() || pmUser.email
          : "Project Manager",
      };
    });

    const counts: StaffDocumentsCounts = {
      total: documents.length,
      confirmed: documents.filter((d) => d.status === "Confirmed").length,
      pending: documents.filter((d) => d.status === "Pending Review").length,
      rejected: documents.filter((d) => d.status === "Rejected").length,
    };

    return { ok: true, data: { documents, counts } };
  } catch (e) {
    console.error("getStaffDocuments", e);
    return {
      ok: false,
      error: "Your documents could not be loaded. Please refresh the page.",
    };
  }
}
