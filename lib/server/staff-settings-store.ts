import { initialStaffProfile, type StaffProfile } from "@/lib/staff-data";

type StaffSettingsBucket = {
  profile: StaffProfile;
  password: string | null;
};

type GlobalSettingsStore = typeof globalThis & {
  __sakshyaStaffSettingsStore?: Map<string, StaffSettingsBucket>;
};

function getSettingsMap(): Map<string, StaffSettingsBucket> {
  const g = globalThis as GlobalSettingsStore;
  if (!g.__sakshyaStaffSettingsStore) {
    g.__sakshyaStaffSettingsStore = new Map();
  }
  return g.__sakshyaStaffSettingsStore;
}

function normalizeEmail(email?: string | null): string {
  const trimmed = (email || "").trim().toLowerCase();
  return trimmed || initialStaffProfile.email.toLowerCase();
}

function getBucket(staffEmail?: string | null): StaffSettingsBucket {
  const key = normalizeEmail(staffEmail);
  const store = getSettingsMap();
  let bucket = store.get(key);

  if (!bucket) {
    bucket = {
      profile: {
        ...initialStaffProfile,
        email: key === initialStaffProfile.email.toLowerCase() ? initialStaffProfile.email : key,
        notifications: { ...initialStaffProfile.notifications },
      },
      password: null,
    };
    store.set(key, bucket);
  }

  return bucket;
}

export function getServerStaffProfile(staffEmail?: string | null): StaffProfile {
  return getBucket(staffEmail).profile;
}

export function updateServerStaffProfile(
  staffEmail: string | null | undefined,
  updates: {
    name?: string;
    email?: string;
    phone?: string;
    department?: string;
    avatarUrl?: string;
    bio?: string;
  }
): { ok: true; profile: StaffProfile } | { ok: false; error: string } {
  const currentKey = normalizeEmail(staffEmail);
  const store = getSettingsMap();
  const bucket = getBucket(currentKey);

  const nextName = (updates.name ?? bucket.profile.name).trim();
  const nextEmail = (updates.email ?? bucket.profile.email).trim();
  const nextPhone = (updates.phone ?? bucket.profile.phone).trim();

  if (!nextName || !nextEmail || !nextPhone) {
    return {
      ok: false,
      error: "Full name, email address, and contact phone number are required.",
    };
  }

  // Enforce server-side immutability for assigned field station (district/province) & designation
  const updatedProfile: StaffProfile = {
    ...bucket.profile,
    name: nextName,
    email: nextEmail,
    phone: nextPhone,
    department: (updates.department ?? bucket.profile.department).trim(),
    avatarUrl: updates.avatarUrl ?? bucket.profile.avatarUrl,
    bio: (updates.bio ?? bucket.profile.bio).trim(),
    designation: bucket.profile.designation,
    district: bucket.profile.district,
    province: bucket.profile.province,
  };

  bucket.profile = updatedProfile;

  // Keep email key mapped if email changed
  const nextKey = normalizeEmail(nextEmail);
  if (nextKey !== currentKey) {
    store.set(nextKey, bucket);
  }

  return { ok: true, profile: updatedProfile };
}

export function updateServerStaffNotifications(
  staffEmail: string | null | undefined,
  notifications: Partial<StaffProfile["notifications"]>
): { ok: true; profile: StaffProfile } {
  const bucket = getBucket(staffEmail);
  bucket.profile = {
    ...bucket.profile,
    notifications: {
      ...bucket.profile.notifications,
      taskAssigned:
        typeof notifications.taskAssigned === "boolean"
          ? notifications.taskAssigned
          : bucket.profile.notifications.taskAssigned,
      pmApproved:
        typeof notifications.pmApproved === "boolean"
          ? notifications.pmApproved
          : bucket.profile.notifications.pmApproved,
      correctionRequested:
        typeof notifications.correctionRequested === "boolean"
          ? notifications.correctionRequested
          : bucket.profile.notifications.correctionRequested,
      deadlineAlerts:
        typeof notifications.deadlineAlerts === "boolean"
          ? notifications.deadlineAlerts
          : bucket.profile.notifications.deadlineAlerts,
      emailSummary:
        typeof notifications.emailSummary === "boolean"
          ? notifications.emailSummary
          : bucket.profile.notifications.emailSummary,
    },
  };

  return { ok: true, profile: bucket.profile };
}

export function updateServerStaffPassword(
  staffEmail: string | null | undefined,
  payload: {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  }
): { ok: true; message: string } | { ok: false; error: string } {
  const bucket = getBucket(staffEmail);
  const currentPassword = payload.currentPassword || "";
  const newPassword = payload.newPassword || "";
  const confirmPassword = payload.confirmPassword || "";

  if (!currentPassword) {
    return { ok: false, error: "Please enter your current password." };
  }

  if (bucket.password !== null && currentPassword !== bucket.password) {
    return { ok: false, error: "Current password is incorrect." };
  }

  if (newPassword.length < 6) {
    return {
      ok: false,
      error: "New password must be at least 6 characters.",
    };
  }

  if (newPassword !== confirmPassword) {
    return {
      ok: false,
      error: "New password and confirm password do not match.",
    };
  }

  if (currentPassword === newPassword) {
    return {
      ok: false,
      error: "New password must be different from your current password.",
    };
  }

  bucket.password = newPassword;
  return { ok: true, message: "Password updated successfully!" };
}
