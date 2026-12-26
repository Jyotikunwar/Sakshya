"use server";

// Field staff: Settings (backend).
// Profile, picture and notification preferences are stored in Prisma.
// The login password and email live in Supabase Auth.

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/* ------------------------------------------------------------------ */
/* Types (the settings page imports these with `import type`)          */
/* ------------------------------------------------------------------ */

export type StaffProfileData = {
  name: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  bio: string;
  location: string;
  avatarUrl: string | null;
};

export type StaffNotificationPrefs = {
  taskAssigned: boolean;
  pmApproved: boolean;
  correctionRequested: boolean;
  deadlineAlerts: boolean;
};

export type StaffSettingsData = {
  profile: StaffProfileData;
  notifications: StaffNotificationPrefs;
};

export type StaffSettingsResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type StaffProfileInput = {
  name: string;
  phone: string;
  department?: string;
  bio?: string;
};

export type StaffPasswordInput = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const AVATAR_BUCKET = "avatars";
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

type StaffUser = { id: string; email: string };

async function requireStaff(): Promise<
  { ok: true; user: StaffUser } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user || !user.isActive) {
    return { ok: false, error: "You must be signed in." };
  }
  if (user.role !== "STAFF") {
    return { ok: false, error: "Only field staff can change these settings." };
  }
  if (!user.organizationId) {
    return { ok: false, error: "Your account is not linked to an organization." };
  }
  return { ok: true, user: { id: user.id, email: user.email } };
}

async function writeAudit(
  userId: string,
  action: string,
  details: Record<string, unknown>
) {
  await prisma.auditLog.create({
    data: {
      userId,
      action,
      module: "SETTINGS",
      recordId: userId,
      details: JSON.stringify(details),
    },
  });
}

function parseImageDataUrl(
  dataUrl: string
): { ext: string; mime: string; buffer: Buffer } | null {
  const match = /^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl
  );
  if (!match) return null;
  const mime = match[1] === "image/jpg" ? "image/jpeg" : match[1];
  const ext = match[2] === "jpeg" ? "jpg" : match[2];
  const buffer = Buffer.from(match[3], "base64");
  if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) return null;
  return { ext, mime, buffer };
}

async function loadProfile(userId: string): Promise<StaffProfileData | null> {
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      phone: true,
      jobTitle: true,
      department: true,
      bio: true,
      location: true,
      image: true,
      avatar: true,
    },
  });
  if (!row) return null;
  return {
    name: row.name ?? "",
    email: row.email,
    phone: row.phone ?? "",
    designation: row.jobTitle ?? "",
    department: row.department ?? "",
    bio: row.bio ?? "",
    location: row.location ?? "",
    avatarUrl: row.image ?? row.avatar ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getStaffSettings(): Promise<
  StaffSettingsResult<StaffSettingsData>
> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth;

    const [profile, settings] = await Promise.all([
      loadProfile(auth.user.id),
      prisma.userSettings.findUnique({
        where: { userId: auth.user.id },
        select: {
          emailProjectCompleted: true,
          emailFundingConfirmation: true,
          emailDisputedFunding: true,
          emailMonthlySummary: true,
        },
      }),
    ]);

    if (!profile) return { ok: false, error: "Your account was not found." };

    return {
      ok: true,
      data: {
        profile,
        notifications: {
          taskAssigned: settings?.emailProjectCompleted ?? true,
          pmApproved: settings?.emailFundingConfirmation ?? true,
          correctionRequested: settings?.emailDisputedFunding ?? true,
          deadlineAlerts: settings?.emailMonthlySummary ?? true,
        },
      },
    };
  } catch (e) {
    console.error("getStaffSettings", e);
    return { ok: false, error: "Could not load your settings. Please try again." };
  }
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export async function updateStaffProfile(
  input: StaffProfileInput
): Promise<StaffSettingsResult<StaffProfileData>> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth;

    const name = String(input.name ?? "").trim();
    const phone = String(input.phone ?? "").trim();
    const department = String(input.department ?? "").trim();
    const bio = String(input.bio ?? "").trim();

    if (!name) return { ok: false, error: "Full name cannot be empty." };
    if (name.length > 120) return { ok: false, error: "Full name is too long." };
    if (phone && !/^[0-9+\-() ]{6,20}$/.test(phone)) {
      return { ok: false, error: "Enter a valid phone number." };
    }
    if (department.length > 120) {
      return { ok: false, error: "Department name must be 120 characters or less." };
    }
    if (bio.length > 1000) {
      return { ok: false, error: "Professional bio must be 1000 characters or less." };
    }

    await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        name,
        phone: phone || null,
        department: department || null,
        bio: bio || null,
      },
    });
    await writeAudit(auth.user.id, "UPDATE_PROFILE", { name, phone, department });

    const profile = await loadProfile(auth.user.id);
    if (!profile) return { ok: false, error: "Your account was not found." };

    revalidatePath("/staff/settings");
    revalidatePath("/staff/dashboard");
    return { ok: true, data: profile };
  } catch (e) {
    console.error("updateStaffProfile", e);
    return { ok: false, error: "Could not save your profile. Please try again." };
  }
}

