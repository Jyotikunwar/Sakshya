"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { getCurrentDonor } from "@/lib/donor-auth";

export type DonorSettingsProfile = {
  contactName: string;
  email: string;
  phone: string;
  organization: string;
  roleLabel: string;
};

export type DonorSettingsNotifications = {
  notifyConfirm: boolean;
  notifyDispute: boolean;
  notifyMonthly: boolean;
  notifyComplete: boolean;
};

export type DonorSettingsData = {
  profile: DonorSettingsProfile;
  notifications: DonorSettingsNotifications;
};

export type SettingsActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export async function getDonorSettings(): Promise<SettingsActionResult<DonorSettingsData>> {
  try {
    const donor = await getCurrentDonor();
    if (!donor) {
      return { ok: false, error: "You must be signed in with a Donor account." };
    }

    const row = await prisma.user.findUnique({
      where: { id: donor.userId },
      select: {
        name: true,
        email: true,
        phone: true,
        settings: {
          select: {
            emailFundingConfirmation: true,
            emailDisputedFunding: true,
            emailMonthlySummary: true,
            emailProjectCompleted: true,
          },
        },
        donorAccount: {
          select: {
            donor: {
              select: {
                organizationName: true,
                name: true,
                phone: true,
              },
            },
          },
        },
      },
    });

    if (!row) {
      return { ok: false, error: "Your donor account could not be found." };
    }

    const linkedDonor = row.donorAccount?.donor;

    return {
      ok: true,
      data: {
        profile: {
          contactName: row.name ?? linkedDonor?.name ?? "",
          email: row.email,
          phone: row.phone ?? linkedDonor?.phone ?? "",
          organization: linkedDonor?.organizationName ?? "",
          roleLabel: "Donor",
        },
        notifications: {
          notifyConfirm: row.settings?.emailFundingConfirmation ?? true,
          notifyDispute: row.settings?.emailDisputedFunding ?? true,
          notifyMonthly: row.settings?.emailMonthlySummary ?? true,
          notifyComplete: row.settings?.emailProjectCompleted ?? true,
        },
      },
    };
  } catch (e) {
    console.error("getDonorSettings", e);
    return { ok: false, error: "Could not load your donor settings. Please try again." };
  }
}

export async function updateDonorSettings(input: {
  contactName: string;
  phone: string;
  organization: string;
  notifyConfirm: boolean;
  notifyDispute: boolean;
  notifyMonthly: boolean;
  notifyComplete: boolean;
}): Promise<SettingsActionResult<{ contactName: string; organization: string }>> {
  try {
    const donor = await getCurrentDonor();
    if (!donor) {
      return { ok: false, error: "You must be signed in with a Donor account." };
    }

    const contactName = String(input.contactName ?? "").trim();
    const phone = String(input.phone ?? "").trim();
    const organization = String(input.organization ?? "").trim();

    if (!contactName) {
      return { ok: false, error: "Contact name is required." };
    }
    if (contactName.length > 120) {
      return { ok: false, error: "Contact name must be 120 characters or less." };
    }
    if (phone && !/^[+0-9][0-9\s\-()]{5,19}$/.test(phone)) {
      return { ok: false, error: "Enter a valid phone number, for example +977 9800000000." };
    }
    if (organization.length > 150) {
      return { ok: false, error: "Organization name must be 150 characters or less." };
    }

    const notifValues = {
      emailFundingConfirmation: Boolean(input.notifyConfirm),
      emailDisputedFunding: Boolean(input.notifyDispute),
      emailMonthlySummary: Boolean(input.notifyMonthly),
      emailProjectCompleted: Boolean(input.notifyComplete),
    };

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: donor.userId },
        data: {
          name: contactName,
          phone: phone || null,
        },
      });

      if (donor.donorId) {
        await tx.donor.update({
          where: { id: donor.donorId },
          data: {
            name: contactName,
            phone: phone || null,
            organizationName: organization || null,
          },
        });
      }

      await tx.userSettings.upsert({
        where: { userId: donor.userId },
        create: { userId: donor.userId, ...notifValues },
        update: notifValues,
      });

      await tx.auditLog.create({
        data: {
          userId: donor.userId,
          action: "UPDATE_DONOR_SETTINGS",
          module: "SETTINGS",
          recordId: donor.userId,
          details: JSON.stringify({
            contactName,
            phone: phone || null,
            organization: organization || null,
            ...notifValues,
          }),
        },
      });
    });

    revalidatePath("/donor/settings");
    revalidatePath("/donor/dashboard");
    revalidatePath("/donor/confirmations");
    revalidatePath("/donor/projects");
    revalidatePath("/donor/results");
    revalidatePath("/donor/reports");

    return { ok: true, data: { contactName, organization } };
  } catch (e) {
    console.error("updateDonorSettings", e);
    return { ok: false, error: "Could not save your settings. Please try again." };
  }
}

export async function changeDonorPassword(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<SettingsActionResult> {
  try {
    const donor = await getCurrentDonor();
    if (!donor) {
      return { ok: false, error: "You must be signed in with a Donor account." };
    }

    const currentPassword = String(input.currentPassword ?? "");
    const newPassword = String(input.newPassword ?? "");
    const confirmPassword = String(input.confirmPassword ?? "");

    if (!currentPassword) {
      return { ok: false, error: "Enter your current password." };
    }
    if (newPassword.length < 10) {
      return { ok: false, error: "Use at least 10 characters for your new password." };
    }
    if (newPassword === currentPassword) {
      return { ok: false, error: "New password must be different from your current password." };
    }
    if (newPassword !== confirmPassword) {
      return { ok: false, error: "The two new passwords do not match." };
    }

    const supabase = await createClient();
    const { data: authCheck, error: verifyErr } = await supabase.auth.signInWithPassword({
      email: donor.email,
      password: currentPassword,
    });
    if (verifyErr || !authCheck.user) {
      return { ok: false, error: "Your current password is incorrect." };
    }

    const { error: updateErr } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (updateErr) {
      return { ok: false, error: updateErr.message || "Could not update your password." };
    }

    await prisma.auditLog.create({
      data: {
        userId: donor.userId,
        action: "CHANGE_PASSWORD",
        module: "SETTINGS",
        recordId: donor.userId,
        details: JSON.stringify({ role: "DONOR" }),
      },
    });

    return { ok: true, data: null };
  } catch (e) {
    console.error("changeDonorPassword", e);
    return { ok: false, error: "Could not change your password. Please try again." };
  }
}
