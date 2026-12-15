"use server";

// Donor: Activity Reviews (backend).
//
// Shows manager-verified activities from the projects this donor supports, and
// lets the donor save one review per activity (rating 1-5 + comment).
//
// Rules:
// - Only projects with this donor's funding (not withdrawn) are visible.
// - Only verified activities are visible: activity status VERIFIED, or the
//   activity has at least one VERIFIED staff work update.
// - Evidence shows only VERIFIED photos.
// - A review does not change any activity status.
// - One review per donor per activity (upsert on the unique pair).

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentDonor } from "@/lib/donor-auth";
import {
  FundingStatus,
  ProjectStatus,
  VerificationStatus,
} from "@/app/generated/prisma/client";

/* ------------------------------------------------------------------ */
/* Types shared with page.tsx (types are erased, so exporting is fine)  */
/* ------------------------------------------------------------------ */

export type DonorActivity = {
  id: string;
  code: string;
  projectId: string;
  projectName: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  location: string;
  participants: number;
  status: "Verified";
  evidence: string[];
};

export type DonorActivityReview = {
  activityId: string;
  rating: number;
  comment: string;
  date: string; // YYYY-MM-DD
};

export type DonorActivityReviewProject = { id: string; name: string };

export type DonorActivityReviewsData = {
  donor: { name: string; organizationName: string };
  projects: DonorActivityReviewProject[];
  activities: DonorActivity[];
  reviews: DonorActivityReview[];
};

export type SaveDonorActivityReviewInput = {
  activityId: string;
  rating: number;
  comment: string;
};

export type ActionResult =
  | { ok: true; data: DonorActivityReviewsData }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const MAX_COMMENT = 1000;

const SUPPORTED_FUNDING = [
  FundingStatus.WAITING,
  FundingStatus.CONFIRMED,
  FundingStatus.DISPUTED,
];

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

// "en-CA" gives YYYY-MM-DD. Nepal time so a late-night save shows the right day.
const isoDay = (d: Date, timeZone = "Asia/Kathmandu") =>
  d.toLocaleDateString("en-CA", { timeZone });

// An activity counts as verified when the PM verified it, or verified a staff update.
const VERIFIED_ACTIVITY = {
  OR: [
    { status: "VERIFIED" as const },
    { updates: { some: { status: VerificationStatus.VERIFIED } } },
  ],
};

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getDonorActivityReviewsData(): Promise<DonorActivityReviewsData> {
  const donor = await getCurrentDonor();
  if (!donor) throw new Error("Not allowed");

  const donorMeta = {
    name: donor.name,
    organizationName: donor.organizationName,
  };

  if (!donor.donorId) {
    return { donor: donorMeta, projects: [], activities: [], reviews: [] };
  }

  const fundingLinks = await prisma.fundingRecord.findMany({
    where: { donorId: donor.donorId, status: { in: SUPPORTED_FUNDING } },
    select: { projectId: true },
    distinct: ["projectId"],
  });

  const supportedIds = fundingLinks.map((f) => f.projectId);
  if (supportedIds.length === 0) {
    return { donor: donorMeta, projects: [], activities: [], reviews: [] };
  }

  const projectRows = await prisma.project.findMany({
    where: { id: { in: supportedIds }, status: { not: ProjectStatus.CANCELLED } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      location: true,
      municipality: true,
      district: true,
      province: true,
      activities: {
        where: VERIFIED_ACTIVITY,
        orderBy: [{ endDate: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          code: true,
          title: true,
          description: true,
          location: true,
          startDate: true,
          endDate: true,
          createdAt: true,
          evidence: {
            where: { status: VerificationStatus.VERIFIED, type: "PHOTO" },
            orderBy: { createdAt: "asc" },
            select: { fileUrl: true },
          },
          updates: {
            where: { status: VerificationStatus.VERIFIED },
            orderBy: { updateDate: "desc" },
            select: { description: true, participants: true },
          },
        },
      },
    },
  });

  const projects: DonorActivityReviewProject[] = projectRows.map((p) => ({
    id: p.id,
    name: p.name,
  }));

  const activities: DonorActivity[] = [];

  for (const p of projectRows) {
    const locParts = [p.municipality, p.district, p.province].filter(
      (x): x is string => !!x && x.trim() !== ""
    );
    const projectLocation =
      p.location?.trim() ||
      (locParts.length > 0 ? locParts.join(", ") : "Location not set");

    for (const a of p.activities) {
      const seen = new Set<string>();
      const evidence: string[] = [];
      for (const ev of a.evidence) {
        if (seen.has(ev.fileUrl)) continue;
        seen.add(ev.fileUrl);
        evidence.push(ev.fileUrl);
      }

      const participants = a.updates.reduce(
        (sum, u) => sum + (u.participants ?? 0),
        0
      );

      const dateSource = a.endDate ?? a.startDate ?? a.createdAt;

      activities.push({
        id: a.id,
        code: a.code,
        projectId: p.id,
        projectName: p.name,
        title: a.title,
        description:
          a.description?.trim() ||
          a.updates.find((u) => u.description?.trim())?.description?.trim() ||
          "",
        date: isoDate(dateSource),
        location: a.location?.trim() || projectLocation,
        participants,
        status: "Verified",
        evidence,
      });
    }
  }

  activities.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));

  const activityIds = activities.map((a) => a.id);
  const reviewRows =
    activityIds.length > 0
      ? await prisma.donorReview.findMany({
          where: { donorId: donor.donorId, activityId: { in: activityIds } },
          orderBy: { updatedAt: "desc" },
          select: {
            activityId: true,
            rating: true,
            comment: true,
            updatedAt: true,
          },
        })
      : [];

  const reviews: DonorActivityReview[] = reviewRows.map((r) => ({
    activityId: r.activityId,
    rating: r.rating,
    comment: r.comment ?? "",
    date: isoDay(r.updatedAt),
  }));

  return { donor: donorMeta, projects, activities, reviews };
}

