"use server";

// Project Manager: Settings (backend).
// Profile, organization and notification preferences are stored in Prisma.
// The login password is stored by Supabase Auth, so it is changed through Supabase.

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/* ------------------------------------------------------------------ */
/* Types (shared with page.tsx)                                        */
/* ------------------------------------------------------------------ */

export type ManagerProfile = {
  name: string;
  email: string;
  phone: string;
  designation: string;
  avatarUrl: string | null;
  organizationName: string;
  defaultLanguage: string;
};

export type ManagerNotificationPrefs = {
  emailApprovals: boolean;
  weeklyDigest: boolean;
  donorFundingAlerts: boolean;
  disputeAlerts: boolean;
  // The UserSettings table has no columns for these two yet.
  budgetAlerts: boolean;
  activityOverdue: boolean;
};

export type ManagerSettingsData = {
  profile: ManagerProfile;
  notifications: ManagerNotificationPrefs;
  twoFactorEnabled: boolean;
};

export type SettingsResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type ProfileInput = {
  name: string;
  phone: string;
  designation: string;
  organizationName: string;
  defaultLanguage: string;
};

export type NotificationInput = {
  emailApprovals: boolean;
  weeklyDigest: boolean;
  donorFundingAlerts: boolean;
  disputeAlerts: boolean;
};

export type PasswordInput = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const AVATAR_BUCKET = "avatars";
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

type ManagerUser = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  organizationId: string | null;
};

async function requireManager(): Promise<
  { ok: true; user: ManagerUser } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user || !user.isActive) {
    return { ok: false, error: "You must be signed in." };
  }
  if (user.role !== "PROJECT_MANAGER" && user.role !== "SUPER_ADMIN") {
    return { ok: false, error: "Only a Project Manager can change these settings." };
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

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getManagerSettings(): Promise<SettingsResult<ManagerSettingsData>> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;

    const row = await prisma.user.findUnique({
      where: { id: me.id },
      select: {
        name: true,
        email: true,
        phone: true,
        jobTitle: true,
        image: true,
        avatar: true,
        organization: { select: { name: true } },
        settings: {
          select: {
            emailFundingConfirmation: true,
            emailDisputedFunding: true,
            emailMonthlySummary: true,
            emailProjectCompleted: true,
            language: true,
          },
        },
      },
    });

    if (!row) return { ok: false, error: "Your account was not found." };

    return {
      ok: true,
      data: {
        profile: {
          name: row.name ?? "",
          email: row.email,
          phone: row.phone ?? "",
          designation: row.jobTitle ?? "",
          avatarUrl: row.image ?? row.avatar ?? null,
          organizationName: row.organization?.name ?? "",
          defaultLanguage: row.settings?.language || "English",
        },
        notifications: {
          emailApprovals: row.settings?.emailProjectCompleted ?? true,
          weeklyDigest: row.settings?.emailMonthlySummary ?? true,
          donorFundingAlerts: row.settings?.emailFundingConfirmation ?? true,
          disputeAlerts: row.settings?.emailDisputedFunding ?? true,
          budgetAlerts: false,
          activityOverdue: false,
        },
        // Two-factor login is not connected yet.
        twoFactorEnabled: false,
      },
    };
  } catch (e) {
    console.error("getManagerSettings", e);
    return { ok: false, error: "Could not load your settings. Please try again." };
  }
}

/* ------------------------------------------------------------------ */
/* Profile + organization                                              */
/* ------------------------------------------------------------------ */

export async function updateManagerProfile(
  input: ProfileInput
): Promise<SettingsResult<{ name: string }>> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;

    const name = String(input.name ?? "").trim();
    const phone = String(input.phone ?? "").trim();
    const designation = String(input.designation ?? "").trim();
    const orgName = String(input.organizationName ?? "").trim();
    const language = String(input.defaultLanguage ?? "").trim();

    if (!name) return { ok: false, error: "Full name cannot be empty." };
    if (name.length > 120) return { ok: false, error: "Full name is too long." };
    if (phone && !/^[0-9+\-() ]{6,20}$/.test(phone)) {
      return { ok: false, error: "Enter a valid phone number." };
    }
    if (designation.length > 120) {
      return { ok: false, error: "Designation is too long." };
    }
    if (orgName.length > 200) {
      return { ok: false, error: "Organization name is too long." };
    }
    if (language.length > 80) {
      return { ok: false, error: "Language value is too long." };
    }
    if (!orgName && me.organizationId) {
      return { ok: false, error: "Organization legal name cannot be empty." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: me.id },
        data: {
          name,
          phone: phone || null,
          jobTitle: designation || null,
        },
      });

      if (me.organizationId) {
        await tx.organization.update({
          where: { id: me.organizationId },
          data: { name: orgName },
        });
      }

      await tx.userSettings.upsert({
        where: { userId: me.id },
        create: { userId: me.id, language: language || "English" },
        update: { language: language || "English" },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "UPDATE_PROFILE",
          module: "SETTINGS",
          recordId: me.id,
          details: JSON.stringify({
            name,
            phone: phone || null,
            designation: designation || null,
            organizationName: me.organizationId ? orgName : null,
            language: language || null,
          }),
        },
      });
    });

    revalidatePath("/manager/settings");
    revalidatePath("/manager/dashboard");

    return { ok: true, data: { name } };
  } catch (e) {
    console.error("updateManagerProfile", e);
    return { ok: false, error: "Could not save your profile. Please try again." };
  }
}

