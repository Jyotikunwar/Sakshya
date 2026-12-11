"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma"; // your PrismaClient singleton
import { createClient } from "@/lib/supabase/server"; // your Supabase server client

// Staff side: a field staff member sends a work update with photos for an
// activity assigned to them. It lands as PENDING and the Project Manager sees
// it on the Activities page, where it can be confirmed, edited or sent back.

const BUCKET = "activity-evidence"; // create this bucket in Supabase Storage
const MAX_FILES = 6;
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB per photo
const ALLOWED: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

class ActionError extends Error {}

// Expected form fields: activityId, note, targetIncrement (optional),
// location (optional) and one or more files under the name "photos".
export async function submitWorkUpdate(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const uploadedPaths: string[] = [];
  const supabase = await createClient();

  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    if (!authUser) return { ok: false, error: "You must be signed in." };

    const me = await prisma.user.findUnique({
      where: { supabaseId: authUser.id },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    if (!me || !me.isActive || me.role !== "STAFF") {
      return { ok: false, error: "Only field staff can submit work updates." };
    }

    const activityId = String(formData.get("activityId") ?? "");
    const note = String(formData.get("note") ?? "").trim();
    const location = String(formData.get("location") ?? "").trim() || null;
    const incrementRaw = String(formData.get("targetIncrement") ?? "").trim();
    const files = formData
      .getAll("photos")
      .filter((f): f is File => f instanceof File && f.size > 0);

    if (!activityId) return { ok: false, error: "Choose an activity." };
    if (!note) return { ok: false, error: "Write a short note about the work done." };

    let increment: number | null = null;
    if (incrementRaw) {
      increment = Number(incrementRaw);
      if (!Number.isFinite(increment) || increment <= 0) {
        return { ok: false, error: "The number must be greater than 0." };
      }
    }

    if (files.length === 0) return { ok: false, error: "Add at least one photo as evidence." };
    if (files.length > MAX_FILES) return { ok: false, error: `You can add up to ${MAX_FILES} photos.` };
    for (const f of files) {
      if (!ALLOWED[f.type]) return { ok: false, error: "Photos must be JPG, PNG or WebP." };
      if (f.size > MAX_BYTES) return { ok: false, error: "Each photo must be 5 MB or smaller." };
    }

    // Only the staff member the activity is assigned to may report on it.
    const activity = await prisma.activity.findFirst({
      where: { id: activityId, assignedToId: me.id },
      select: {
        id: true,
        code: true,
        status: true,
        linkedTargetId: true,
        project: { select: { organizationId: true } },
      },
    });
    if (!activity) return { ok: false, error: "This activity is not assigned to you." };
    if (activity.status === "COMPLETED" || activity.status === "VERIFIED") {
      return { ok: false, error: "This activity is already completed." };
    }
    if (increment !== null && !activity.linkedTargetId) {
      return { ok: false, error: "This activity has no linked target, so leave the number empty." };
    }

    // Upload the photos first. If saving fails later, they are removed again.
    const evidenceRows: { title: string; fileUrl: string }[] = [];
    for (const [i, f] of files.entries()) {
      const path = `${activity.id}/${randomUUID()}.${ALLOWED[f.type]}`;
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, Buffer.from(await f.arrayBuffer()), { contentType: f.type });
      if (error) throw new ActionError("A photo could not be uploaded. Please try again.");
      uploadedPaths.push(path);

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      evidenceRows.push({ title: `${activity.code} field photo ${i + 1}`, fileUrl: data.publicUrl });
    }

    const created = await prisma.$transaction(async (tx) => {
      const update = await tx.activityUpdate.create({
        data: {
          activityId: activity.id,
          updatedById: me.id,
          description: note,
          targetIncrement: increment,
          evidence: {
            createMany: {
              data: evidenceRows.map((e) => ({
                activityId: activity.id,
                uploadedById: me.id,
                title: e.title,
                description: note.slice(0, 140),
                fileUrl: e.fileUrl,
                type: "PHOTO" as const,
                location,
              })),
            },
          },
        },
      });

      if (activity.status === "PLANNED" || activity.status === "IN_PROGRESS" || activity.status === "REJECTED") {
        await tx.activity.update({ where: { id: activity.id }, data: { status: "PENDING_REVIEW" } });
      }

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
            message: `${me.name ?? me.email} sent a work update for ${activity.code}.`,
            type: "ACTIVITY" as const,
            link: "/manager/activities",
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "SUBMIT_ACTIVITY_UPDATE",
          module: "ACTIVITY",
          recordId: activity.id,
          details: JSON.stringify({
            title: "Staff Work Update & Field Evidence Uploaded",
            description: `${me.name ?? me.email} submitted a work note${
              increment !== null ? ` (+${increment})` : ""
            } and ${evidenceRows.length} photo(s), waiting for Project Manager review.`,
          }),
        },
      });

      return update;
    });

    revalidatePath("/manager/activities");
    return { ok: true, data: { id: created.id } };
  } catch (e) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(BUCKET).remove(uploadedPaths);
    }
    console.error("submitWorkUpdate", e);
    return {
      ok: false,
      error: e instanceof ActionError ? e.message : "Something went wrong. Please try again.",
    };
  }
}