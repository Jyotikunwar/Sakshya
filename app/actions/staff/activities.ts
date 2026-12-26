"use server";

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser as getAuthUser } from "@/lib/auth";
import { revalidateTargetFlowPaths } from "@/lib/revalidation";
import {
  computeTargetMetrics,
  type TargetDynamicStatus,
} from "@/lib/target-metrics";
import { nepalDateKey } from "@/lib/metrics";
import {
  EVIDENCE_BUCKET,
  ensurePrivateEvidenceBucket,
  evidenceFileNameFromUrl,
  extractEvidenceStoragePath,
  makeStoredEvidenceUri,
  signEvidenceUrlMap,
} from "@/lib/storage-evidence";

/* ------------------------------------------------------------------ */
/* Types (page.tsx imports these with `import type`)                   */
/* ------------------------------------------------------------------ */

export type StaffTaskStatus =
  | "In Progress"
  | "Pending Review"
  | "Needs Correction"
  | "Completed";

export type StaffEvidenceType =
  | "Photo"
  | "Attendance Sheet"
  | "PDF Document"
  | "Voucher / Bill"
  | "Spreadsheet";

export type StaffEvidence = {
  id: string;
  title: string;
  fileName: string;
  fileType: StaffEvidenceType;
  url: string;
  caption: string;
  uploadedAt: string;
  location?: string;
  status: "Pending Review" | "Confirmed" | "Rejected";
  rejectionReason?: string;
  isMine: boolean;
  canModify: boolean;
  activityUpdateId?: string | null;
  targetUpdateId?: string | null;
};

export type StaffWorkUpdate = {
  id: string;
  date: string;
  submissionDate: string;
  note: string;
  submittedBy: string;
  resultIncrement?: number;
  status: "Pending Review" | "Confirmed" | "Needs Correction";
  reviewNote?: string;
};

export type StaffHistoryItem = {
  id: string;
  date: string;
  title: string;
  description: string;
};

export type PmNote = { text: string; date?: string; isCorrection: boolean };

export type StaffTargetOption = {
  id: string;
  code: string;
  title: string;
  targetValue: number;
  currentActual: number;
  pendingActual: number;
  submittedTotal: number;
  remaining: number;
  unit: string;
};

export type StaffActivity = {
  id: string;
  code: string;
  title: string;
  projectName: string;
  projectManager: string;
  location: string;
  dueDate: string;
  startDateIso: string | null;
  endDateIso: string | null;
  maxSubmissionDateIso: string;
  hasTarget: boolean;
  targetId: string | null;
  targetIndicator: string;
  targetValue: number;
  currentActual: number; // verified results only
  pendingActual: number; // pending review results
  submittedTotal: number; // verified + pending results submitted
  rejectedActual: number; // rejected submissions total
  remaining: number;
  unit: string;
  availableTargets: StaffTargetOption[];
  status: StaffTaskStatus;
  description: string;
  correctionNote?: string;
  pmNote: PmNote;
  workUpdates: StaffWorkUpdate[];
  evidenceFiles: StaffEvidence[];
  history: StaffHistoryItem[];
};

export type StaffTargetUpdateItem = {
  id: string;
  actualValue: number;
  description: string;
  submissionDate: string;
  submittedAt: string;
  submittedBy: string;
  status: "Pending Review" | "Verified" | "Rejected";
  reviewNote?: string;
  evidenceCount: number;
};

export type StaffTargetItem = {
  id: string;
  code: string;
  title: string;
  description: string;
  projectId: string;
  projectName: string;
  activityId: string | null;
  activityLabel: string | null;
  level: "Output" | "Outcome";
  targetValue: number;
  currentActual: number;
  pendingActual: number;
  submittedTotal: number;
  rejectedActual: number;
  remaining: number;
  achievementPct: number;
  unit: string;
  deadline: string;
  status: TargetDynamicStatus;
  updates: StaffTargetUpdateItem[];
  evidenceFiles: StaffEvidence[];
};

export type StaffActivitiesData = {
  currentUser: { id: string; name: string };
  activities: StaffActivity[];
  targets: StaffTargetItem[];
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers (private to server module)                                  */
/* ------------------------------------------------------------------ */

const PAGE_PATH = "/staff/activities";
const BUCKET = EVIDENCE_BUCKET;
const MAX_FILES = 8;
const MAX_BYTES = 10 * 1024 * 1024;

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    "xlsx",
};

const CATEGORIES: StaffEvidenceType[] = [
  "Photo",
  "Attendance Sheet",
  "PDF Document",
  "Voucher / Bill",
  "Spreadsheet",
];

const TO_DB: Record<
  StaffEvidenceType,
  "PHOTO" | "DOCUMENT" | "RECEIPT" | "OTHER"
> = {
  Photo: "PHOTO",
  "Attendance Sheet": "DOCUMENT",
  "PDF Document": "DOCUMENT",
  "Voucher / Bill": "RECEIPT",
  Spreadsheet: "OTHER",
};

const FROM_DB: Record<string, StaffEvidenceType> = {
  PHOTO: "Photo",
  VIDEO: "Photo",
  DOCUMENT: "PDF Document",
  RECEIPT: "Voucher / Bill",
  OTHER: "Spreadsheet",
};

class ActionError extends Error {}

const errMsg = (e: unknown) =>
  e instanceof ActionError
    ? e.message
    : "Something went wrong. Please try again.";

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });

const fmtDateTime = (d: Date) =>
  d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kathmandu",
  });

async function requireStaffUser() {
  const user = await getAuthUser();
  if (!user || !user.isActive || user.role !== "STAFF") return null;
  if (!user.organizationId) return { noOrg: true as const };
  return { user: { ...user, organizationId: user.organizationId } };
}

function parseDetails(details: string | null): {
  title?: string;
  description?: string;
} {
  if (!details) return {};
  try {
    return JSON.parse(details);
  } catch {
    return { description: details };
  }
}

