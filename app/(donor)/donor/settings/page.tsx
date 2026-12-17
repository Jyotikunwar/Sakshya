"use client";

import { useEffect, useId, useState } from "react";
import { AlertCircle, Bell, CheckCircle2, Eye, KeyRound, ShieldCheck, User, X } from "lucide-react";
import { DONOR } from "@/lib/donor-sample";
import { PageHeader } from "@/components/Donor/ui";

type Prefs = {
  contactName: string;
  phone: string;
  notifyConfirm: boolean;
  notifyMonthly: boolean;
  notifyComplete: boolean;
  notifyDispute: boolean;
};

const STORAGE_KEY = "sakshya-donor-settings";

const defaults: Prefs = {
  contactName: DONOR.contactName,
  phone: DONOR.phone,
  notifyConfirm: true,
  notifyMonthly: true,
  notifyComplete: true,
  notifyDispute: true,
};

const notifyOptions: { key: keyof Pick<Prefs, "notifyConfirm" | "notifyMonthly" | "notifyComplete" | "notifyDispute">; title: string; text: string }[] = [
  { key: "notifyConfirm", title: "Funding waiting for my confirmation", text: "Email me when an organization records funding from me." },
  { key: "notifyDispute", title: "Disputed funding answered", text: "Email me when an organization replies to a funding entry I disputed." },
  { key: "notifyMonthly", title: "Monthly project summary", text: "A short monthly email with progress and spending of my projects." },
  { key: "notifyComplete", title: "Project completed", text: "Email me when a project I fund is marked completed." },
];

function loadPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      contactName: typeof parsed.contactName === "string" ? parsed.contactName : defaults.contactName,
      phone: typeof parsed.phone === "string" ? parsed.phone : defaults.phone,
      notifyConfirm: typeof parsed.notifyConfirm === "boolean" ? parsed.notifyConfirm : defaults.notifyConfirm,
      notifyMonthly: typeof parsed.notifyMonthly === "boolean" ? parsed.notifyMonthly : defaults.notifyMonthly,
      notifyComplete: typeof parsed.notifyComplete === "boolean" ? parsed.notifyComplete : defaults.notifyComplete,
      notifyDispute: typeof parsed.notifyDispute === "boolean" ? parsed.notifyDispute : defaults.notifyDispute,
    };
  } catch {
    return defaults;
  }
}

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

  const [prefs, setPrefs] = useState<Prefs>(defaults);
  const [errors, setErrors] = useState<{ contactName?: string; phone?: string }>({});
  const [toast, setToast] = useState<{ type: "success" | "warn"; title: string; message: string } | null>(null);

  // Password form (checked here only, never stored)
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwErrors, setPwErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});

  // Load saved choices once the page is in the browser
  useEffect(() => {
    const id = requestAnimationFrame(() => setPrefs(loadPrefs()));
    return () => cancelAnimationFrame(id);
  }, []);

  function setField<K extends keyof Prefs>(key: K, value: Prefs[K]) {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    if (key === "contactName" || key === "phone") {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  function savePrefs() {
    const e: typeof errors = {};
    if (!prefs.contactName.trim()) e.contactName = "Contact name is required.";
    if (prefs.phone.trim() && !/^[+0-9][0-9\s-]{6,19}$/.test(prefs.phone.trim())) {
      e.phone = "Use digits, spaces or dashes, for example +977 1-5551234.";
    }
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    const clean: Prefs = { ...prefs, contactName: prefs.contactName.trim(), phone: prefs.phone.trim() };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      setPrefs(clean);
      setToast({
        type: "success",
        title: "Settings saved",
        message: "Your choices are saved in this browser. Emails will be sent once email sending is connected.",
      });
    } catch {
      setToast({
        type: "warn",
        title: "Could not save",
        message: "This browser did not allow saving. Your choices stay on screen until you leave the page.",
      });
    }
  }

  function changePassword() {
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
    setCurrent("");
    setNext("");
    setConfirm("");
    setToast({
      type: "warn",
      title: "Password rules passed, but nothing was changed",
      message: "Changing the password works once login is connected. Your password was not stored or sent anywhere.",
    });
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Your contact details, notifications and password." />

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
                <CheckCircle2 className="h-4 w-4" />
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
        <Card title="Profile" subtitle="Who is using this donor account." icon={<User className="h-5 w-5" />}>
          <dl className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[10px] font-semibold uppercase text-slate-400">Organization</dt>
              <dd className="font-bold text-slate-900">{DONOR.organization}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-slate-400">Role</dt>
              <dd className="font-bold text-slate-900">{DONOR.role}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-slate-400">Login email</dt>
              <dd className="truncate font-bold text-slate-900">{DONOR.email}</dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-name`} className="text-xs font-bold text-slate-800">
                Contact name <span className="text-rose-600">*</span>
              </label>
              <input
                id={`${id}-name`}
                value={prefs.contactName}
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
              <label htmlFor={`${id}-phone`} className="text-xs font-bold text-slate-800">
                Phone
              </label>
              <input
                id={`${id}-phone`}
                value={prefs.phone}
                onChange={(e) => setField("phone", e.target.value)}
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
            The login email can only be changed by the Sakshya team, so that nobody can take over an account by mistake.
          </p>
        </Card>

        {/* Notifications */}
        <Card
          title="Notifications"
          subtitle="Choose which emails you want to receive."
          icon={<Bell className="h-5 w-5" />}
        >
          <ul className="divide-y divide-slate-100">
            {notifyOptions.map((o) => (
              <li key={o.key} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="text-xs font-bold text-slate-900">{o.title}</p>
                  <p className="text-[11px] text-slate-500">{o.text}</p>
                </div>
                <Switch checked={prefs[o.key]} onChange={(v) => setField(o.key, v)} label={o.title} />
              </li>
            ))}
          </ul>
        </Card>

        {/* Display */}
        <Card title="Language and dates" subtitle="Coming soon." icon={<Eye className="h-5 w-5" />}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-lang`} className="text-xs font-bold text-slate-800">
                Language
              </label>
              <select id={`${id}-lang`} disabled defaultValue="en" className={`${inputCls(false)} cursor-not-allowed opacity-60`}>
                <option value="en">English</option>
                <option value="ne">Nepali (coming soon)</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-date`} className="text-xs font-bold text-slate-800">
                Date format
              </label>
              <select id={`${id}-date`} disabled defaultValue="AD" className={`${inputCls(false)} cursor-not-allowed opacity-60`}>
                <option value="AD">AD (English calendar)</option>
                <option value="BS">BS (Bikram Sambat, coming soon)</option>
              </select>
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={savePrefs}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
          >
            Save settings
          </button>
        </div>

        {/* Password */}
        <Card title="Change password" subtitle="Use a password you do not use anywhere else." icon={<KeyRound className="h-5 w-5" />}>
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
              onClick={changePassword}
              className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
            >
              Change password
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