/* ------------------------------------------------------------------ */
/* Notification preferences                                            */
/* ------------------------------------------------------------------ */

export async function updateManagerNotifications(
  input: NotificationInput
): Promise<SettingsResult> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;

    const values = {
      emailProjectCompleted: Boolean(input.emailApprovals),
      emailMonthlySummary: Boolean(input.weeklyDigest),
      emailFundingConfirmation: Boolean(input.donorFundingAlerts),
      emailDisputedFunding: Boolean(input.disputeAlerts),
    };

    await prisma.$transaction(async (tx) => {
      await tx.userSettings.upsert({
        where: { userId: me.id },
        create: { userId: me.id, ...values },
        update: values,
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "UPDATE_NOTIFICATIONS",
          module: "SETTINGS",
          recordId: me.id,
          details: JSON.stringify(values),
        },
      });
    });

    revalidatePath("/manager/settings");
    return { ok: true, data: null };
  } catch (e) {
    console.error("updateManagerNotifications", e);
    return { ok: false, error: "Could not save your preferences. Please try again." };
  }
}

/* ------------------------------------------------------------------ */
/* Profile picture                                                     */
/* ------------------------------------------------------------------ */

function parseImageDataUrl(dataUrl: string): { ext: string; mime: string; buffer: Buffer } | null {
  const match = /^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1];
  const ext = match[2] === "jpeg" ? "jpg" : match[2];
  const buffer = Buffer.from(match[3], "base64");
  if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) return null;
  return { ext, mime, buffer };
}

export async function updateManagerAvatar(
  dataUrl: string | null
): Promise<SettingsResult<{ avatarUrl: string | null }>> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;

    if (dataUrl === null || dataUrl === "") {
      await prisma.user.update({
        where: { id: me.id },
        data: { image: null, avatar: null },
      });
      await writeAudit(me.id, "REMOVE_AVATAR", {});
      revalidatePath("/manager/settings");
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

    const path = `${me.id}/${randomUUID()}.${image.ext}`;
    const { error: uploadError } = await client.storage
      .from(AVATAR_BUCKET)
      .upload(path, image.buffer, { contentType: image.mime, upsert: false });

    if (uploadError) {
      console.error("avatar upload failed", uploadError);
      return {
        ok: false,
        error: "Could not upload the picture. Check the storage bucket and try again.",
      };
    }

    const { data } = client.storage.from(AVATAR_BUCKET).getPublicUrl(path);
    const avatarUrl = data.publicUrl;

    await prisma.user.update({
      where: { id: me.id },
      data: { image: avatarUrl, avatar: avatarUrl },
    });
    await writeAudit(me.id, "UPDATE_AVATAR", { avatarUrl });

    revalidatePath("/manager/settings");
    revalidatePath("/manager/dashboard");
    return { ok: true, data: { avatarUrl } };
  } catch (e) {
    console.error("updateManagerAvatar", e);
    return { ok: false, error: "Could not update the profile picture." };
  }
}

/* ------------------------------------------------------------------ */
/* Two-factor authentication (Supabase Auth MFA, TOTP)                 */
/* ------------------------------------------------------------------ */

export type TwoFactorEnrollment = {
  factorId: string;
  qrCode: string;
  secret: string;
};

async function getMfaClient() {
  if (!isSupabaseConfigured()) return null;
  try {
    return await createClient();
  } catch {
    return null;
  }
}

const MFA_CONFIG_ERROR =
  "Two-factor authentication needs Supabase Auth to be configured.";

export async function getManagerTwoFactorStatus(): Promise<
  SettingsResult<{ enabled: boolean }>
> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;

    const supabase = await getMfaClient();
    if (!supabase) return { ok: true, data: { enabled: false } };

    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) {
      console.error("listFactors", error);
      return { ok: false, error: "Could not read the two-factor status." };
    }

    const totp = data?.totp ?? [];
    const enabled = totp.some((factor) => factor.status === "verified");
    return { ok: true, data: { enabled } };
  } catch (e) {
    console.error("getManagerTwoFactorStatus", e);
    return { ok: true, data: { enabled: false } };
  }
}

export async function startTwoFactorEnrollment(): Promise<
  SettingsResult<TwoFactorEnrollment>
> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;

    const supabase = await getMfaClient();
    if (!supabase) return { ok: false, error: MFA_CONFIG_ERROR };

    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) {
      return { ok: false, error: "Could not read the two-factor status." };
    }

    const totp = factors?.totp ?? [];
    if (totp.some((factor) => factor.status === "verified")) {
      return { ok: false, error: "Two-factor authentication is already on." };
    }

    // Remove half-finished attempts, otherwise Supabase refuses a new one.
    for (const factor of totp) {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }

    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
    if (error || !data) {
      console.error("mfa.enroll", error);
      return { ok: false, error: "Could not start the two-factor setup." };
    }

    return {
      ok: true,
      data: {
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      },
    };
  } catch (e) {
    console.error("startTwoFactorEnrollment", e);
    return { ok: false, error: "Could not start the two-factor setup." };
  }
}

export async function confirmTwoFactorEnrollment(input: {
  factorId: string;
  code: string;
}): Promise<SettingsResult> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;

    const factorId = String(input.factorId ?? "").trim();
    const code = String(input.code ?? "").trim();

    if (!factorId) return { ok: false, error: "Start the setup again." };
    if (!/^\d{6}$/.test(code)) {
      return { ok: false, error: "Enter the 6-digit code from your authenticator app." };
    }

    const supabase = await getMfaClient();
    if (!supabase) return { ok: false, error: MFA_CONFIG_ERROR };

    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
      factorId,
    });
    if (challengeError || !challenge) {
      return { ok: false, error: "Could not check the code. Start the setup again." };
    }

    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code,
    });
    if (verifyError) {
      return {
        ok: false,
        error: "That code is not correct. Wait for the next code and try again.",
      };
    }

    await writeAudit(me.id, "ENABLE_2FA", { factorId });
    revalidatePath("/manager/settings");
    return { ok: true, data: null };
  } catch (e) {
    console.error("confirmTwoFactorEnrollment", e);
    return { ok: false, error: "Could not turn on two-factor authentication." };
  }
}

export async function disableTwoFactor(): Promise<SettingsResult> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;

    const supabase = await getMfaClient();
    if (!supabase) return { ok: false, error: MFA_CONFIG_ERROR };

    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) {
      return { ok: false, error: "Could not read the two-factor status." };
    }

    const totp = factors?.totp ?? [];
    if (totp.length === 0) {
      return { ok: true, data: null };
    }

    for (const factor of totp) {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
      if (error) {
        console.error("mfa.unenroll", error);
        return { ok: false, error: "Could not turn off two-factor authentication." };
      }
    }

    await writeAudit(me.id, "DISABLE_2FA", { factors: totp.map((f) => f.id) });
    revalidatePath("/manager/settings");
    return { ok: true, data: null };
  } catch (e) {
    console.error("disableTwoFactor", e);
    return { ok: false, error: "Could not turn off two-factor authentication." };
  }
}

/* ------------------------------------------------------------------ */
/* Password (Supabase Auth)                                            */
/* ------------------------------------------------------------------ */

export async function changeManagerPassword(
  input: PasswordInput
): Promise<SettingsResult> {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth;
    const me = auth.user;

    const currentPassword = String(input.currentPassword ?? "");
    const newPassword = String(input.newPassword ?? "");
    const confirmPassword = String(input.confirmPassword ?? "");

    if (!currentPassword) {
      return { ok: false, error: "Please enter your current password." };
    }
    if (newPassword.length < 8) {
      return { ok: false, error: "New password must be at least 8 characters long." };
    }
    if (newPassword !== confirmPassword) {
      return { ok: false, error: "New password and confirm password do not match." };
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

    // Supabase does not check the old password for us, so sign in with it first.
    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: me.email,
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
      where: { id: me.id },
      data: { mustChangePassword: false, passwordChangedAt: new Date() },
    });
    await writeAudit(me.id, "CHANGE_PASSWORD", {});

    return { ok: true, data: null };
  } catch (e) {
    console.error("changeManagerPassword", e);
    return { ok: false, error: "Could not update the password. Please try again." };
  }
}
