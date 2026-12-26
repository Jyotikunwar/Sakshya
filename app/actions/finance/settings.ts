"use server";

// Finance: Settings (backend).
// Profile, organization details and notification preferences are read from
// and saved to Prisma. The login password lives in Supabase Auth, so it is
// changed through Supabase.

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFinanceUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/* ------------------------------------------------------------------ */
/* Types shared with page.tsx                                          */
/* ------------------------------------------------------------------ */

export type FinanceSettingsProfile = {
  fullName: string;
  email: string;
  phone: string;
  department: string;
  bio: string;
};

export type FinanceNotificationPrefs = {
  expenseUpdates: boolean;
  sharedCostUpdates: boolean;
  fundingUpdates: boolean;
  budgetAlerts: boolean;
  overspendingAlerts: boolean;
  reportReminders: boolean;
  monthlySummary: boolean;
};

export type FinanceOrganizationInfo = {
  organizationName: string;
  organizationId: string;
  assignedRole: string;
  accessLevel: string;
  assignedProjects: string;
  accountStatus: string;
};

export type FinanceSettingsData = {
  profile: FinanceSettingsProfile;
  notifications: FinanceNotificationPrefs;
  organization: FinanceOrganizationInfo;
};

export type SettingsResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type FinanceProfileInput = {
  fullName: string;
  phone: string;
  department: string;
};

export type FinancePasswordInput = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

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

const roleLabel = (role: string) =>
  role === "FINANCE_MANAGER" ? "Finance Manager" : "Finance Officer";

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getFinanceSettings(): Promise<
  SettingsResult<FinanceSettingsData>
> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer or Finance Manager.",
      };
    }

    const [row, projectCount] = await Promise.all([
      prisma.user.findUnique({
        where: { id: me.id },
        select: {
          name: true,
          email: true,
          phone: true,
          jobTitle: true,
          isActive: true,
          organization: { select: { name: true, registrationNo: true } },
          settings: {
            select: {
              emailProjectCompleted: true,
              emailSharedCostUpdates: true,
              emailFundingConfirmation: true,
              emailDisputedFunding: true,
              emailOverspendingAlerts: true,
              emailReportReminders: true,
              emailMonthlySummary: true,
            },
          },
        },
      }),
      prisma.project.count({
        where: {
          organizationId: me.organizationId,
          status: { not: "CANCELLED" },
        },
      }),
    ]);

    if (!row) return { ok: false, error: "Your account was not found." };

    const isManager = me.role === "FINANCE_MANAGER";

    return {
      ok: true,
      data: {
        profile: {
          fullName: row.name ?? "",
          email: row.email,
          phone: row.phone ?? "",
          department: row.jobTitle ?? "",
          // The User table has no bio column yet.
          bio: "",
        },
        notifications: {
          expenseUpdates: row.settings?.emailProjectCompleted ?? true,
          sharedCostUpdates: row.settings?.emailSharedCostUpdates ?? true,
          fundingUpdates: row.settings?.emailFundingConfirmation ?? true,
          budgetAlerts: row.settings?.emailDisputedFunding ?? true,
          overspendingAlerts: row.settings?.emailOverspendingAlerts ?? true,
          reportReminders: row.settings?.emailReportReminders ?? true,
          monthlySummary: row.settings?.emailMonthlySummary ?? false,
        },
        organization: {
          organizationName: row.organization?.name ?? "",
          organizationId: me.organizationId,
          assignedRole: roleLabel(me.role),
          accessLevel: isManager
            ? "Financial Management"
            : "Expense Recording",
          assignedProjects: isManager
            ? "All Organization Projects"
            : `${projectCount} project${projectCount === 1 ? "" : "s"}`,
          accountStatus: row.isActive ? "Active" : "Inactive",
        },
      },
    };
  } catch (e) {
    console.error("getFinanceSettings", e);
    return { ok: false, error: "Could not load your settings. Please try again." };
  }
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export async function updateFinanceProfile(
  input: FinanceProfileInput
): Promise<SettingsResult<{ fullName: string }>> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer or Finance Manager.",
      };
    }

    const fullName = String(input.fullName ?? "").trim();
    const phone = String(input.phone ?? "").trim();
    const department = String(input.department ?? "").trim();

    if (!fullName) return { ok: false, error: "Full name cannot be empty." };
    if (fullName.length > 120) {
      return { ok: false, error: "Full name is too long." };
    }
    if (phone && !/^[0-9+\-() ]{6,20}$/.test(phone)) {
      return { ok: false, error: "Enter a valid phone number." };
    }
    if (department.length > 120) {
      return { ok: false, error: "Department is too long." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: me.id },
        data: {
          name: fullName,
          phone: phone || null,
          jobTitle: department || null,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: me.id,
          action: "UPDATE_PROFILE",
          module: "SETTINGS",
          recordId: me.id,
          details: JSON.stringify({
            fullName,
            phone: phone || null,
            department: department || null,
          }),
        },
      });
    });

    revalidatePath("/finance/settings");
    revalidatePath("/finance/dashboard");
    return { ok: true, data: { fullName } };
  } catch (e) {
    console.error("updateFinanceProfile", e);
    return { ok: false, error: "Could not save your profile. Please try again." };
  }
}

/* ------------------------------------------------------------------ */
/* Notification preferences                                            */
/* ------------------------------------------------------------------ */

export async function updateFinanceNotifications(
  input: FinanceNotificationPrefs
): Promise<SettingsResult> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer or Finance Manager.",
      };
    }

    const values = {
      emailProjectCompleted: Boolean(input.expenseUpdates),
      emailSharedCostUpdates: Boolean(input.sharedCostUpdates),
      emailFundingConfirmation: Boolean(input.fundingUpdates),
      emailDisputedFunding: Boolean(input.budgetAlerts),
      emailOverspendingAlerts: Boolean(input.overspendingAlerts),
      emailReportReminders: Boolean(input.reportReminders),
      emailMonthlySummary: Boolean(input.monthlySummary),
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

    revalidatePath("/finance/settings");
    return { ok: true, data: null };
  } catch (e) {
    console.error("updateFinanceNotifications", e);
    return {
      ok: false,
      error: "Could not save your preferences. Please try again.",
    };
  }
}

/* ------------------------------------------------------------------ */
/* Password (Supabase Auth)                                            */
/* ------------------------------------------------------------------ */

export async function changeFinancePassword(
  input: FinancePasswordInput
): Promise<SettingsResult> {
  try {
    const me = await requireFinanceUser();
    if (!me) {
      return {
        ok: false,
        error: "You must be signed in as a Finance Officer or Finance Manager.",
      };
    }

    const currentPassword = String(input.currentPassword ?? "");
    const newPassword = String(input.newPassword ?? "");
    const confirmPassword = String(input.confirmPassword ?? "");

    if (!currentPassword) {
      return { ok: false, error: "Please enter your current password." };
    }
    if (newPassword.length < 8) {
      return {
        ok: false,
        error: "New password must be at least 8 characters long.",
      };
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
    console.error("changeFinancePassword", e);
    return {
      ok: false,
      error: "Could not update the password. Please try again.",
    };
  }
}