function parseSubmissionDate(raw: string): Date | null {
  const trimmed = raw.trim();
  const todayKey = nepalDateKey(new Date());
  if (!trimmed) {
    return new Date(`${todayKey}T00:00:00.000Z`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  if (trimmed > todayKey) return null;
  return parsed;
}

function dbDateKey(d: Date | null | undefined): string | null {
  if (!d) return null;
  return d.toISOString().slice(0, 10);
}

function checkDateWithinWindow(params: {
  updateDate: Date;
  startDate?: Date | null;
  endDate?: Date | null;
}): string | null {
  const updateKey = dbDateKey(params.updateDate);
  if (!updateKey) return "Enter a valid submission date.";
  const startKey = dbDateKey(params.startDate);
  const endKey = dbDateKey(params.endDate);
  if (startKey && updateKey < startKey) {
    return `Submission date cannot be before the activity start date (${startKey}).`;
  }
  if (endKey && updateKey > endKey) {
    return `Submission date cannot be after the activity end date (${endKey}).`;
  }
  return null;
}

type ParsedDemographics = {
  participants: number;
  maleCount: number;
  femaleCount: number;
  otherGenderCount: number;
  childrenCount: number;
  youthCount: number;
  adultCount: number;
};

function parseNonNegInt(raw: FormDataEntryValue | null, label: string): number {
  const str = String(raw ?? "").trim();
  if (!str) return 0;
  const num = Number(str);
  if (!Number.isInteger(num) || num < 0 || num > 1_000_000_000) {
    throw new ActionError(`${label} must be a whole number (0 or greater).`);
  }
  return num;
}

function parseDemographics(formData: FormData): ParsedDemographics {
  const participants = parseNonNegInt(
    formData.get("participants"),
    "Total beneficiaries"
  );
  const maleCount = parseNonNegInt(formData.get("maleCount"), "Male count");
  const femaleCount = parseNonNegInt(
    formData.get("femaleCount"),
    "Female count"
  );
  const otherGenderCount = parseNonNegInt(
    formData.get("otherGenderCount"),
    "Other gender count"
  );
  const childrenCount = parseNonNegInt(
    formData.get("childrenCount"),
    "Children count"
  );
  const youthCount = parseNonNegInt(formData.get("youthCount"), "Youth count");
  const adultCount = parseNonNegInt(formData.get("adultCount"), "Adult count");

  const genderTotal = maleCount + femaleCount + otherGenderCount;
  if (genderTotal !== participants) {
    throw new ActionError(
      `Gender counts (Male ${maleCount} + Female ${femaleCount} + Other ${otherGenderCount} = ${genderTotal}) must equal Total beneficiaries (${participants}).`
    );
  }

  const ageTotal = childrenCount + youthCount + adultCount;
  if (ageTotal !== participants) {
    throw new ActionError(
      `Age counts (Children ${childrenCount} + Youth ${youthCount} + Adult ${adultCount} = ${ageTotal}) must equal Total beneficiaries (${participants}).`
    );
  }

  return {
    participants,
    maleCount,
    femaleCount,
    otherGenderCount,
    childrenCount,
    youthCount,
    adultCount,
  };
}

function hasValidImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mime === "image/gif") {
    return (
      buf[0] === 0x47 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x38
    );
  }
  if (mime === "image/webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return mime.startsWith("image/");
}

type StorageClient =
  | Awaited<ReturnType<typeof createClient>>
  | NonNullable<ReturnType<typeof createAdminClient>>;

async function getStorageClient(): Promise<{
  client: StorageClient;
  admin: ReturnType<typeof createAdminClient>;
}> {
  const admin = createAdminClient();
  if (admin) return { client: admin, admin };
  const client = await createClient();
  return { client, admin: null };
}

function storagePathFromUrl(url: string): string | null {
  return extractEvidenceStoragePath(url);
}

async function removeStoragePaths(urls: string[]) {
  const paths = urls
    .map(storagePathFromUrl)
    .filter((p): p is string => Boolean(p));
  if (paths.length === 0) return;
  try {
    const { client } = await getStorageClient();
    await client.storage.from(BUCKET).remove(paths);
  } catch (e) {
    console.error("removeStoragePaths", e);
  }
}

type UploadedEvidenceRow = {
  title: string;
  caption: string;
  location: string | null;
  type: "PHOTO" | "DOCUMENT" | "RECEIPT" | "OTHER";
  fileUrl: string;
  containsFaces: boolean;
  faceConsentGranted: boolean;
};

async function uploadEvidenceFiles(params: {
  storage: StorageClient;
  adminClient?: ReturnType<typeof createAdminClient>;
  folder: string;
  files: File[];
  metaRaw: string;
  fallbackCaption: string;
}): Promise<{ rows: UploadedEvidenceRow[]; paths: string[] }> {
  let meta: {
    title?: string;
    category?: string;
    caption?: string;
    location?: string;
    containsFaces?: boolean;
    faceConsentGranted?: boolean;
  }[] = [];
  try {
    meta = JSON.parse(params.metaRaw || "[]");
  } catch {
    throw new ActionError(
      "The file details could not be read. Please try again."
    );
  }

  const rows: UploadedEvidenceRow[] = [];
  const paths: string[] = [];
  let bucketEnsured = false;

  await ensurePrivateEvidenceBucket(params.adminClient);

  for (const [i, f] of params.files.entries()) {
    const m = meta[i] ?? {};
    const category = (
      CATEGORIES.includes(m.category as StaffEvidenceType)
        ? m.category
        : f.type.startsWith("image/")
        ? "Photo"
        : "PDF Document"
    ) as StaffEvidenceType;
    if (category === "Photo" && !f.type.startsWith("image/")) {
      throw new ActionError(`${f.name}: a Field Photo must be an image file.`);
    }
    const cleanedLocation = (m.location ?? "").trim();
    if (category === "Photo" && !cleanedLocation) {
      throw new ActionError(
        `${f.name}: Location is required for field photos.`
      );
    }
    const containsFaces = category === "Photo" && Boolean(m.containsFaces);
    const faceConsentGranted = containsFaces ? Boolean(m.faceConsentGranted) : false;
    if (containsFaces && !faceConsentGranted) {
      throw new ActionError(
        `${f.name}: Informed consent confirmation is required for photos showing a person's face.`
      );
    }
    const safeName = f.name.replace(/[^\w.\- ]/g, "_").slice(0, 80);
    const path = `${params.folder}/${randomUUID()}-${safeName}`;
    const body = Buffer.from(await f.arrayBuffer());
    if (f.type.startsWith("image/") && !hasValidImageMagicBytes(body, f.type)) {
      throw new ActionError(`${f.name}: file contents do not match a valid image.`);
    }

    let { error } = await params.storage.storage
      .from(BUCKET)
      .upload(path, body, { contentType: f.type });

    if (
      error &&
      !bucketEnsured &&
      params.adminClient &&
      /bucket|not found/i.test(error.message ?? "")
    ) {
      bucketEnsured = true;
      await params.adminClient.storage
        .createBucket(BUCKET, { public: false })
        .catch(() => null);
      const retry = await params.storage.storage
        .from(BUCKET)
        .upload(path, body, { contentType: f.type });
      error = retry.error;
    }

    if (error) {
      if (paths.length > 0) {
        await params.storage.storage.from(BUCKET).remove(paths);
      }
      console.error("Supabase storage upload failed:", error);
      throw new ActionError(
        `${f.name} could not be uploaded (${error.message || "storage error"}).`
      );
    }
    paths.push(path);

    rows.push({
      title: (m.title ?? "").trim() || safeName.replace(/\.[^.]+$/, ""),
      caption:
        (m.caption ?? "").trim() || params.fallbackCaption.slice(0, 140),
      location: cleanedLocation || null,
      type: TO_DB[category],
      fileUrl: makeStoredEvidenceUri(path),
      containsFaces,
      faceConsentGranted,
    });
  }

  return { rows, paths };
}

function validateUploadFiles(files: File[]): string | null {
  if (files.length === 0) {
    return "Select at least one supporting document or photo.";
  }
  if (files.length > MAX_FILES) {
    return `You can add up to ${MAX_FILES} files at once.`;
  }
  for (const f of files) {
    if (!ALLOWED_MIME[f.type]) {
      return `${f.name}: this file type is not allowed.`;
    }
    if (f.size > MAX_BYTES) {
      return `${f.name} is larger than 10 MB.`;
    }
  }
  return null;
}

type EvidenceRowWithUpdates = {
  id: string;
  title: string;
  fileUrl: string;
  type: "PHOTO" | "VIDEO" | "DOCUMENT" | "RECEIPT" | "OTHER";
  description: string | null;
  createdAt: Date;
  location: string | null;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  reviewNote: string | null;
  uploadedById: string;
  activityId: string | null;
  targetId: string | null;
  activityUpdateId: string | null;
  targetUpdateId: string | null;
  activityUpdate?: { status: "PENDING" | "VERIFIED" | "REJECTED" } | null;
  targetUpdate?: { status: "PENDING" | "VERIFIED" | "REJECTED" } | null;
};

function toStaffEvidence(
  e: EvidenceRowWithUpdates,
  myUserId: string,
  signedMap: Map<string, string>
): StaffEvidence {
  const isMine = e.uploadedById === myUserId;
  const activityPending = !e.activityUpdate || e.activityUpdate.status === "PENDING";
  const targetPending = !e.targetUpdate || e.targetUpdate.status === "PENDING";
  const canModify =
    isMine && e.status === "PENDING" && activityPending && targetPending;

  return {
    id: e.id,
    title: e.title,
    fileName: evidenceFileNameFromUrl(e.fileUrl),
    fileType: FROM_DB[e.type] ?? "PDF Document",
    url: signedMap.get(e.fileUrl) ?? e.fileUrl,
    caption: e.description ?? "",
    uploadedAt: fmtDateTime(e.createdAt),
    location: e.location ?? undefined,
    status:
      e.status === "VERIFIED"
        ? "Confirmed"
        : e.status === "REJECTED"
        ? "Rejected"
        : "Pending Review",
    rejectionReason:
      e.status === "REJECTED" ? e.reviewNote ?? undefined : undefined,
    isMine,
    canModify,
    activityUpdateId: e.activityUpdateId,
    targetUpdateId: e.targetUpdateId,
  };
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getStaffActivities(): Promise<
  ActionResult<StaffActivitiesData>
> {
  try {
    const auth = await requireStaffUser();
    if (!auth) {
      return { ok: false, error: "You must be signed in as field staff." };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;
    const myName = me.name ?? me.email;

    const activityWhere = {
      project: { organizationId: me.organizationId, status: { not: "CANCELLED" as const } },
      OR: [
        { assignedToId: me.id },
        { assignments: { some: { userId: me.id } } },
      ],
    };

    const targetWhere = {
      status: { not: "CANCELLED" as const },
      project: { organizationId: me.organizationId, status: { not: "CANCELLED" as const } },
      OR: [
        { assignedToId: me.id },
        { activity: activityWhere },
        { activities: { some: activityWhere } },
      ],
    };

    const [rows, assignedTargetRows] = await Promise.all([
      prisma.activity.findMany({
        where: activityWhere,
        include: {
          project: {
            select: {
              name: true,
              location: true,
              startDate: true,
              endDate: true,
              createdBy: { select: { name: true, email: true } },
              members: {
                where: { user: { role: "PROJECT_MANAGER" } },
                select: { user: { select: { name: true, email: true } } },
                take: 1,
              },
            },
          },
          linkedTarget: {
            select: { id: true, code: true, title: true, targetValue: true, unit: true },
          },
          primaryTargets: {
            where: { status: { not: "CANCELLED" } },
            select: { id: true, code: true, title: true, targetValue: true, unit: true },
            orderBy: { createdAt: "asc" },
          },
          updates: {
            orderBy: { createdAt: "desc" },
            include: {
              updatedBy: { select: { id: true, name: true, email: true } },
            },
          },
          evidence: {
            orderBy: { createdAt: "desc" },
            include: {
              activityUpdate: { select: { status: true } },
              targetUpdate: { select: { status: true } },
            },
          },
        },
      }),
      prisma.target.findMany({
        where: targetWhere,
        orderBy: { createdAt: "asc" },
        include: {
          project: { select: { id: true, name: true } },
          activity: { select: { id: true, code: true, title: true } },
          activities: {
            select: { id: true, code: true, title: true },
            take: 1,
          },
          updates: {
            orderBy: { createdAt: "desc" },
            include: {
              updatedBy: { select: { id: true, name: true, email: true } },
              evidence: true,
              evidenceFiles: true,
            },
          },
          evidence: {
            orderBy: { createdAt: "desc" },
            include: {
              activityUpdate: { select: { status: true } },
              targetUpdate: { select: { status: true } },
            },
          },
        },
      }),
    ]);

    const allTargetIds = [
      ...new Set([
        ...rows.flatMap((a) => [
          ...(a.linkedTarget ? [a.linkedTarget.id] : []),
          ...a.primaryTargets.map((t) => t.id),
        ]),
        ...assignedTargetRows.map((t) => t.id),
      ]),
    ];

    const [verifiedRows, pendingRows, rejectedRows] =
      allTargetIds.length > 0
        ? await Promise.all([
            prisma.targetUpdate.groupBy({
              by: ["targetId"],
              where: { targetId: { in: allTargetIds }, status: "VERIFIED" },
              _sum: { actualValue: true },
            }),
            prisma.targetUpdate.groupBy({
              by: ["targetId"],
              where: { targetId: { in: allTargetIds }, status: "PENDING" },
              _sum: { actualValue: true },
            }),
            prisma.targetUpdate.groupBy({
              by: ["targetId"],
              where: { targetId: { in: allTargetIds }, status: "REJECTED" },
              _sum: { actualValue: true },
            }),
          ])
        : [[], [], []];

    const actualByTarget = new Map(
      verifiedRows.map((r) => [r.targetId, Number(r._sum.actualValue ?? 0)])
    );
    const pendingByTarget = new Map(
      pendingRows.map((r) => [r.targetId, Number(r._sum.actualValue ?? 0)])
    );
    const rejectedByTarget = new Map(
      rejectedRows.map((r) => [r.targetId, Number(r._sum.actualValue ?? 0)])
    );

    const logs =
      rows.length > 0
        ? await prisma.auditLog.findMany({
            where: {
              module: "ACTIVITY",
              recordId: { in: rows.map((a) => a.id) },
            },
            orderBy: { createdAt: "desc" },
          })
        : [];
    const signedMap = await signEvidenceUrlMap([
      ...rows.flatMap((a) => a.evidence.map((e) => e.fileUrl)),
      ...assignedTargetRows.flatMap((t) => t.evidence.map((e) => e.fileUrl)),
    ]);
    const todayNepalIso = nepalDateKey(new Date());
    const logsByActivity = new Map<string, typeof logs>();
    for (const l of logs) {
      if (!l.recordId) continue;
      logsByActivity.set(l.recordId, [
        ...(logsByActivity.get(l.recordId) ?? []),
        l,
      ]);
    }

    const activities: StaffActivity[] = rows.map((a) => {
      const pmUser = a.project.members[0]?.user ?? a.project.createdBy;
      const projectManager = pmUser.name ?? pmUser.email;

      const mine = a.updates.filter((u) => u.updatedById === me.id);
      const pending = mine.find((u) => u.status === "PENDING");
      const latest = mine[0];
      const needsCorrection = !pending && latest?.status === "REJECTED";

      const status: StaffTaskStatus =
        a.status === "COMPLETED" || a.status === "VERIFIED"
          ? "Completed"
          : pending
          ? "Pending Review"
          : needsCorrection
          ? "Needs Correction"
          : "In Progress";

      const correctionNote = needsCorrection
        ? latest.reviewNote ?? undefined
        : undefined;

      const history: StaffHistoryItem[] = (logsByActivity.get(a.id) ?? []).map(
        (l) => {
          const d = parseDetails(l.details);
          return {
            id: l.id,
            date: fmtDateTime(l.createdAt),
            title: d.title ?? l.action,
            description: d.description ?? "",
          };
        }
      );
      history.push({
        id: `created-${a.id}`,
        date: fmtDate(a.createdAt),
        title: "Activity Assigned",
        description: `Assigned to you by ${projectManager}.`,
      });

      let pmNote: PmNote;
      if (correctionNote) {
        pmNote = {
          text: correctionNote,
          date: latest.verifiedAt ? fmtDateTime(latest.verifiedAt) : undefined,
          isCorrection: true,
        };
      } else if (status === "Pending Review" && pending) {
        pmNote = {
          text: `Submitted update is awaiting review by ${projectManager}.`,
          date: fmtDateTime(pending.createdAt),
          isCorrection: false,
        };
      } else {
        const lastPm = (logsByActivity.get(a.id) ?? []).find(
          (l) => l.action !== "SUBMIT_ACTIVITY_UPDATE"
        );
        pmNote = lastPm
          ? {
              text:
                parseDetails(lastPm.details).description ||
                `Assigned by ${projectManager}.`,
              date: fmtDateTime(lastPm.createdAt),
              isCorrection: false,
            }
          : { text: `Assigned by ${projectManager}.`, isCorrection: false };
      }

      const targetMap = new Map<string, StaffTargetOption>();
      const pushTarget = (t: {
        id: string;
        code: string;
        title: string;
        targetValue: unknown;
        unit: string;
      }) => {
        if (targetMap.has(t.id)) return;
        const targetGoal = Number(t.targetValue);
        const verifiedVal = actualByTarget.get(t.id) ?? 0;
        const pendingVal = pendingByTarget.get(t.id) ?? 0;
        targetMap.set(t.id, {
          id: t.id,
          code: t.code,
          title: t.title,
          targetValue: targetGoal,
          currentActual: verifiedVal,
          pendingActual: pendingVal,
          submittedTotal: verifiedVal + pendingVal,
          remaining: Math.max(targetGoal - verifiedVal, 0),
          unit: t.unit,
        });
      };
      if (a.linkedTarget) pushTarget(a.linkedTarget);
      for (const pt of a.primaryTargets) pushTarget(pt);
      const availableTargets = [...targetMap.values()];
      const primaryTarget = availableTargets[0] ?? null;
      const targetVal = primaryTarget?.targetValue ?? 0;
      const actualVal = primaryTarget?.currentActual ?? 0;
      const pendingVal = primaryTarget?.pendingActual ?? 0;
      const rejectedVal = primaryTarget
        ? rejectedByTarget.get(primaryTarget.id) ?? 0
        : 0;

      const startIso = dbDateKey(a.startDate ?? a.project.startDate);
      const endIso = dbDateKey(a.endDate ?? a.project.endDate);
      const maxSubmissionDateIso =
        endIso && endIso < todayNepalIso ? endIso : todayNepalIso;

      return {
        id: a.id,
        code: a.code,
        title: a.title,
        projectName: a.project.name,
        projectManager,
        location: a.location ?? a.project.location ?? "Location not set",
        dueDate: a.endDate ? fmtDate(a.endDate) : "No due date",
        startDateIso: startIso,
        endDateIso: endIso,
        maxSubmissionDateIso,
        hasTarget: !!primaryTarget,
        targetId: primaryTarget?.id ?? null,
        targetIndicator: primaryTarget?.title ?? "No linked target",
        targetValue: targetVal,
        currentActual: actualVal,
        pendingActual: pendingVal,
        submittedTotal: actualVal + pendingVal,
        rejectedActual: rejectedVal,
        remaining: Math.max(targetVal - actualVal, 0),
        unit: primaryTarget?.unit ?? "",
        availableTargets,
        status,
        description: a.description ?? "",
        correctionNote,
        pmNote,
        workUpdates: a.updates.map((u) => ({
          id: u.id,
          date: fmtDateTime(u.createdAt),
          submissionDate: fmtDate(u.updateDate),
          note: u.description ?? "",
          submittedBy: u.updatedBy.name ?? u.updatedBy.email,
          resultIncrement: u.targetIncrement
            ? Number(u.targetIncrement)
            : undefined,
          status:
            u.status === "PENDING"
              ? ("Pending Review" as const)
              : u.status === "REJECTED"
              ? ("Needs Correction" as const)
              : ("Confirmed" as const),
          reviewNote: u.reviewNote ?? undefined,
        })),
        evidenceFiles: a.evidence.map((e) => toStaffEvidence(e, me.id, signedMap)),
        history,
      };
    });

    const rank: Record<StaffTaskStatus, number> = {
      "Needs Correction": 0,
      "In Progress": 1,
      "Pending Review": 2,
      Completed: 3,
    };
    activities.sort((x, y) => rank[x.status] - rank[y.status]);

    const now = new Date();
    const targets: StaffTargetItem[] = assignedTargetRows.map((t) => {
      const verified = actualByTarget.get(t.id) ?? 0;
      const pending = pendingByTarget.get(t.id) ?? 0;
      const rejected = rejectedByTarget.get(t.id) ?? 0;
      const metrics = computeTargetMetrics({
        targetValue: Number(t.targetValue),
        verifiedActual: verified,
        pendingActual: pending,
        deadline: t.deadline,
        dbStatus: t.status,
        now,
      });
      const linkedAct = t.activity ?? t.activities[0] ?? null;

      return {
        id: t.id,
        code: t.code,
        title: t.title,
        description: t.description ?? "",
        projectId: t.project.id,
        projectName: t.project.name,
        activityId: linkedAct?.id ?? null,
        activityLabel: linkedAct
          ? `${linkedAct.code} · ${linkedAct.title}`
          : null,
        level: t.level === "OUTCOME" ? "Outcome" : "Output",
        targetValue: metrics.target,
        currentActual: metrics.actual,
        pendingActual: metrics.pendingValue,
        submittedTotal: metrics.actual + metrics.pendingValue,
        rejectedActual: rejected,
        remaining: metrics.remaining,
        achievementPct: metrics.achievementPct,
        unit: t.unit,
        deadline: t.deadline ? fmtDate(t.deadline) : "No deadline",
        status: metrics.status,
        updates: t.updates.map((u) => ({
          id: u.id,
          actualValue: Number(u.actualValue),
          description: u.description ?? "",
          submissionDate: fmtDate(u.updateDate),
          submittedAt: fmtDateTime(u.createdAt),
          submittedBy: u.updatedBy.name ?? u.updatedBy.email,
          status:
            u.status === "VERIFIED"
              ? ("Verified" as const)
              : u.status === "REJECTED"
              ? ("Rejected" as const)
              : ("Pending Review" as const),
          reviewNote: u.reviewNote ?? undefined,
          evidenceCount:
            u.evidence.length > 0 ? u.evidence.length : u.evidenceFiles.length,
        })),
        evidenceFiles: t.evidence.map((e) => toStaffEvidence(e, me.id, signedMap)),
      };
    });

    return {
      ok: true,
      data: { currentUser: { id: me.id, name: myName }, activities, targets },
    };
  } catch (e) {
    console.error("getStaffActivities", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Submit a work update (activity + linked target)                     */
/* ------------------------------------------------------------------ */

export async function submitWorkUpdate(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const uploadedPaths: string[] = [];
  const { client: storage, admin: adminClient } = await getStorageClient();

  try {
    const auth = await requireStaffUser();
    if (!auth) {
      return { ok: false, error: "You must be signed in as field staff." };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;
    const myName = me.name ?? me.email;

    const activityId = String(formData.get("activityId") ?? "").trim();
    const targetIdParam = String(formData.get("targetId") ?? "").trim();
    const note = String(formData.get("note") ?? "").trim();
    const submissionDateRaw = String(formData.get("submissionDate") ?? "");
    const incrementRaw = String(formData.get("targetIncrement") ?? "").trim();
    const files = formData
      .getAll("files")
      .filter((f): f is File => f instanceof File && f.size > 0);

    if (!activityId) return { ok: false, error: "Choose an activity." };
    if (!note) {
      return { ok: false, error: "Write a short note about the work done." };
    }

    const updateDate = parseSubmissionDate(submissionDateRaw);
    if (!updateDate) {
      return { ok: false, error: "Enter a valid submission date (not in the future)." };
    }

    const demographics = parseDemographics(formData);

    let increment: number | null = null;
    if (incrementRaw) {
      increment = Number(incrementRaw);
      if (!Number.isFinite(increment) || increment <= 0 || increment > 1_000_000_000) {
        return {
          ok: false,
          error: "The actual value must be greater than 0 and within allowed limits.",
        };
      }
    }

    const fileError = validateUploadFiles(files);
    if (fileError) return { ok: false, error: fileError };

    const activity = await prisma.activity.findFirst({
      where: {
        id: activityId,
        project: { organizationId: me.organizationId },
        OR: [
          { assignedToId: me.id },
          { assignments: { some: { userId: me.id } } },
        ],
      },
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        startDate: true,
        endDate: true,
        projectId: true,
        linkedTargetId: true,
        primaryTargets: {
          where: { status: { not: "CANCELLED" } },
          select: { id: true, title: true },
        },
        project: {
          select: {
            organizationId: true,
            startDate: true,
            endDate: true,
          },
        },
      },
    });
    if (!activity) {
      return { ok: false, error: "This activity is not assigned to you." };
    }
    if (activity.status === "COMPLETED" || activity.status === "VERIFIED") {
      return { ok: false, error: "This activity is already completed." };
    }

    const windowErr = checkDateWithinWindow({
      updateDate,
      startDate: activity.startDate ?? activity.project.startDate,
      endDate: activity.endDate ?? activity.project.endDate,
    });
    if (windowErr) {
      return { ok: false, error: windowErr };
    }

    const allowedTargetIds = new Set(
      [
        ...(activity.linkedTargetId ? [activity.linkedTargetId] : []),
        ...activity.primaryTargets.map((t) => t.id),
      ].filter(Boolean)
    );

    let resolvedTargetId: string | null = null;
    if (targetIdParam) {
      if (!allowedTargetIds.has(targetIdParam)) {
        return {
          ok: false,
          error: "The selected target is not linked to this activity.",
        };
      }
      resolvedTargetId = targetIdParam;
    } else {
      resolvedTargetId =
        activity.linkedTargetId ?? activity.primaryTargets[0]?.id ?? null;
    }

    if (resolvedTargetId && increment === null) {
      return {
        ok: false,
        error: "Enter the actual value achieved for this target.",
      };
    }

    if (increment !== null && !resolvedTargetId) {
      return {
        ok: false,
        error: "This activity has no linked target, so leave the number empty.",
      };
    }

    if (resolvedTargetId && increment !== null) {
      const [targetRow, usedRows, duplicate] = await Promise.all([
        prisma.target.findUnique({
          where: { id: resolvedTargetId },
          select: { targetValue: true, unit: true },
        }),
        prisma.targetUpdate.aggregate({
          where: {
            targetId: resolvedTargetId,
            status: { in: ["VERIFIED", "PENDING"] },
          },
          _sum: { actualValue: true },
        }),
        prisma.targetUpdate.findFirst({
          where: {
            targetId: resolvedTargetId,
            updatedById: me.id,
            status: "PENDING",
            actualValue: increment,
            updateDate,
          },
          select: { id: true },
        }),
      ]);

      if (duplicate) {
        return {
          ok: false,
          error:
            "You already submitted the same number for this date and it is waiting for review.",
        };
      }

      if (targetRow) {
        const targetGoal = Number(targetRow.targetValue);
        const usedTotal = Number(usedRows._sum.actualValue ?? 0);
        if (targetGoal > 0 && usedTotal + increment > targetGoal + 1e-6) {
          const capacityLeft = Math.max(0, targetGoal - usedTotal);
          return {
            ok: false,
            error: `Cannot submit ${increment} ${targetRow.unit}. Only ${capacityLeft} ${targetRow.unit} remaining after verified and pending submissions.`,
          };
        }
      }
    }

    const { rows: evidenceRows, paths } = await uploadEvidenceFiles({
      storage,
      adminClient,
      folder: activity.id,
      files,
      metaRaw: String(formData.get("meta") ?? "[]"),
      fallbackCaption: note,
    });
    uploadedPaths.push(...paths);

    const created = await prisma.$transaction(async (tx) => {
      if (resolvedTargetId && increment !== null && increment > 0) {
        const [txTarget, txUsed] = await Promise.all([
          tx.target.findUnique({
            where: { id: resolvedTargetId },
            select: { targetValue: true, unit: true },
          }),
          tx.targetUpdate.aggregate({
            where: {
              targetId: resolvedTargetId,
              status: { in: ["VERIFIED", "PENDING"] },
            },
            _sum: { actualValue: true },
          }),
        ]);
        if (txTarget) {
          const txGoal = Number(txTarget.targetValue);
          const txUsedTotal = Number(txUsed._sum.actualValue ?? 0);
          if (txGoal > 0 && txUsedTotal + increment > txGoal + 1e-6) {
            const left = Math.max(0, txGoal - txUsedTotal);
            throw new ActionError(
              `Cannot submit ${increment} ${txTarget.unit}. Only ${left} ${txTarget.unit} remaining after verified and pending submissions.`
            );
          }
        }
      }

      const update = await tx.activityUpdate.create({
        data: {
          activityId: activity.id,
          updatedById: me.id,
          description: note,
          targetIncrement: increment,
          participants: demographics.participants,
          maleCount: demographics.maleCount,
          femaleCount: demographics.femaleCount,
          otherGenderCount: demographics.otherGenderCount,
          childrenCount: demographics.childrenCount,
          youthCount: demographics.youthCount,
          adultCount: demographics.adultCount,
          updateDate,
          status: "PENDING",
        },
      });

      let targetUpdateId: string | null = null;
      if (resolvedTargetId && increment !== null && increment > 0) {
        const targetUpdate = await tx.targetUpdate.create({
          data: {
            targetId: resolvedTargetId,
            activityId: activity.id,
            activityUpdateId: update.id,
            updatedById: me.id,
            actualValue: increment,
            description: note,
            updateDate,
            status: "PENDING",
            evidenceName:
              evidenceRows.length > 0
                ? evidenceRows.map((e) => e.title).join(", ").slice(0, 120)
                : null,
            ...(evidenceRows.length > 0
              ? {
                  evidence: {
                    create: evidenceRows.map((e) => ({
                      title: e.title,
                      caption: e.caption,
                      fileUrl: e.fileUrl,
                      fileType: e.type,
                      location: e.location,
                      takenAt: updateDate,
                      containsFaces: e.containsFaces,
                      faceConsentGranted: e.faceConsentGranted,
                    })),
                  },
                }
              : {}),
          },
        });
        targetUpdateId = targetUpdate.id;
      }

      if (evidenceRows.length > 0) {
        await tx.evidence.createMany({
          data: evidenceRows.map((e) => ({
            activityId: activity.id,
            activityUpdateId: update.id,
            targetId: resolvedTargetId,
            targetUpdateId,
            uploadedById: me.id,
            title: e.title,
            description: e.caption,
            fileUrl: e.fileUrl,
            location: e.location,
            type: e.type,
            containsFaces: e.containsFaces,
            faceConsentGranted: e.faceConsentGranted,
            status: "PENDING",
          })),
        });
      }

      await tx.activity.update({
        where: { id: activity.id },
        data: { status: "PENDING_REVIEW" },
      });

      const managers = await tx.user.findMany({
        where: {
          role: "PROJECT_MANAGER",
          isActive: true,
          organizationId: activity.project.organizationId,
        },
        select: { id: true },
      });
      if (managers.length > 0) {
        await tx.notification.createMany({
          data: managers.map((m) => ({
            userId: m.id,
            title: "Staff update waiting for review",
            message: `${myName} sent a work update for ${activity.code}${
              increment !== null ? ` (+${increment})` : ""
            }.`,
            type: "ACTIVITY" as const,
            link: "/manager/target",
          })),
        });
      }

      await tx.notification.create({
        data: {
          userId: me.id,
          title: "Update submitted for review",
          message: `${activity.code} (${activity.title})${
            increment !== null ? `, +${increment}` : ""
          }${
            evidenceRows.length > 0
              ? `, ${evidenceRows.length} file(s)`
              : ""
          } was sent to your Project Manager.`,
          type: "ACTIVITY",
          link: `${PAGE_PATH}?code=${activity.code}`,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "SUBMIT_ACTIVITY_UPDATE",
          module: "ACTIVITY",
          recordId: activity.id,
          details: JSON.stringify({
            title: "Submitted for PM Review",
            description: `${myName} submitted ${
              increment !== null ? `+${increment} ` : ""
            }with ${evidenceRows.length} evidence file(s).`,
          }),
        },
      });

      return update;
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: { id: created.id } };
  } catch (e) {
    if (uploadedPaths.length > 0) {
      await storage.storage.from(BUCKET).remove(uploadedPaths);
    }
    console.error("submitWorkUpdate", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Submit progress directly against an assigned Target                 */
/* ------------------------------------------------------------------ */

export async function submitTargetProgress(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const uploadedPaths: string[] = [];
  const { client: storage, admin: adminClient } = await getStorageClient();

  try {
    const auth = await requireStaffUser();
    if (!auth) {
      return { ok: false, error: "You must be signed in as field staff." };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;
    const myName = me.name ?? me.email;

    const targetId = String(formData.get("targetId") ?? "").trim();
    const note = String(formData.get("description") ?? "").trim();
    const submissionDateRaw = String(formData.get("submissionDate") ?? "");
    const actualRaw = String(formData.get("actualValue") ?? "").trim();
    const files = formData
      .getAll("files")
      .filter((f): f is File => f instanceof File && f.size > 0);

    if (!targetId) return { ok: false, error: "Choose a target." };
    const actualValue = Number(actualRaw);
    if (!Number.isFinite(actualValue) || actualValue <= 0 || actualValue > 1_000_000_000) {
      return {
        ok: false,
        error: "Actual achievement value must be greater than 0 and within allowed limits.",
      };
    }
    if (!note) {
      return { ok: false, error: "Write a short progress description." };
    }

    const updateDate = parseSubmissionDate(submissionDateRaw);
    if (!updateDate) {
      return { ok: false, error: "Enter a valid submission date (not in the future)." };
    }

    const demographics = parseDemographics(formData);

    const fileError = validateUploadFiles(files);
    if (fileError) return { ok: false, error: fileError };

    const activityAssignmentCheck = {
      OR: [
        { assignedToId: me.id },
        { assignments: { some: { userId: me.id } } },
      ],
    };

    const target = await prisma.target.findFirst({
      where: {
        id: targetId,
        status: { not: "CANCELLED" },
        project: { organizationId: me.organizationId },
        OR: [
          { assignedToId: me.id },
          { activity: activityAssignmentCheck },
          { activities: { some: activityAssignmentCheck } },
        ],
      },
      select: {
        id: true,
        code: true,
        title: true,
        targetValue: true,
        unit: true,
        deadline: true,
        activityId: true,
        project: {
          select: {
            organizationId: true,
            startDate: true,
            endDate: true,
          },
        },
        activities: {
          where: activityAssignmentCheck,
          select: { id: true, startDate: true, endDate: true },
          take: 1,
        },
      },
    });
    if (!target) {
      return { ok: false, error: "This target is not assigned to you." };
    }

    const linkedActivityId =
      target.activityId ?? target.activities[0]?.id ?? null;

    let actDates: { startDate: Date | null; endDate: Date | null } | null = null;
    if (linkedActivityId) {
      const act = await prisma.activity.findUnique({
        where: { id: linkedActivityId },
        select: { status: true, startDate: true, endDate: true },
      });
      if (act && (act.status === "COMPLETED" || act.status === "VERIFIED")) {
        return { ok: false, error: "This activity is already completed." };
      }
      actDates = act;
    }

    const targetWindowErr = checkDateWithinWindow({
      updateDate,
      startDate: actDates?.startDate ?? target.project.startDate,
      endDate: actDates?.endDate ?? target.deadline ?? target.project.endDate,
    });
    if (targetWindowErr) {
      return { ok: false, error: targetWindowErr };
    }

    const [usedRows, duplicate] = await Promise.all([
      prisma.targetUpdate.aggregate({
        where: {
          targetId: target.id,
          status: { in: ["VERIFIED", "PENDING"] },
        },
        _sum: { actualValue: true },
      }),
      prisma.targetUpdate.findFirst({
        where: {
          targetId: target.id,
          updatedById: me.id,
          status: "PENDING",
          actualValue,
          updateDate,
        },
        select: { id: true },
      }),
    ]);
    if (duplicate) {
      return {
        ok: false,
        error:
          "You already submitted the same number for this date and it is waiting for review.",
      };
    }

    const targetGoal = Number(target.targetValue);
    const usedTotal = Number(usedRows._sum.actualValue ?? 0);
    if (targetGoal > 0 && usedTotal + actualValue > targetGoal + 1e-6) {
      const capacityLeft = Math.max(0, targetGoal - usedTotal);
      return {
        ok: false,
        error: `Cannot submit ${actualValue} ${target.unit}. Only ${capacityLeft} ${target.unit} remaining after verified and pending submissions.`,
      };
    }

    const { rows: evidenceRows, paths } = await uploadEvidenceFiles({
      storage,
      adminClient,
      folder: linkedActivityId ?? `target-${target.id}`,
      files,
      metaRaw: String(formData.get("meta") ?? "[]"),
      fallbackCaption: note,
    });
    uploadedPaths.push(...paths);

    const created = await prisma.$transaction(async (tx) => {
      const txUsed = await tx.targetUpdate.aggregate({
        where: {
          targetId: target.id,
          status: { in: ["VERIFIED", "PENDING"] },
        },
        _sum: { actualValue: true },
      });
      const txUsedTotal = Number(txUsed._sum.actualValue ?? 0);
      if (targetGoal > 0 && txUsedTotal + actualValue > targetGoal + 1e-6) {
        const left = Math.max(0, targetGoal - txUsedTotal);
        throw new ActionError(
          `Cannot submit ${actualValue} ${target.unit}. Only ${left} ${target.unit} remaining after verified and pending submissions.`
        );
      }

      let activityUpdateId: string | null = null;
      if (linkedActivityId) {
        const actUpd = await tx.activityUpdate.create({
          data: {
            activityId: linkedActivityId,
            updatedById: me.id,
            description: note,
            targetIncrement: actualValue,
            participants: demographics.participants,
            maleCount: demographics.maleCount,
            femaleCount: demographics.femaleCount,
            otherGenderCount: demographics.otherGenderCount,
            childrenCount: demographics.childrenCount,
            youthCount: demographics.youthCount,
            adultCount: demographics.adultCount,
            updateDate,
            status: "PENDING",
          },
        });
        activityUpdateId = actUpd.id;

        await tx.activity.updateMany({
          where: {
            id: linkedActivityId,
            status: { notIn: ["COMPLETED", "VERIFIED"] },
          },
          data: { status: "PENDING_REVIEW" },
        });
      }

      const targetUpdate = await tx.targetUpdate.create({
        data: {
          targetId: target.id,
          activityId: linkedActivityId,
          activityUpdateId,
          updatedById: me.id,
          actualValue,
          description: note,
          updateDate,
          status: "PENDING",
          evidenceName: evidenceRows
            .map((e) => e.title)
            .join(", ")
            .slice(0, 120),
          evidence: {
            create: evidenceRows.map((e) => ({
              title: e.title,
              caption: e.caption,
              fileUrl: e.fileUrl,
              fileType: e.type,
              location: e.location,
              takenAt: updateDate,
              containsFaces: e.containsFaces,
              faceConsentGranted: e.faceConsentGranted,
            })),
          },
        },
      });

      await tx.evidence.createMany({
        data: evidenceRows.map((e) => ({
          activityId: linkedActivityId,
          activityUpdateId,
          targetId: target.id,
          targetUpdateId: targetUpdate.id,
          uploadedById: me.id,
          title: e.title,
          description: e.caption,
          fileUrl: e.fileUrl,
          location: e.location,
          type: e.type,
          containsFaces: e.containsFaces,
          faceConsentGranted: e.faceConsentGranted,
          status: "PENDING",
        })),
      });

      const managers = await tx.user.findMany({
        where: {
          role: "PROJECT_MANAGER",
          isActive: true,
          organizationId: target.project.organizationId,
        },
        select: { id: true },
      });
      if (managers.length > 0) {
        await tx.notification.createMany({
          data: managers.map((m) => ({
            userId: m.id,
            title: "Target progress waiting for review",
            message: `${myName} submitted +${actualValue} ${target.unit} for ${target.code} (${target.title}).`,
            type: "TARGET" as const,
            link: "/manager/target",
          })),
        });
      }

      await tx.notification.create({
        data: {
          userId: me.id,
          title: "Target progress submitted",
          message: `Your submission (+${actualValue} ${target.unit}) for ${target.code} is awaiting Project Manager review.`,
          type: "TARGET",
          link: PAGE_PATH,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "SUBMIT_TARGET_UPDATE",
          module: "TARGET",
          recordId: target.id,
          details: JSON.stringify({
            targetUpdateId: targetUpdate.id,
            actualValue,
            evidenceCount: evidenceRows.length,
          }),
        },
      });

      return targetUpdate;
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: { id: created.id } };
  } catch (e) {
    if (uploadedPaths.length > 0) {
      await storage.storage.from(BUCKET).remove(uploadedPaths);
    }
    console.error("submitTargetProgress", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Upload activity evidence (standalone or attached to pending update) */
/* ------------------------------------------------------------------ */

export async function uploadActivityEvidence(
  formData: FormData
): Promise<ActionResult<{ count: number }>> {
  const uploadedPaths: string[] = [];
  const { client: storage, admin: adminClient } = await getStorageClient();

  try {
    const auth = await requireStaffUser();
    if (!auth) {
      return { ok: false, error: "You must be signed in as field staff." };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;
    const myName = me.name ?? me.email;

    const activityId = String(formData.get("activityId") ?? "").trim();
    const targetIdParam = String(formData.get("targetId") ?? "").trim();
    const activityUpdateIdParam = String(
      formData.get("activityUpdateId") ?? ""
    ).trim();
    const noteRaw = String(formData.get("note") ?? "").trim();
    const files = formData
      .getAll("files")
      .filter((f): f is File => f instanceof File && f.size > 0);

    if (!activityId) return { ok: false, error: "Choose an activity." };
    const fileError = validateUploadFiles(files);
    if (fileError) return { ok: false, error: fileError };

    const activity = await prisma.activity.findFirst({
      where: {
        id: activityId,
        project: { organizationId: me.organizationId },
        OR: [
          { assignedToId: me.id },
          { assignments: { some: { userId: me.id } } },
        ],
      },
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        linkedTargetId: true,
        primaryTargets: {
          where: { status: { not: "CANCELLED" } },
          select: { id: true },
        },
        project: { select: { organizationId: true } },
      },
    });
    if (!activity) {
      return { ok: false, error: "This activity is not assigned to you." };
    }

    const allowedTargetIds = new Set(
      [
        ...(activity.linkedTargetId ? [activity.linkedTargetId] : []),
        ...activity.primaryTargets.map((t) => t.id),
      ].filter(Boolean)
    );

    let resolvedTargetId: string | null = null;
    if (targetIdParam) {
      if (!allowedTargetIds.has(targetIdParam)) {
        return {
          ok: false,
          error: "The selected target is not linked to this activity.",
        };
      }
      resolvedTargetId = targetIdParam;
    } else {
      resolvedTargetId =
        activity.linkedTargetId ?? activity.primaryTargets[0]?.id ?? null;
    }

    let existingPendingUpdate: {
      id: string;
      updateDate: Date;
      targetUpdate: {
        id: string;
        targetId: string;
        status: string;
        evidenceName: string | null;
      } | null;
    } | null = null;

    if (activityUpdateIdParam) {
      existingPendingUpdate = await prisma.activityUpdate.findFirst({
        where: {
          id: activityUpdateIdParam,
          activityId: activity.id,
          updatedById: me.id,
          status: "PENDING",
        },
        select: {
          id: true,
          updateDate: true,
          targetUpdate: {
            select: {
              id: true,
              targetId: true,
              status: true,
              evidenceName: true,
            },
          },
        },
      });
      if (!existingPendingUpdate) {
        return {
          ok: false,
          error:
            "You can only attach new files to your own pending submissions.",
        };
      }
      if (existingPendingUpdate.targetUpdate) {
        resolvedTargetId = existingPendingUpdate.targetUpdate.targetId;
      }
    }

    const note =
      noteRaw || `Supporting evidence uploaded for ${activity.code}`;

    const { rows: evidenceRows, paths } = await uploadEvidenceFiles({
      storage,
      adminClient,
      folder: activity.id,
      files,
      metaRaw: String(formData.get("meta") ?? "[]"),
      fallbackCaption: note,
    });
    uploadedPaths.push(...paths);

    await prisma.$transaction(async (tx) => {
      let targetUpdateId: string | null = null;
      let activityUpdateId: string;

      if (existingPendingUpdate) {
        const stillPending = await tx.activityUpdate.count({
          where: { id: existingPendingUpdate.id, status: "PENDING" },
        });
        if (stillPending !== 1) {
          throw new ActionError(
            "This submission was just reviewed. Upload the files as a new submission."
          );
        }
        activityUpdateId = existingPendingUpdate.id;
        if (
          existingPendingUpdate.targetUpdate &&
          existingPendingUpdate.targetUpdate.status === "PENDING"
        ) {
          targetUpdateId = existingPendingUpdate.targetUpdate.id;
          await tx.targetEvidence.createMany({
            data: evidenceRows.map((e) => ({
              targetUpdateId: existingPendingUpdate!.targetUpdate!.id,
              title: e.title,
              caption: e.caption,
              fileUrl: e.fileUrl,
              fileType: e.type,
              location: e.location,
              takenAt: existingPendingUpdate!.updateDate,
            })),
          });
          const allTargetEv = await tx.targetEvidence.findMany({
            where: { targetUpdateId },
            select: { title: true },
          });
          await tx.targetUpdate.update({
            where: { id: targetUpdateId },
            data: {
              evidenceName: allTargetEv
                .map((item) => item.title)
                .join(", ")
                .slice(0, 120),
            },
          });
        }
      } else {
        const update = await tx.activityUpdate.create({
          data: {
            activityId: activity.id,
            updatedById: me.id,
            description: note,
            targetIncrement: null,
            updateDate: new Date(),
            status: "PENDING",
          },
        });
        activityUpdateId = update.id;

        if (
          activity.status !== "COMPLETED" &&
          activity.status !== "VERIFIED"
        ) {
          await tx.activity.update({
            where: { id: activity.id },
            data: { status: "PENDING_REVIEW" },
          });
        }
      }

      await tx.evidence.createMany({
        data: evidenceRows.map((e) => ({
          activityId: activity.id,
          activityUpdateId,
          targetId: resolvedTargetId,
          targetUpdateId,
          uploadedById: me.id,
          title: e.title,
          description: e.caption,
          fileUrl: e.fileUrl,
          location: e.location,
          type: e.type,
          containsFaces: e.containsFaces,
          faceConsentGranted: e.faceConsentGranted,
          status: "PENDING",
        })),
      });

      const managers = await tx.user.findMany({
        where: {
          role: "PROJECT_MANAGER",
          isActive: true,
          organizationId: activity.project.organizationId,
        },
        select: { id: true },
      });
      if (managers.length > 0) {
        await tx.notification.createMany({
          data: managers.map((m) => ({
            userId: m.id,
            title: "Activity evidence uploaded",
            message: `${myName} uploaded ${evidenceRows.length} evidence file(s) for ${activity.code}.`,
            type: "ACTIVITY" as const,
            link: "/manager/activities",
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "UPLOAD_ACTIVITY_EVIDENCE",
          module: "ACTIVITY",
          recordId: activity.id,
          details: JSON.stringify({
            title: "Evidence Uploaded",
            description: `${myName} uploaded ${evidenceRows.length} supporting file(s) for review.`,
          }),
        },
      });
    });

    revalidateTargetFlowPaths();
    return { ok: true, data: { count: evidenceRows.length } };
  } catch (e) {
    if (uploadedPaths.length > 0) {
      await storage.storage.from(BUCKET).remove(uploadedPaths);
    }
    console.error("uploadActivityEvidence", e);
    return { ok: false, error: errMsg(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Delete or replace staff-owned PENDING evidence                      */
/* ------------------------------------------------------------------ */

export async function deleteStaffEvidence(
  evidenceId: string
): Promise<ActionResult> {
  try {
    const auth = await requireStaffUser();
    if (!auth) {
      return { ok: false, error: "You must be signed in as field staff." };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;

    const deletedUrl = await prisma.$transaction(async (tx) => {
      const ev = await tx.evidence.findFirst({
        where: {
          id: evidenceId,
          OR: [
            { activity: { project: { organizationId: me.organizationId } } },
            { target: { project: { organizationId: me.organizationId } } },
          ],
        },
        include: {
          activityUpdate: { select: { id: true, status: true } },
          targetUpdate: { select: { id: true, status: true } },
        },
      });
      if (!ev) throw new ActionError("Evidence file not found.");
      if (ev.uploadedById !== me.id) {
        throw new ActionError("You can only delete evidence that you uploaded.");
      }
      if (
        ev.status !== "PENDING" ||
        (ev.activityUpdate && ev.activityUpdate.status !== "PENDING") ||
        (ev.targetUpdate && ev.targetUpdate.status !== "PENDING")
      ) {
        throw new ActionError(
          "Verified or already-reviewed evidence cannot be deleted."
        );
      }

      const links = [
        ...(ev.targetUpdateId ? [{ targetUpdateId: ev.targetUpdateId }] : []),
        ...(ev.activityUpdateId
          ? [{ activityUpdateId: ev.activityUpdateId }]
          : []),
      ];
      if (links.length > 0) {
        const others = await tx.evidence.count({
          where: { id: { not: ev.id }, OR: links },
        });
        if (others === 0) {
          throw new ActionError(
            "This is the only evidence file of a pending submission. Replace it instead of deleting it."
          );
        }
      }

      const deleted = await tx.evidence.deleteMany({
        where: { id: ev.id, status: "PENDING", uploadedById: me.id },
      });
      if (deleted.count !== 1) {
        throw new ActionError(
          "This evidence file was already reviewed or deleted."
        );
      }

      if (ev.targetUpdateId) {
        await tx.targetEvidence.deleteMany({
          where: { targetUpdateId: ev.targetUpdateId, fileUrl: ev.fileUrl },
        });
        const remaining = await tx.targetEvidence.findMany({
          where: { targetUpdateId: ev.targetUpdateId },
          select: { title: true },
        });
        await tx.targetUpdate.update({
          where: { id: ev.targetUpdateId },
          data: {
            evidenceName:
              remaining.length > 0
                ? remaining.map((r) => r.title).join(", ").slice(0, 120)
                : null,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "DELETE_STAFF_EVIDENCE",
          module: ev.activityId ? "ACTIVITY" : "TARGET",
          recordId: ev.activityId ?? ev.targetId,
          details: JSON.stringify({
            title: "Pending Evidence Deleted",
            description: `${me.name ?? me.email} removed pending evidence "${ev.title}".`,
          }),
        },
      });

      return ev.fileUrl;
    });

    await removeStoragePaths([deletedUrl]);
    revalidateTargetFlowPaths();
    return { ok: true, data: null };
  } catch (e) {
    console.error("deleteStaffEvidence", e);
    return { ok: false, error: errMsg(e) };
  }
}

export async function replaceStaffEvidence(
  formData: FormData
): Promise<ActionResult> {
  const uploadedPaths: string[] = [];
  const { client: storage, admin: adminClient } = await getStorageClient();

  try {
    const auth = await requireStaffUser();
    if (!auth) {
      return { ok: false, error: "You must be signed in as field staff." };
    }
    if ("noOrg" in auth) {
      return {
        ok: false,
        error: "Your account is not linked to an organization.",
      };
    }
    const me = auth.user;

    const evidenceId = String(formData.get("evidenceId") ?? "").trim();
    const titleParam = String(formData.get("title") ?? "").trim();
    const categoryParam = String(formData.get("category") ?? "").trim();
    const captionParam = String(formData.get("caption") ?? "").trim();
    const locationParam = String(formData.get("location") ?? "").trim();
    const file = formData.get("file");

    if (!evidenceId) return { ok: false, error: "Missing evidence record." };
    if (!(file instanceof File) || file.size <= 0) {
      return { ok: false, error: "Choose a replacement file." };
    }
    const fileError = validateUploadFiles([file]);
    if (fileError) return { ok: false, error: fileError };

    const existing = await prisma.evidence.findFirst({
      where: {
        id: evidenceId,
        OR: [
          { activity: { project: { organizationId: me.organizationId } } },
          { target: { project: { organizationId: me.organizationId } } },
        ],
      },
      include: {
        activityUpdate: { select: { status: true } },
        targetUpdate: { select: { status: true } },
      },
    });
    if (!existing) {
      return { ok: false, error: "Evidence file not found." };
    }
    if (existing.uploadedById !== me.id) {
      return { ok: false, error: "You can only replace evidence that you uploaded." };
    }
    if (
      existing.status !== "PENDING" ||
      (existing.activityUpdate && existing.activityUpdate.status !== "PENDING") ||
      (existing.targetUpdate && existing.targetUpdate.status !== "PENDING")
    ) {
      return {
        ok: false,
        error: "Verified or already-reviewed evidence cannot be modified.",
      };
    }

    const folder =
      existing.activityId ??
      (existing.targetId ? `target-${existing.targetId}` : "general");

    const { rows, paths } = await uploadEvidenceFiles({
      storage,
      adminClient,
      folder,
      files: [file],
      metaRaw: JSON.stringify([
        {
          title: titleParam || existing.title,
          category: categoryParam || undefined,
          caption: captionParam || existing.description || "",
          location: locationParam || existing.location || "",
        },
      ]),
      fallbackCaption: existing.description || existing.title,
    });
    uploadedPaths.push(...paths);
    const replacement = rows[0];

    await prisma.$transaction(async (tx) => {
      const updated = await tx.evidence.updateMany({
        where: { id: existing.id, status: "PENDING", uploadedById: me.id },
        data: {
          title: replacement.title,
          description: replacement.caption,
          location: replacement.location,
          type: replacement.type,
          fileUrl: replacement.fileUrl,
        },
      });
      if (updated.count !== 1) {
        throw new ActionError("This evidence file was already reviewed.");
      }

      if (existing.targetUpdateId) {
        await tx.targetEvidence.updateMany({
          where: {
            targetUpdateId: existing.targetUpdateId,
            fileUrl: existing.fileUrl,
          },
          data: {
            title: replacement.title,
            caption: replacement.caption,
            location: replacement.location,
            fileType: replacement.type,
            fileUrl: replacement.fileUrl,
          },
        });
        const allTargetEv = await tx.targetEvidence.findMany({
          where: { targetUpdateId: existing.targetUpdateId },
          select: { title: true },
        });
        await tx.targetUpdate.update({
          where: { id: existing.targetUpdateId },
          data: {
            evidenceName:
              allTargetEv.length > 0
                ? allTargetEv.map((r) => r.title).join(", ").slice(0, 120)
                : null,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "REPLACE_STAFF_EVIDENCE",
          module: existing.activityId ? "ACTIVITY" : "TARGET",
          recordId: existing.activityId ?? existing.targetId,
          details: JSON.stringify({
            title: "Pending Evidence Replaced",
            description: `${me.name ?? me.email} replaced pending evidence "${replacement.title}".`,
          }),
        },
      });
    });

    await removeStoragePaths([existing.fileUrl]);
    revalidateTargetFlowPaths();
    return { ok: true, data: null };
  } catch (e) {
    if (uploadedPaths.length > 0) {
      await storage.storage.from(BUCKET).remove(uploadedPaths);
    }
    console.error("replaceStaffEvidence", e);
    return { ok: false, error: errMsg(e) };
  }
}
