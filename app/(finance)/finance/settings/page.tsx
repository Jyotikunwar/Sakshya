
"use client";

import { useState } from "react";
import {
  UserRound,
  ShieldCheck,
  Bell,
  Building2,
  Camera,
  Save,
  Lock,
  Mail,
  Phone,
  Briefcase,
  CheckCircle2,
} from "lucide-react";

export default function FinanceManagerSettingsPage() {
  const [notifications, setNotifications] = useState({
    expenseUpdates: true,
    sharedCostUpdates: true,
    fundingUpdates: true,
    budgetAlerts: true,
    overspendingAlerts: true,
    reportReminders: true,
    monthlySummary: false,
  });

  const [profile, setProfile] = useState({
    fullName: "Sita Sharma",
    email: "sita.sharma@sakshya.org",
    phone: "+977 9800000000",
    department: "Finance Department",
    bio: "Finance Manager responsible for monitoring organizational financial activities.",
  });

  const [password, setPassword] = useState({
    current: "",
    new: "",
    confirm: "",
  });

  const toggleNotification = (key: keyof typeof notifications) => {
    setNotifications((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const notificationItems = [
    {
      key: "expenseUpdates" as const,
      title: "Expense Approval Updates",
      description: "Get notified when expenses are approved or rejected.",
    },
    {
      key: "sharedCostUpdates" as const,
      title: "Shared Cost Updates",
      description: "Receive updates about shared cost allocations and approvals.",
    },
    {
      key: "fundingUpdates" as const,
      title: "Funding Confirmation",
      description: "Know when donors confirm or dispute funding.",
    },
    {
      key: "budgetAlerts" as const,
      title: "Budget Threshold Alerts",
      description: "Get alerts when project budgets approach their limits.",
    },
    {
      key: "overspendingAlerts" as const,
      title: "Overspending Alerts",
      description: "Receive alerts when approved expenses exceed the budget.",
    },
    {
      key: "reportReminders" as const,
      title: "Financial Report Reminders",
      description: "Get reminders for monthly and quarterly financial reports.",
    },
    {
      key: "monthlySummary" as const,
      title: "Monthly Financial Summary",
      description: "Receive a monthly overview of organizational finances.",
    },
  ];

  const handlePasswordUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (password.new !== password.confirm) {
      alert("New password and confirm password do not match.");
      return;
    }

    if (password.new.length < 8) {
      alert("Password must be at least 8 characters long.");
      return;
    }

    alert("Password validation successful. Connect your password update API here.");
    setPassword({ current: "", new: "", confirm: "" });
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-7">

        {/* Header */}
        <div>
          <p className="text-sm font-medium text-blue-600">
            Finance Manager / Settings
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Settings
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage your profile, account security, notifications and organization access.
          </p>
        </div>

        {/* Profile Overview */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-xl font-bold text-blue-700">
            SS
          </div>

          <div className="flex-1">
            <h2 className="text-lg font-bold text-slate-900">
              {profile.fullName}
            </h2>
            <p className="text-sm text-slate-500">
              Finance Manager
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 font-medium text-green-700">
                <CheckCircle2 size={13} /> Active Account
              </span>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 font-medium text-blue-700">
                Finance Department
              </span>
            </div>
          </div>

          <button
            type="button"
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Camera size={16} />
            Change Photo
          </button>
        </div>

        {/* Personal Profile */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-start gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <UserRound size={21} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Personal Profile</h2>
              <p className="mt-1 text-sm text-slate-500">
                Update your personal and contact information.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Full Name
              </label>
              <input
                value={profile.fullName}
                onChange={(e) =>
                  setProfile({ ...profile, fullName: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                <Mail size={15} /> Email Address
              </label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) =>
                  setProfile({ ...profile, email: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                <Phone size={15} /> Contact Number
              </label>
              <input
                value={profile.phone}
                onChange={(e) =>
                  setProfile({ ...profile, phone: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                <Briefcase size={15} /> Department
              </label>
              <input
                value={profile.department}
                onChange={(e) =>
                  setProfile({ ...profile, department: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Professional Bio
              </label>
              <textarea
                rows={3}
                value={profile.bio}
                onChange={(e) =>
                  setProfile({ ...profile, bio: e.target.value })
                }
                className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => alert("Connect profile update API here.")}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Save size={16} /> Save Changes
            </button>
          </div>
        </section>

        {/* Security & Password */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-start gap-3">
            <div className="rounded-xl bg-purple-50 p-3 text-purple-600">
              <ShieldCheck size={21} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">
                Security & Password
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Keep your account secure by updating your password.
              </p>
            </div>
          </div>

          <form onSubmit={handlePasswordUpdate} className="space-y-5">
            {[
              { label: "Current Password", key: "current" as const },
              { label: "New Password", key: "new" as const },
              { label: "Confirm New Password", key: "confirm" as const },
            ].map((field) => (
              <div key={field.key}>
                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Lock size={15} /> {field.label}
                </label>
                <input
                  type="password"
                  required
                  value={password[field.key]}
                  onChange={(e) =>
                    setPassword({
                      ...password,
                      [field.key]: e.target.value,
                    })
                  }
                  placeholder={`Enter ${field.label.toLowerCase()}`}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 md:max-w-xl"
                />
              </div>
            ))}

            <p className="text-xs text-slate-500">
              Password must contain at least 8 characters.
            </p>

            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Lock size={16} /> Update Password
            </button>
          </form>
        </section>

        {/* Notification Preferences */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-start gap-3">
            <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
              <Bell size={21} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">
                Notification Preferences
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Choose which financial updates you want to receive.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {notificationItems.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-800">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={notifications[item.key]}
                  aria-label={item.title}
                  onClick={() => toggleNotification(item.key)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    notifications[item.key]
                      ? "bg-blue-600"
                      : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition ${
                      notifications[item.key]
                        ? "left-6"
                        : "left-1"
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => alert("Connect notification preferences API here.")}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Save size={16} /> Save Preferences
            </button>
          </div>
        </section>

        {/* Organization & Access */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-start gap-3">
            <div className="rounded-xl bg-green-50 p-3 text-green-600">
              <Building2 size={21} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">
                Organization & Access
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                View your organization details and assigned access.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { label: "Organization Name", value: "SAKSHYA NGO" },
              { label: "Organization ID", value: "ORG-001" },
              { label: "Assigned Role", value: "Finance Manager" },
              { label: "Access Level", value: "Financial Management" },
              { label: "Assigned Projects", value: "All Organization Projects" },
              { label: "Account Status", value: "Active" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-slate-50 p-4"
              >
                <p className="text-xs font-medium text-slate-500">
                  {item.label}
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-5 text-xs text-slate-500">
            Role, access permissions and project assignments are managed by the administrator.
          </p>
        </section>

        <p className="pb-4 text-center text-xs text-slate-400">
          SAKSHYA Finance Manager Portal · Account Settings
        </p>
      </div>
    </div>
  );
}
