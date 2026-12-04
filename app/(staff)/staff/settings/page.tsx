"use client";

import { useEffect, useState } from "react";
import {
  User,
  Shield,
  Bell,
  Camera,
  Check,
  Save,
  Lock,
  KeyRound,
  Trash2,
  AlertCircle,
} from "lucide-react";
import StaffTopBar from "@/components/Staff/StaffTopBar";
import {
  getStaffProfile,
  saveStaffProfile,
  type StaffProfile,
} from "@/lib/staff-data";

export default function StaffSettingsPage() {
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [activeTab, setActiveTab] = useState<"profile" | "security" | "notifications">("profile");

  // Profile Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState("");
  const [district, setDistrict] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Notification Preferences State
  const [notifTaskAssigned, setNotifTaskAssigned] = useState(true);
  const [notifPmApproved, setNotifPmApproved] = useState(true);
  const [notifCorrection, setNotifCorrection] = useState(true);
  const [notifDeadline, setNotifDeadline] = useState(true);

  // Saving & Error States
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);

  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  function applyProfileState(data: StaffProfile) {
    setProfile(data);
    setName(data.name);
    setEmail(data.email);
    setPhone(data.phone);
    setDesignation(data.designation);
    setDepartment(data.department);
    setDistrict(data.district);
    setAvatarUrl(data.avatarUrl);
    setBio(data.bio);
    setNotifTaskAssigned(data.notifications.taskAssigned);
    setNotifPmApproved(data.notifications.pmApproved);
    setNotifCorrection(data.notifications.correctionRequested);
    setNotifDeadline(data.notifications.deadlineAlerts);
  }

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      const localProfile = getStaffProfile();
      try {
        const params = new URLSearchParams({ staffEmail: localProfile.email });
        const res = await fetch(`/api/staff/settings?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { profile: StaffProfile };
        if (!active) return;
        applyProfileState(json.profile);
        saveStaffProfile(json.profile);
      } catch {
        if (!active) return;
        applyProfileState(localProfile);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAvatarUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveAvatar() {
    setAvatarUrl("");
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    setProfileError(null);
    setSavingProfile(true);

    try {
      const res = await fetch("/api/staff/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "updateProfile",
          staffEmail: profile.email,
          name,
          email,
          phone,
          department,
          avatarUrl,
          bio,
        }),
      });
      const json = (await res.json()) as {
        profile?: StaffProfile;
        message?: string;
        error?: string;
      };

      if (!res.ok || !json.profile) {
        setProfileError(json.error || "Failed to save profile changes.");
        return;
      }

      applyProfileState(json.profile);
      saveStaffProfile(json.profile);
      showToast(json.message || "Profile information saved successfully!");
    } catch {
      setProfileError("Unable to reach server. Please try again.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const staffEmail = profile?.email || getStaffProfile().email;
      const res = await fetch("/api/staff/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "updatePassword",
          staffEmail,
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const json = (await res.json()) as { message?: string; error?: string };

      if (!res.ok) {
        setPasswordError(json.error || "Failed to update password.");
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast(json.message || "Password updated successfully!");
    } catch {
      setPasswordError("Unable to reach server. Please try again.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSaveNotifications() {
    if (!profile) return;
    setNotifError(null);
    setSavingNotifications(true);

    try {
      const res = await fetch("/api/staff/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "updateNotifications",
          staffEmail: profile.email,
          notifications: {
            taskAssigned: notifTaskAssigned,
            pmApproved: notifPmApproved,
            correctionRequested: notifCorrection,
            deadlineAlerts: notifDeadline,
          },
        }),
      });
      const json = (await res.json()) as {
        profile?: StaffProfile;
        message?: string;
        error?: string;
      };

      if (!res.ok || !json.profile) {
        setNotifError(json.error || "Failed to save notification settings.");
        return;
      }

      applyProfileState(json.profile);
      saveStaffProfile(json.profile);
      showToast(json.message || "Notification preferences saved successfully!");
    } catch {
      setNotifError("Unable to reach server. Please try again.");
    } finally {
      setSavingNotifications(false);
    }
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <StaffTopBar
        title="Profile & Settings"
        subtitle="Manage your personal details, field assignment credentials, and alert preferences."
      />

      <main className="flex-1 p-6 max-w-5xl w-full mx-auto space-y-6">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed top-24 right-6 z-50 flex items-center gap-2.5 rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white shadow-xl animate-bounce">
            <Check className="h-4 w-4" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              activeTab === "profile"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
          >
            <User className="h-4 w-4" />
            <span>Personal Profile</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("security")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              activeTab === "security"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Shield className="h-4 w-4" />
            <span>Security & Password</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("notifications")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              activeTab === "notifications"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Bell className="h-4 w-4" />
            <span>Notification Preferences</span>
          </button>
        </div>

        {/* TAB 1: Profile Information */}
        {activeTab === "profile" && (
          <form onSubmit={handleSaveProfile} className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-6">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                Field Staff Identity & Avatar
              </h3>

              {profileError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}

              {/* Avatar Upload */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-emerald-600 text-white font-extrabold text-xl shadow-md border-2 border-emerald-500">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt={name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    name
                      .split(" ")
                      .filter(Boolean)
                      .map((n) => n[0])
                      .join("") || "RT"
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer shadow-xs">
                      <Camera className="h-4 w-4" />
                      <span>Change Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>

                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 font-medium">
                    Upload PNG, JPG or WebP image up to 5MB.
                  </p>
                </div>
              </div>

              {/* Input Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Contact Phone Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Locked: Designation / Title */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <span>Designation / Title</span>
                    </label>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                      <Lock className="h-2.5 w-2.5" />
                      <span>PM / Admin Only</span>
                    </span>
                  </div>
                  <input
                    type="text"
                    value={designation}
                    readOnly
                    disabled
                    aria-readonly="true"
                    title="Assigned by Project Manager / Admin and cannot be edited by staff."
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-500 cursor-not-allowed select-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Department / Division
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Locked: Assigned Field Station (District) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      Assigned Field Station (District)
                    </label>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                      <Lock className="h-2.5 w-2.5" />
                      <span>PM / Admin Only</span>
                    </span>
                  </div>
                  <input
                    type="text"
                    value={district}
                    readOnly
                    disabled
                    aria-readonly="true"
                    title="Assigned by Project Manager / Admin and cannot be edited by staff."
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-500 cursor-not-allowed select-none"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>
                  Your <strong>Designation</strong> and <strong>Assigned Field Station</strong> are governed by your Project Manager / Admin. Contact them if a transfer or title update is required.
                </span>
              </p>

              {/* Bio */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Professional Bio / Field Experience
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  <span>{savingProfile ? "Saving..." : "Save Profile Changes"}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: Security & Password */}
        {activeTab === "security" && (
          <form onSubmit={handleSavePassword} className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                Update Account Password
              </h3>

              {passwordError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              <div className="space-y-4 max-w-md">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Current Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    New Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Confirm New Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>{savingPassword ? "Updating..." : "Update Password"}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 3: Notification Preferences */}
        {activeTab === "notifications" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-6">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
              Field Notification Preferences
            </h3>

            {notifError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{notifError}</span>
              </div>
            )}

            <div className="divide-y divide-slate-100 space-y-3">
              {/* Toggle 1: New Task */}
              <div className="flex items-center justify-between pt-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    Task Assignment Alerts
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Receive alert when PM assigns a new field activity to you.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifTaskAssigned(!notifTaskAssigned)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    notifTaskAssigned ? "bg-emerald-600" : "bg-slate-200"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      notifTaskAssigned ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Toggle 2: PM Approved */}
              <div className="flex items-center justify-between pt-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    PM Verification & Approvals
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Notify when PM verifies and approves your submitted actual result.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifPmApproved(!notifPmApproved)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    notifPmApproved ? "bg-emerald-600" : "bg-slate-200"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      notifPmApproved ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Toggle 3: Correction Requested */}
              <div className="flex items-center justify-between pt-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    Correction & Rejection Requests
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Immediate notification if PM rejects evidence and requests clarification.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifCorrection(!notifCorrection)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    notifCorrection ? "bg-emerald-600" : "bg-slate-200"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      notifCorrection ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Toggle 4: Deadlines */}
              <div className="flex items-center justify-between pt-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    Upcoming Deadline Reminders
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Receive alert 7 days and 48 hours before an activity due date.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifDeadline(!notifDeadline)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    notifDeadline ? "bg-emerald-600" : "bg-slate-200"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      notifDeadline ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={handleSaveNotifications}
                disabled={savingNotifications}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>
                  {savingNotifications ? "Saving..." : "Save Notification Settings"}
                </span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
