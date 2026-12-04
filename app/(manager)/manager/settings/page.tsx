"use client";

import { useEffect, useRef, useState } from "react";
import {
  Settings,
  User,
  Bell,
  Building,
  Shield,
  Check,
  Save,
  Globe,
  Lock,
  KeyRound,
  Coins,
  CheckCircle2,
  AlertCircle,
  Clock,
  Camera,
  Trash2,
  X,
  FileCheck2,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

const SETTINGS_STORAGE_KEY = "sakshya_user_settings_v1";

export type UserSettings = {
  name: string;
  email: string;
  phone: string;
  designation: string;
  avatarUrl: string | null;
  organizationName: string;
  fiscalYear: string;
  defaultLang: string;
  emailApprovals: boolean;
  budgetAlerts: boolean;
  activityOverdue: boolean;
  weeklyDigest: boolean;
  donorFundingAlerts: boolean;
  disputeAlerts: boolean;
  twoFactorEnabled: boolean;
  savedPasswordHash?: string;
};

const defaultSettings: UserSettings = {
  name: "Sita Sharma",
  email: "sita.sharma@sakshya.org.np",
  phone: "+977 9851023456",
  designation: "Senior Project Manager & M&E Lead",
  avatarUrl: null,
  organizationName: "Sakshya NGO Foundation Nepal",
  fiscalYear: "2082/2083 B.S. (2025/2026 A.D.)",
  defaultLang: "English (with Nepali report templates)",
  emailApprovals: true,
  budgetAlerts: true,
  activityOverdue: true,
  weeklyDigest: false,
  donorFundingAlerts: true,
  disputeAlerts: true,
  twoFactorEnabled: true,
  savedPasswordHash: "password123",
};

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<
    "profile" | "notifications" | "organization" | "security"
  >("profile");

  // Profile Form State
  const [name, setName] = useState(defaultSettings.name);
  const [email, setEmail] = useState(defaultSettings.email);
  const [phone, setPhone] = useState(defaultSettings.phone);
  const [designation, setDesignation] = useState(defaultSettings.designation);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(defaultSettings.avatarUrl);

  // Organization & Fiscal State
  const [organizationName, setOrganizationName] = useState(defaultSettings.organizationName);
  const [fiscalYear, setFiscalYear] = useState(defaultSettings.fiscalYear);
  const [defaultLang, setDefaultLang] = useState(defaultSettings.defaultLang);

  // Notification Preferences State
  const [emailApprovals, setEmailApprovals] = useState(defaultSettings.emailApprovals);
  const [budgetAlerts, setBudgetAlerts] = useState(defaultSettings.budgetAlerts);
  const [activityOverdue, setActivityOverdue] = useState(defaultSettings.activityOverdue);
  const [weeklyDigest, setWeeklyDigest] = useState(defaultSettings.weeklyDigest);
  const [donorFundingAlerts, setDonorFundingAlerts] = useState(defaultSettings.donorFundingAlerts);
  const [disputeAlerts, setDisputeAlerts] = useState(defaultSettings.disputeAlerts);

  // Security & 2FA State
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(defaultSettings.twoFactorEnabled);
  const [savedPasswordHash, setSavedPasswordHash] = useState(defaultSettings.savedPasswordHash || "password123");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Feedback State
  const [isSaved, setIsSaved] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load saved settings from localStorage on initial render
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed: UserSettings = JSON.parse(raw);
        if (parsed.name) setName(parsed.name);
        if (parsed.email) setEmail(parsed.email);
        if (parsed.phone) setPhone(parsed.phone);
        if (parsed.designation) setDesignation(parsed.designation);
        if (parsed.avatarUrl !== undefined) setAvatarUrl(parsed.avatarUrl);
        if (parsed.organizationName) setOrganizationName(parsed.organizationName);
        if (parsed.fiscalYear) setFiscalYear(parsed.fiscalYear);
        if (parsed.defaultLang) setDefaultLang(parsed.defaultLang);
        if (parsed.emailApprovals !== undefined) setEmailApprovals(parsed.emailApprovals);
        if (parsed.budgetAlerts !== undefined) setBudgetAlerts(parsed.budgetAlerts);
        if (parsed.activityOverdue !== undefined) setActivityOverdue(parsed.activityOverdue);
        if (parsed.weeklyDigest !== undefined) setWeeklyDigest(parsed.weeklyDigest);
        if (parsed.donorFundingAlerts !== undefined) setDonorFundingAlerts(parsed.donorFundingAlerts);
        if (parsed.disputeAlerts !== undefined) setDisputeAlerts(parsed.disputeAlerts);
        if (parsed.twoFactorEnabled !== undefined) setTwoFactorEnabled(parsed.twoFactorEnabled);
        if (parsed.savedPasswordHash) setSavedPasswordHash(parsed.savedPasswordHash);
      }
    } catch (e) {
      console.error("Error reading saved settings", e);
    }
  }, []);

  // Save changes to localStorage with validation
  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage("Full Name cannot be empty.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    const payload: UserSettings = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      designation: designation.trim(),
      avatarUrl,
      organizationName: organizationName.trim(),
      fiscalYear,
      defaultLang: defaultLang.trim(),
      emailApprovals,
      budgetAlerts,
      activityOverdue,
      weeklyDigest,
      donorFundingAlerts,
      disputeAlerts,
      twoFactorEnabled,
      savedPasswordHash,
    };

    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(payload));
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3500);
    } catch (err) {
      setErrorMessage("Failed to save settings. Please try again.");
    }
  }

  // Handle avatar image selection
  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage("Profile picture must be under 2MB in size.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setAvatarUrl(result);

      // Persist avatar immediately
      try {
        const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
        const existing = raw ? JSON.parse(raw) : defaultSettings;
        existing.avatarUrl = result;
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(existing));
      } catch {}

      setToastMessage("Profile picture updated successfully.");
      setTimeout(() => setToastMessage(null), 3000);
    };
    reader.readAsDataURL(file);
  }

  // Remove profile picture
  function handleRemoveAvatar() {
    setAvatarUrl(null);
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      const existing = raw ? JSON.parse(raw) : defaultSettings;
      existing.avatarUrl = null;
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(existing));
    } catch {}

    setToastMessage("Profile picture removed. Reverted to initials.");
    setTimeout(() => setToastMessage(null), 3000);
  }

  // Toggle 2FA
  function handleToggle2FA() {
    const nextVal = !twoFactorEnabled;
    setTwoFactorEnabled(nextVal);

    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      const existing = raw ? JSON.parse(raw) : defaultSettings;
      existing.twoFactorEnabled = nextVal;
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(existing));
    } catch {}

    setToastMessage(
      nextVal
        ? "Two-Factor Authentication (2FA) enabled successfully."
        : "Two-Factor Authentication (2FA) disabled."
    );
    setTimeout(() => setToastMessage(null), 3000);
  }

  // Handle Password Update with Verification
  function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword.trim()) {
      setPasswordError("Please enter your current password.");
      return;
    }

    if (savedPasswordHash && currentPassword !== savedPasswordHash) {
      setPasswordError("Current password does not match our records.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }

    // Update password
    setSavedPasswordHash(newPassword);
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      const existing = raw ? JSON.parse(raw) : defaultSettings;
      existing.savedPasswordHash = newPassword;
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(existing));
    } catch {}

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordSuccess("Your account password has been updated successfully!");
    setTimeout(() => setPasswordSuccess(null), 4000);
  }

  return (
    <>
      <ManagerTopBar
        title="Settings"
        subtitle="Manage your profile information, preferences, and organization settings"
        showSearch={false}
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Save confirmation toast */}
        {isSaved && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-800 shadow-xs animate-in fade-in">
            <Check className="h-5 w-5 text-emerald-600 shrink-0" />
            Your settings have been saved and persisted successfully!
          </div>
        )}

        {/* Error notification banner */}
        {errorMessage && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm font-semibold text-rose-800 shadow-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-rose-500 hover:text-rose-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Settings Tabs Navigation */}
          <div className="flex flex-col gap-1 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs lg:col-span-1 h-fit">
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition cursor-pointer text-left ${
                activeTab === "profile"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <User className="h-4.5 w-4.5 shrink-0" />
              Profile Details
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("notifications")}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition cursor-pointer text-left ${
                activeTab === "notifications"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Bell className="h-4.5 w-4.5 shrink-0" />
              Alert Preferences
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("organization")}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition cursor-pointer text-left ${
                activeTab === "organization"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Building className="h-4.5 w-4.5 shrink-0" />
              Organization &amp; Fiscal
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("security")}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition cursor-pointer text-left ${
                activeTab === "security"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Shield className="h-4.5 w-4.5 shrink-0" />
              Security &amp; 2FA
            </button>
          </div>

          {/* Form Body */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-3">
            {/* TAB 1: Profile */}
            {activeTab === "profile" && (
              <form onSubmit={handleSave} className="flex flex-col gap-6">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-base font-bold text-slate-900">Personal &amp; Role Profile</h3>
                  <p className="text-xs text-slate-500">
                    Your profile details displayed across project approvals and activity reviews
                  </p>
                </div>

                {/* Profile Picture with Real Upload Feature */}
                <div className="flex items-center gap-4">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="relative group h-16 w-16 shrink-0 rounded-2xl overflow-hidden cursor-pointer shadow-sm border border-slate-200"
                  >
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={name}
                        className="h-full w-full object-cover group-hover:scale-105 transition"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-blue-600 text-2xl font-bold text-white">
                        {name.charAt(0) || "U"}
                      </span>
                    )}
                    <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                      <Camera className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <p className="text-sm font-bold text-slate-900">{name}</p>
                    <p className="text-xs text-slate-500">{designation}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Change Profile Picture
                      </button>
                      {avatarUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveAvatar}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Designation / Role Title
                    </label>
                    <input
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                {/* Organization Name is NOT editable here; managed in Organization tab */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                        Affiliated Organization
                      </span>
                      <p className="text-sm font-semibold text-slate-800 mt-0.5">{organizationName}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Managed centrally under the <strong>Organization &amp; Fiscal</strong> tab.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("organization")}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 cursor-pointer"
                    >
                      Manage in Organization Tab →
                    </button>
                  </div>
                </div>

                {/* Save Button */}
                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    Save Changes
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: Notifications */}
            {activeTab === "notifications" && (
              <form onSubmit={handleSave} className="flex flex-col gap-6">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-base font-bold text-slate-900">Notification Channels &amp; Triggers</h3>
                  <p className="text-xs text-slate-500">
                    Configure operational alerts, donor funding milestones, and activity reminders
                  </p>
                </div>

                <div className="flex flex-col gap-3.5">
                  {/* Item 3: Donor Funding Confirmation & Tranche Updates */}
                  <label className="flex items-start gap-3 rounded-xl border border-blue-200/70 bg-blue-50/30 p-4 hover:bg-blue-50/60 cursor-pointer transition">
                    <input
                      type="checkbox"
                      checked={donorFundingAlerts}
                      onChange={(e) => setDonorFundingAlerts(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-blue-600 rounded"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                        Donor Funding Confirmation &amp; Tranche Releases
                        <span className="rounded-md bg-blue-100 text-blue-800 px-2 py-0.5 text-[10px] font-bold">
                          Recommended
                        </span>
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Receive instant alerts when donor agencies confirm funding tranche releases, endorse milestone reports, or approve grant disbursements.
                      </p>
                    </div>
                  </label>

                  {/* Item 3b: Compliance Flags & Dispute Notifications */}
                  <label className="flex items-start gap-3 rounded-xl border border-amber-200/70 bg-amber-50/30 p-4 hover:bg-amber-50/60 cursor-pointer transition">
                    <input
                      type="checkbox"
                      checked={disputeAlerts}
                      onChange={(e) => setDisputeAlerts(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-blue-600 rounded"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 text-sm">
                        Donor Inquiries &amp; Audit Dispute Notifications
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Receive real-time notifications if an audited voucher is flagged, questioned by donors, or requires urgent clarification.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50 cursor-pointer transition">
                    <input
                      type="checkbox"
                      checked={emailApprovals}
                      onChange={(e) => setEmailApprovals(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-blue-600 rounded"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 text-sm">
                        Pending Field Review &amp; Activity Submissions
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Alerts when field staff submit actual beneficiary numbers, photo evidence, or attendance sheets in Activities.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50 cursor-pointer transition">
                    <input
                      type="checkbox"
                      checked={budgetAlerts}
                      onChange={(e) => setBudgetAlerts(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-blue-600 rounded"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 text-sm">
                        Budget Threshold Warnings (85%+)
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Receive automated alerts when a project line item or grant tranche exceeds 85% expenditure.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50 cursor-pointer transition">
                    <input
                      type="checkbox"
                      checked={activityOverdue}
                      onChange={(e) => setActivityOverdue(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-blue-600 rounded"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 text-sm">
                        Field Milestone Overdue Alerts
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Alert when an activity target passes its schedule deadline without complete verification.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50 cursor-pointer transition">
                    <input
                      type="checkbox"
                      checked={weeklyDigest}
                      onChange={(e) => setWeeklyDigest(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-blue-600 rounded"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 text-sm">
                        Weekly M&amp;E Digest Email
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Consolidated weekly summary of beneficiaries reached and ongoing grant balances.
                      </p>
                    </div>
                  </label>
                </div>

                {/* Save Button */}
                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    Save Preferences
                  </button>
                </div>
              </form>
            )}

            {/* TAB 3: Organization & Fiscal */}
            {activeTab === "organization" && (
              <form onSubmit={handleSave} className="flex flex-col gap-6">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-base font-bold text-slate-900">Fiscal Standards &amp; Localization</h3>
                  <p className="text-xs text-slate-500">
                    Configure institutional parameters and reporting cycles according to Nepal standards
                  </p>
                </div>

                {/* Editable Organization Name */}
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Organization Legal Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="e.g. Sakshya NGO Foundation Nepal"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    This official name appears on generated donor reports, audit logs, and project sheets.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Item 4: Fixed Currency (NPR) */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Operational Currency
                    </label>
                    <div className="mt-1 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800">
                      <span className="font-semibold">NPR (Nepalese Rupee - रु)</span>
                      <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase">
                        Fixed Base
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 mt-1 block">
                      Standardized for statutory SWC / Inland Revenue audit compliance in Nepal.
                    </span>
                  </div>

                  {/* Item 5: Fiscal Year Dropdown */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Fiscal Year Cycle <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={fiscalYear}
                      onChange={(e) => setFiscalYear(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                    >
                      <option value="2082/2083 B.S. (2025/2026 A.D.)">
                        2082/2083 B.S. (2025/2026 A.D.) — Current
                      </option>
                      <option value="2081/2082 B.S. (2024/2025 A.D.)">
                        2081/2082 B.S. (2024/2025 A.D.)
                      </option>
                      <option value="2080/2081 B.S. (2023/2024 A.D.)">
                        2080/2081 B.S. (2023/2024 A.D.)
                      </option>
                      <option value="2083/2084 B.S. (2026/2027 A.D.)">
                        2083/2084 B.S. (2026/2027 A.D.) — Upcoming
                      </option>
                    </select>
                    <span className="text-[11px] text-slate-400 mt-1 block">
                      Aligns milestone budgets and financial year-end reporting.
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Item 6: Fixed Timezone */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Default Timezone
                    </label>
                    <div className="mt-1 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800">
                      <span className="font-semibold">Asia/Kathmandu (UTC+05:45)</span>
                      <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase">
                        NPT Fixed
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 mt-1 block">
                      Enforced across audit timestamps and field submission deadlines.
                    </span>
                  </div>

                  {/* Language Format */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Language &amp; Template Format
                    </label>
                    <input
                      type="text"
                      value={defaultLang}
                      onChange={(e) => setDefaultLang(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                    <span className="text-[11px] text-slate-400 mt-1 block">
                      Default bilingual reporting layout for donor deliverables.
                    </span>
                  </div>
                </div>

                {/* Save Button */}
                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    Save Organization Settings
                  </button>
                </div>
              </form>
            )}

            {/* TAB 4: Security & 2FA */}
            {activeTab === "security" && (
              <div className="flex flex-col gap-6">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-base font-bold text-slate-900">Security Credentials &amp; Sessions</h3>
                  <p className="text-xs text-slate-500">
                    Manage login passwords, credential verification, and two-factor authentication
                  </p>
                </div>

                {/* Item 7: Dynamic 2FA Status with Enable/Disable Button */}
                <div className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-slate-900 text-sm">Two-Factor Authentication (2FA)</p>
                      {twoFactorEnabled ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          Enabled
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 border border-amber-200">
                          <AlertCircle className="h-3 w-3" />
                          Disabled
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {twoFactorEnabled
                        ? "Account is protected with time-based one-time password (TOTP) authenticator."
                        : "Two-factor protection is currently inactive. We strongly recommend enabling it."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggle2FA}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer shadow-2xs shrink-0 ${
                      twoFactorEnabled
                        ? "border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                        : "bg-emerald-600 text-white hover:bg-emerald-700"
                    }`}
                  >
                    {twoFactorEnabled ? "Disable 2FA" : "Enable 2FA"}
                  </button>
                </div>

                {/* Item 8 & Compulsory Fix 2: Password Update with Current + New + Confirm Password */}
                <form onSubmit={handlePasswordUpdate} className="flex flex-col gap-4 border-t border-slate-100 pt-4">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Update Password</h4>
                    <p className="text-xs text-slate-500">
                      Enter your current password and choose a secure replacement (minimum 8 characters).
                    </p>
                  </div>

                  {passwordSuccess && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                      <Check className="h-4 w-4 text-emerald-600" />
                      {passwordSuccess}
                    </div>
                  )}

                  {passwordError && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                      <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                      {passwordError}
                    </div>
                  )}

                  <div className="flex flex-col gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        Current Password <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter your current password"
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                          New Password <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="password"
                          required
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min. 8 characters"
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      {/* Confirm New Password */}
                      <div>
                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                          Confirm New Password <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 transition cursor-pointer"
                    >
                      <KeyRound className="h-4 w-4" />
                      Update Password
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