/* ------------------------------------------------------------------ */
/* Save review                                                         */
/* ------------------------------------------------------------------ */

export async function saveDonorActivityReview(
  input: SaveDonorActivityReviewInput
): Promise<ActionResult> {
  const donor = await getCurrentDonor();
  if (!donor?.donorId) {
    return { ok: false, error: "You are not allowed to do this." };
  }

  const activityId =
    input && typeof input.activityId === "string" ? input.activityId.trim() : "";
  if (!activityId) return { ok: false, error: "Activity not found." };

  const rating = Number(input?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Choose a rating from 1 to 5." };
  }

  const comment =
    input && typeof input.comment === "string" ? input.comment.trim() : "";
  if (!comment) {
    return { ok: false, error: "Please write your feedback before submitting." };
  }
  if (comment.length > MAX_COMMENT) {
    return {
      ok: false,
      error: `Feedback must be ${MAX_COMMENT} characters or less.`,
    };
  }

  try {
    const donorId = donor.donorId;

    const activity = await prisma.activity.findFirst({
      where: {
        id: activityId,
        ...VERIFIED_ACTIVITY,
        project: {
          status: { not: ProjectStatus.CANCELLED },
          fundingRecords: {
            some: { donorId, status: { in: SUPPORTED_FUNDING } },
          },
        },
      },
      select: { id: true, code: true, title: true, projectId: true },
    });

    if (!activity) {
      return {
        ok: false,
        error: "This activity is not available for your review.",
      };
    }

    await prisma.$transaction(async (tx) => {
      const existing = await tx.donorReview.findUnique({
        where: { donorId_activityId: { donorId, activityId } },
        select: { id: true },
      });

      await tx.donorReview.upsert({
        where: { donorId_activityId: { donorId, activityId } },
        create: {
          donorId,
          projectId: activity.projectId,
          activityId,
          rating,
          comment,
        },
        update: { rating, comment },
      });

      await tx.auditLog.create({
        data: {
          userId: donor.userId,
          action: existing ? "DONOR_REVIEW_UPDATED" : "DONOR_REVIEW_SUBMITTED",
          module: "ACTIVITY",
          recordId: activity.id,
          details: `${donor.name} ${
            existing ? "updated a review" : "reviewed"
          } ${activity.code} (${activity.title}) with rating ${rating}/5.`,
        },
      });
    });

    revalidatePath("/donor/activity");
    return { ok: true, data: await getDonorActivityReviewsData() };
  } catch (err) {
    console.error("saveDonorActivityReview failed", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