export async function updateStaffAvatar(
  dataUrl: string | null
): Promise<StaffSettingsResult<{ avatarUrl: string | null }>> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth;

    if (dataUrl === null || dataUrl === "") {
      await prisma.user.update({
        where: { id: auth.user.id },
        data: { image: null, avatar: null },
      });
      await writeAudit(auth.user.id, "REMOVE_AVATAR", {});
      revalidatePath("/staff/settings");
      return { ok: true, data: { avatarUrl: null } };
    }

    if (typeof dataUrl !== "string" || dataUrl.length > 3_000_000) {
      return { ok: false, error: "Profile picture must be under 2MB in size." };
    }

    const image = parseImageDataUrl(dataUrl);
    if (!image) {
      return {
        ok: false,
        error: "Use a PNG, JPG or WebP picture that is 2MB or smaller.",
      };
    }

    if (!isSupabaseConfigured()) {
      return {
        ok: false,
        error: "Picture upload needs Supabase Storage to be configured.",
      };
    }

    let client;
    try {
      client = createAdminClient() ?? (await createClient());
    } catch {
      return {
        ok: false,
        error: "Picture upload needs Supabase Storage to be configured.",
      };
    }

    const path = `${auth.user.id}/${randomUUID()}.${image.ext}`;
    const { error: uploadError } = await client.storage
      .from(AVATAR_BUCKET)
      .upload(path, image.buffer, { contentType: image.mime, upsert: false });

    if (uploadError) {
      console.error("staff avatar upload failed", uploadError);
      return {
        ok: false,
        error:
          "Could not upload the picture. Check the storage bucket and try again.",
      };
    }

    const { data } = client.storage.from(AVATAR_BUCKET).getPublicUrl(path);
    const avatarUrl = data.publicUrl;

    await prisma.user.update({
      where: { id: auth.user.id },
      data: { image: avatarUrl, avatar: avatarUrl },
    });
    await writeAudit(auth.user.id, "UPDATE_AVATAR", { avatarUrl });

    revalidatePath("/staff/settings");
    revalidatePath("/staff/dashboard");
    return { ok: true, data: { avatarUrl } };
  } catch (e) {
    console.error("updateStaffAvatar", e);
    return { ok: false, error: "Could not update the profile picture." };
  }
}

/* ------------------------------------------------------------------ */
/* Notification preferences                                            */
/* ------------------------------------------------------------------ */

export async function updateStaffNotifications(
  prefs: StaffNotificationPrefs
): Promise<StaffSettingsResult<StaffNotificationPrefs>> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth;

    const value: StaffNotificationPrefs = {
      taskAssigned: Boolean(prefs.taskAssigned),
      pmApproved: Boolean(prefs.pmApproved),
      correctionRequested: Boolean(prefs.correctionRequested),
      deadlineAlerts: Boolean(prefs.deadlineAlerts),
    };

    const data = {
      emailProjectCompleted: value.taskAssigned,
      emailFundingConfirmation: value.pmApproved,
      emailDisputedFunding: value.correctionRequested,
      emailMonthlySummary: value.deadlineAlerts,
    };

    await prisma.userSettings.upsert({
      where: { userId: auth.user.id },
      create: { userId: auth.user.id, ...data },
      update: data,
    });
    await writeAudit(auth.user.id, "UPDATE_NOTIFICATIONS", value);

    revalidatePath("/staff/settings");
    return { ok: true, data: value };
  } catch (e) {
    console.error("updateStaffNotifications", e);
    return {
      ok: false,
      error: "Could not save your notification settings. Please try again.",
    };
  }
}

/* ------------------------------------------------------------------ */
/* Password (Supabase Auth)                                            */
/* ------------------------------------------------------------------ */

export async function changeStaffPassword(
  input: StaffPasswordInput
): Promise<StaffSettingsResult> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth;

    const currentPassword = String(input.currentPassword ?? "");
    const newPassword = String(input.newPassword ?? "");
    const confirmPassword = String(input.confirmPassword ?? "");

    if (!currentPassword) {
      return { ok: false, error: "Please enter your current password." };
    }
    if (newPassword.length < 6) {
      return { ok: false, error: "New password must be at least 6 characters." };
    }
    if (newPassword !== confirmPassword) {
      return {
        ok: false,
        error: "New password and confirm password do not match.",
      };
    }
    if (newPassword === currentPassword) {
      return {
        ok: false,
        error: "New password must be different from your current password.",
      };
    }
    if (!isSupabaseConfigured()) {
      return {
        ok: false,
        error: "Password change needs Supabase Auth to be configured.",
      };
    }

    const supabase = await createClient();

    // Supabase does not check the old password, so sign in with it first.
    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: auth.user.email,
      password: currentPassword,
    });
    if (reauthError) {
      return { ok: false, error: "Current password is incorrect." };
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (updateError) {
      return {
        ok: false,
        error: updateError.message || "Could not update the password.",
      };
    }

    await prisma.user.update({
      where: { id: auth.user.id },
      data: { mustChangePassword: false, passwordChangedAt: new Date() },
    });
    await writeAudit(auth.user.id, "CHANGE_PASSWORD", {});

    return { ok: true, data: null };
  } catch (e) {
    console.error("changeStaffPassword", e);
    return { ok: false, error: "Could not update the password. Please try again." };
  }
}
