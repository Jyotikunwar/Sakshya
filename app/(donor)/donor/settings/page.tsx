"use client";

import { useEffect, useId, useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/Donor/ui";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import {
  changeDonorPassword,
  getDonorSettings,
  updateDonorSettings,
} from "@/app/actions/donor/settings";

type FormState = {
  contactName: string;
  email: string;
  phone: string;
  organization: string;
  roleLabel: string;
  notifyConfirm: boolean;
  notifyDispute: boolean;
  notifyMonthly: boolean;
  notifyComplete: boolean;
};

const emptyState: FormState = {
  contactName: "",
  email: "",
  phone: "",
  organization: "",
  roleLabel: "Donor",
  notifyConfirm: true,
  notifyDispute: true,
  notifyMonthly: true,
  notifyComplete: true,
};

const notifyOptions: {
  key: keyof Pick<
    FormState,
    "notifyConfirm" | "notifyMonthly" | "notifyComplete" | "notifyDispute"
  >;
  title: string;
  text: string;
}[] = [
  {
    key: "notifyConfirm",
    title: "Funding waiting for my confirmation",
    text: "Notify me when an organization records funding from me.",
  },
  {
    key: "notifyDispute",
    title: "Disputed funding answered",
    text: "Notify me when an organization replies or updates a funding entry I disputed.",
  },
  {
    key: "notifyMonthly",
    title: "Monthly project summary",
    text: "Receive monthly summaries of progress and approved spending on my projects.",
  },
  {
    key: "notifyComplete",
    title: "Project completed",
    text: "Notify me when a project I fund is marked completed.",
  },
];

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition ${
        checked ? "bg-blue-600" : "bg-slate-300"
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

function Card({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          {icon}
        </span>
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

const inputCls = (bad: boolean) =>
  `w-full rounded-xl border px-3 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none transition focus:bg-white focus:ring-2 ${
    bad
      ? "border-rose-400 bg-rose-50/30 focus:ring-rose-100"
      : "border-slate-300 bg-slate-50/50 focus:border-blue-600 focus:ring-blue-100"
  }`;

export default function DonorSettingsPage() {
  const id = useId();

  const [form, setForm] = useState<FormState>(emptyState);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  const [errors, setErrors] = useState<{ contactName?: string; phone?: string }>({});
  const [toast, setToast] = useState<{
    type: "success" | "warn";
    title: string;
    message: string;
  } | null>(null);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwErrors, setPwErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});

  useEffect(() => {
    let active = true;
    getDonorSettings()
      .then((res) => {
        if (!active) return;
        if (res.ok) {
          setForm({
            contactName: res.data.profile.contactName,
            email: res.data.profile.email,
            phone: res.data.profile.phone,
            organization: res.data.profile.organization,
            roleLabel: res.data.profile.roleLabel,
            ...res.data.notifications,
          });
          setLoadError(null);
        } else {
          setLoadError(res.error);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load donor settings. Please refresh.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === "contactName" || key === "phone") {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  async function savePrefs() {
    const e: typeof errors = {};
    if (!form.contactName.trim()) e.contactName = "Contact name is required.";
    if (form.phone.trim() && !/^[+0-9][0-9\s\-()]{5,19}$/.test(form.phone.trim())) {
      e.phone = "Use digits, spaces or dashes, for example +977 9800000000.";
    }
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }

    setSaving(true);
    setToast(null);
    const res = await updateDonorSettings({
      contactName: form.contactName.trim(),
      phone: form.phone.trim(),
      organization: form.organization.trim(),
      notifyConfirm: form.notifyConfirm,
      notifyDispute: form.notifyDispute,
      notifyMonthly: form.notifyMonthly,
      notifyComplete: form.notifyComplete,
    });
    setSaving(false);

    if (!res.ok) {
      setToast({
        type: "warn",
        title: "Could not save settings",
        message: res.error,
      });
      return;
    }

    setForm((prev) => ({
      ...prev,
      contactName: res.data.contactName,
      organization: res.data.organization,
    }));
    setToast({
      type: "success",
      title: "Settings saved",
      message: "Your profile details and notification preferences have been saved.",
    });
  }

  async function handleChangePassword() {
    const e: typeof pwErrors = {};
    if (!current) e.current = "Enter your current password.";
    if (next.length < 10) e.next = "Use at least 10 characters.";
    else if (next === current) e.next = "The new password must be different from the current one.";
    if (confirm !== next) e.confirm = "The two new passwords do not match.";
    if (Object.keys(e).length > 0) {
      setPwErrors(e);
      return;
    }

    setPwErrors({});
    setChangingPw(true);
    setToast(null);

    const res = await changeDonorPassword({
      currentPassword: current,
      newPassword: next,
      confirmPassword: confirm,
    });
    setChangingPw(false);

    if (!res.ok) {
      setToast({
        type: "warn",
        title: "Password change failed",
        message: res.error,
      });
      return;
    }

    setCurrent("");
    setNext("");
    setConfirm("");
    setToast({
      type: "success",
      title: "Password updated",
      message: "Your password has been updated for your account.",
    });
  }

  if (loading) {
    return (
      <>
        <PageHeader
          title="Settings"
          subtitle="Your contact details, notifications and password."
          showSearch={false}
        />
        <PortalPageSkeleton />
      </>
    );
  }

  if (loadError) {
    return (
      <>
        <PageHeader
          title="Settings"
          subtitle="Your contact details, notifications and password."
          showSearch={false}
        />
        <main className="p-6 sm:p-8">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-medium text-rose-700">
            {loadError}
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Your contact details, notifications and password."
        userName={form.contactName || undefined}
        organizationName={form.organization || undefined}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {toast && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-sm ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${
                  toast.type === "success" ? "bg-emerald-600" : "bg-amber-600"
                }`}
              >
                {toast.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertCircle className="h-4 w-4" />
                )}
              </span>
              <div>
                <h4 className="text-sm font-bold">{toast.title}</h4>
                <p className="mt-0.5 text-xs opacity-90">{toast.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="cursor-pointer rounded-lg p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Profile */}
        <Card title="Profile" subtitle="Your signed-in donor account details." icon={<User className="h-5 w-5" />}>
          <dl className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[10px] font-semibold uppercase text-slate-400">Organization / Affiliation</dt>
              <dd className="font-bold text-slate-900">{form.organization || "Individual / Not specified"}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-slate-400">Role</dt>
              <dd className="font-bold text-slate-900">{form.roleLabel}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-slate-400">Login email</dt>
              <dd className="truncate font-bold text-slate-900">{form.email}</dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-name`} className="text-xs font-bold text-slate-800">
                Contact name <span className="text-rose-600">*</span>
              </label>
              <input
                id={`${id}-name`}
                value={form.contactName}
                onChange={(e) => setField("contactName", e.target.value)}
                className={inputCls(!!errors.contactName)}
              />
              {errors.contactName && (
                <p className="flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                  <AlertCircle className="h-3 w-3" />
                  {errors.contactName}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-org`} className="text-xs font-bold text-slate-800">
                Organization name
              </label>
              <input
                id={`${id}-org`}
                value={form.organization}
                onChange={(e) => setField("organization", e.target.value)}
                placeholder="Optional foundation or donor org"
                className={inputCls(false)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-phone`} className="text-xs font-bold text-slate-800">
                Phone
              </label>
              <input
                id={`${id}-phone`}
                value={form.phone}
                onChange={(e) => setField("phone", e.target.value)}
                placeholder="+977 98..."
                className={inputCls(!!errors.phone)}
              />
              {errors.phone && (
                <p className="flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                  <AlertCircle className="h-3 w-3" />
                  {errors.phone}
                </p>
              )}
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            The login email is locked to your account to protect account ownership.
          </p>
        </Card>

        {/* Notifications */}
        <Card
          title="Notifications"
          subtitle="Choose which updates you want to receive."
          icon={<Bell className="h-5 w-5" />}
        >
          <ul className="divide-y divide-slate-100">
            {notifyOptions.map((o) => (
              <li key={o.key} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="text-xs font-bold text-slate-900">{o.title}</p>
                  <p className="text-[11px] text-slate-500">{o.text}</p>
                </div>
                <Switch checked={form[o.key]} onChange={(v) => setField(o.key, v)} label={o.title} />
              </li>
            ))}
          </ul>
        </Card>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={savePrefs}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>

        {/* Password */}
        <Card
          title="Change password"
          subtitle="Use a strong password you do not use anywhere else."
          icon={<KeyRound className="h-5 w-5" />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-cur`} className="text-xs font-bold text-slate-800">
                Current password
              </label>
              <input
                id={`${id}-cur`}
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                className={inputCls(!!pwErrors.current)}
              />
              {pwErrors.current && <p className="text-[11px] font-semibold text-rose-600">{pwErrors.current}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-new`} className="text-xs font-bold text-slate-800">
                New password
              </label>
              <input
                id={`${id}-new`}
                type="password"
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                className={inputCls(!!pwErrors.next)}
              />
              {pwErrors.next && <p className="text-[11px] font-semibold text-rose-600">{pwErrors.next}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-conf`} className="text-xs font-bold text-slate-800">
                Repeat new password
              </label>
              <input
                id={`${id}-conf`}
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={inputCls(!!pwErrors.confirm)}
              />
              {pwErrors.confirm && <p className="text-[11px] font-semibold text-rose-600">{pwErrors.confirm}</p>}
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={changingPw}
              onClick={handleChangePassword}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {changingPw && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {changingPw ? "Updating..." : "Change password"}
            </button>
          </div>
        </Card>

        {/* Visibility */}
        <Card
          title="What you can and cannot see"
          subtitle="Donor accounts are view only."
          icon={<ShieldCheck className="h-5 w-5" />}
        >
          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
              <p className="font-bold text-emerald-900">You can see</p>
              <ul className="mt-1.5 list-inside list-disc space-y-1 text-emerald-900/90">
                <li>Projects your funding supports</li>
                <li>Approved spending and confirmed funding</li>
                <li>Approved results and cost per result</li>
                <li>Titles, dates and places of approved evidence</li>
              </ul>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="font-bold text-slate-900">You cannot see</p>
              <ul className="mt-1.5 list-inside list-disc space-y-1 text-slate-700">
                <li>Names or details of beneficiaries</li>
                <li>Individual member contributions</li>
                <li>Expenses that are pending, rejected or withdrawn</li>
                <li>Other organizations&apos; data</li>
              </ul>
            </div>
          </div>
        </Card>
      </main>
    </>
  );
}
