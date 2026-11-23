"use client";

import { useState } from "react";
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
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<"profile" | "notifications" | "organization" | "security">("profile");

  // Profile Form State
  const [name, setName] = useState("Sita Sharma");
  const [email, setEmail] = useState("sita.sharma@sakshya.org.np");
  const [phone, setPhone] = useState("+977 9851023456");
  const [designation, setDesignation] = useState("Senior Project Manager & M&E Lead");
  const [organization, setOrganization] = useState("Sakshya NGO Foundation Nepal");

  // Notification Preferences State
  const [emailApprovals, setEmailApprovals] = useState(true);
  const [budgetAlerts, setBudgetAlerts] = useState(true);
  const [activityOverdue, setActivityOverdue] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);

  // Localization / Org Settings State
  const [currency, setCurrency] = useState("NPR (Nepalese Rupee)");
  const [fiscalYear, setFiscalYear] = useState("2082/2083 B.S. (2025/2026 A.D.)");
  const [timezone, setTimezone] = useState("Asia/Kathmandu (UTC+05:45)");
  const [defaultLang, setDefaultLang] = useState("English (with Nepali report templates)");

  // Saved confirmation banner
  const [isSaved, setIsSaved] = useState(false);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaved(true);
    setTimeout(() => {
      setIsSaved(false);
    }, 3000);
  }

  return (
    <>
      <ManagerTopBar
        title="Account & Workspace Settings"
        subtitle="Manage your profile information, notification alerts, currency preferences, and security credentials"
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Save confirmation toast */}
        {isSaved && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-800 shadow-xs">
            <Check className="h-5 w-5 text-emerald-600" />
            Your settings have been saved and applied successfully!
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
              Organization & Fiscal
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
              Security & 2FA
            </button>
          </div>

          {/* Form Body */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-3">
            <form onSubmit={handleSave} className="flex flex-col gap-6">
              {/* TAB 1: Profile */}
              {activeTab === "profile" && (
                <div className="flex flex-col gap-5">
                  <div className="border-b border-slate-100 pb-4">
                    <h3 className="text-base font-bold text-slate-900">Personal & Role Profile</h3>
                    <p className="text-xs text-slate-500">Your profile details displayed across project approvals</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white shadow-sm">
                      {name.charAt(0)}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{name}</p>
                      <p className="text-xs text-slate-500">{designation}</p>
                      <button
                        type="button"
                        onClick={() => alert("Change avatar dialog...")}
                        className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        Change Profile Picture
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        Designation / Title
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
                        Email Address
                      </label>
                      <input
                        type="email"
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

                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Affiliated Organization
                    </label>
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: Notifications */}
              {activeTab === "notifications" && (
                <div className="flex flex-col gap-5">
                  <div className="border-b border-slate-100 pb-4">
                    <h3 className="text-base font-bold text-slate-900">Notification Channels & Triggers</h3>
                    <p className="text-xs text-slate-500">Configure how and when you receive operational alerts</p>
                  </div>

                  <div className="flex flex-col gap-4">
                    <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={emailApprovals}
                        onChange={(e) => setEmailApprovals(e.target.checked)}
                        className="mt-1 h-4 w-4 accent-blue-600 rounded"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 text-sm">
                          Pending Approval Requests
                        </span>
                        <p className="text-xs text-slate-500">
                          Receive immediate notification when staff submit an expense, budget change, or activity report.
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50 cursor-pointer">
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
                        <p className="text-xs text-slate-500">
                          Receive automated alerts when a project line item or grant tranche exceeds 85% expenditure.
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50 cursor-pointer">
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
                        <p className="text-xs text-slate-500">
                          Alert when an activity target passes its schedule deadline without complete verification.
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={weeklyDigest}
                        onChange={(e) => setWeeklyDigest(e.target.checked)}
                        className="mt-1 h-4 w-4 accent-blue-600 rounded"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 text-sm">
                          Weekly M&E Digest Email
                        </span>
                        <p className="text-xs text-slate-500">
                          Consolidated weekly PDF summary of beneficiaries reached and ongoing grant balances.
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 3: Organization & Fiscal */}
              {activeTab === "organization" && (
                <div className="flex flex-col gap-5">
                  <div className="border-b border-slate-100 pb-4">
                    <h3 className="text-base font-bold text-slate-900">Fiscal Standards & Localization</h3>
                    <p className="text-xs text-slate-500">Configure reporting parameters according to Nepal standards</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        Operational Currency
                      </label>
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
                      >
                        <option value="NPR (Nepalese Rupee)">NPR (Nepalese Rupee)</option>
                        <option value="USD (US Dollar)">USD (US Dollar)</option>
                        <option value="EUR (Euro)">EUR (Euro)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        Fiscal Year Cycle
                      </label>
                      <input
                        type="text"
                        value={fiscalYear}
                        onChange={(e) => setFiscalYear(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        Default Timezone
                      </label>
                      <input
                        type="text"
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        Language & Template Format
                      </label>
                      <input
                        type="text"
                        value={defaultLang}
                        onChange={(e) => setDefaultLang(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: Security */}
              {activeTab === "security" && (
                <div className="flex flex-col gap-5">
                  <div className="border-b border-slate-100 pb-4">
                    <h3 className="text-base font-bold text-slate-900">Security Credentials & Sessions</h3>
                    <p className="text-xs text-slate-500">Manage login passwords and two-factor authentication</p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">Two-Factor Authentication (2FA)</p>
                      <p className="text-xs text-slate-500">Protect account with authenticator app (TOTP)</p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                      Enabled
                    </span>
                  </div>

                  <div className="flex flex-col gap-3">
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Update Password
                    </label>
                    <input
                      type="password"
                      placeholder="Current password"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                    <input
                      type="password"
                      placeholder="New password (min. 8 characters)"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              )}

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
          </div>
        </div>
      </main>
    </>
  );
}
