"use client";

import { useState } from "react";
import {
  Building2,
  TrendingUp,
  CheckCircle2,
  Activity,
  Download,
  FileSpreadsheet,
  Printer,
  Users,
  X,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";

// Sample numbers. The real values will come from the database later.
const monthly = [
  { label: "Dec 2025", short: "Dec", count: 4 },
  { label: "Jan 2026", short: "Jan", count: 6 },
  { label: "Feb 2026", short: "Feb", count: 5 },
  { label: "Mar 2026", short: "Mar", count: 8 },
  { label: "Apr 2026", short: "Apr", count: 7 },
  { label: "May 2026", short: "May", count: 9 },
  { label: "Jun 2026", short: "Jun", count: 10 },
  { label: "Jul 2026", short: "Jul", count: 8 },
  { label: "Aug 2026", short: "Aug", count: 12 },
  { label: "Sep 2026", short: "Sep", count: 11 },
  { label: "Oct 2026", short: "Oct", count: 14 },
  { label: "Nov 2026", short: "Nov", count: 14 },
];

const statusCounts = { approved: 85, pending: 19, suspended: 4, rejected: 11 };

const provinces = [
  { name: "Koshi", count: 14 },
  { name: "Madhesh", count: 9 },
  { name: "Bagmati", count: 47 },
  { name: "Gandaki", count: 12 },
  { name: "Lumbini", count: 13 },
  { name: "Karnali", count: 6 },
  { name: "Sudurpashchim", count: 7 },
];

const plans = { free: 73, paid: 12 }; // approved organizations
const orgTypes = { ngo: 96, ingo: 12 }; // registered organizations
const activeIn30Days = 62; // approved organizations

const usersByRole = [
  { role: "Project Manager", count: 85, bar: "from-blue-600 to-blue-400" },
  { role: "Finance Officer", count: 60, bar: "from-amber-500 to-amber-300" },
  { role: "Field Staff", count: 255, bar: "from-teal-600 to-teal-400" },
  { role: "Donor", count: 50, bar: "from-purple-600 to-purple-400" },
];

const ranges = [
  { key: 3, label: "Last 3 months" },
  { key: 6, label: "Last 6 months" },
  { key: 12, label: "Last 12 months" },
];

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function csvCell(value: string | number) {
  let s = String(value);
  // Stop spreadsheet formulas from running if a value starts with these characters.
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const text = rows.map((r) => r.map(csvCell).join(",")).join("\n");
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function SummaryCard({
  label,
  value,
  note,
  icon,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
          {value}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">{note}</p>
      </div>
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}
      >
        {icon}
      </span>
    </div>
  );
}

function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      <p className="mb-4 text-xs text-slate-400">{subtitle}</p>
      {children}
    </section>
  );
}

function BarRow({
  label,
  value,
  max,
  bar,
}: {
  label: string;
  value: number;
  max: number;
  bar: string;
}) {
  return (
    <li>
      <div className="mb-1 flex justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-bold text-slate-900">{value}</span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-slate-100">
        <div
          className={`h-2.5 rounded-full bg-gradient-to-r ${bar}`}
          style={{ width: `${max ? (value / max) * 100 : 0}%` }}
        />
      </div>
    </li>
  );
}

export default function ReportsAnalyticsPage() {
  const [range, setRange] = useState<number>(6);
  const [toast, setToast] = useState<string | null>(null);

  // Derived numbers
  const { approved, pending, suspended, rejected } = statusCounts;
  const registered = approved + pending + suspended;
  const decided = approved + suspended + rejected;
  const approvalRate = pct(approved + suspended, decided);
  const activeRate = pct(activeIn30Days, approved);
  const paidRate = pct(plans.paid, approved);

  const shownMonths = monthly.slice(-range);
  const newRegistrations = shownMonths.reduce((sum, m) => sum + m.count, 0);
  const maxMonth = Math.max(1, ...shownMonths.map((m) => m.count));
  const maxProvince = Math.max(1, ...provinces.map((p) => p.count));
  const maxRole = Math.max(1, ...usersByRole.map((r) => r.count));
  const totalUsers = usersByRole.reduce((sum, r) => sum + r.count, 0);

  // Donut chart (CSS conic-gradient)
  const statusSlices = [
    { label: "Approved", value: approved, color: "#059669" },
    { label: "Pending", value: pending, color: "#f59e0b" },
    { label: "Suspended", value: suspended, color: "#e11d48" },
    { label: "Rejected", value: rejected, color: "#94a3b8" },
  ];
  const statusTotal = statusSlices.reduce((sum, s) => sum + s.value, 0);
  let running = 0;
  const gradient = statusSlices
    .map((s) => {
      const start = (running / statusTotal) * 100;
      running += s.value;
      const end = (running / statusTotal) * 100;
      return `${s.color} ${start}% ${end}%`;
    })
    .join(", ");

  function notify(message: string) {
    setToast(message);
  }

  function downloadSummary() {
    downloadCsv("sakshya-platform-summary.csv", [
      ["Metric", "Value"],
      ["Registered organizations", registered],
      ["Approved", approved],
      ["Pending", pending],
      ["Suspended", suspended],
      ["Rejected", rejected],
      ["Approval rate (%)", approvalRate],
      ["Active in last 30 days", activeIn30Days],
      ["Active rate (%)", activeRate],
      ["Free plan", plans.free],
      ["Paid plan", plans.paid],
      ["NGOs", orgTypes.ngo],
      ["INGOs", orgTypes.ingo],
      ...usersByRole.map((r) => [`Users: ${r.role}`, r.count]),
    ]);
    notify("Platform summary downloaded (sakshya-platform-summary.csv).");
  }

  function downloadMonthly() {
    downloadCsv("sakshya-registrations-by-month.csv", [
      ["Month", "New registrations"],
      ...shownMonths.map((m) => [m.label, m.count]),
    ]);
    notify(`Registrations for the last ${range} months downloaded.`);
  }

  function downloadProvinces() {
    downloadCsv("sakshya-organizations-by-province.csv", [
      ["Province", "Organizations"],
      ...provinces.map((p) => [p.name, p.count]),
    ]);
    notify("Organizations by province downloaded.");
  }

  const reports = [
    {
      title: "Platform summary",
      description: "Status, rates, plans, organization types and users by role.",
      action: downloadSummary,
    },
    {
      title: "Registrations by month",
      description: `New organizations per month for the last ${range} months.`,
      action: downloadMonthly,
    },
    {
      title: "Organizations by province",
      description: "Number of registered organizations in each province.",
      action: downloadProvinces,
    },
  ];

  return (
    <>
      <AdminTopBar
        title="Reports & Analytics"
        subtitle="Platform-level numbers only"
        showSearch={false}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Download toast */}
        {toast && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 shadow-sm animate-in fade-in slide-in-from-top-2">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <p className="pt-1 text-sm font-semibold">{toast}</p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="cursor-pointer rounded-lg p-1 hover:bg-black/5"
              aria-label="Dismiss toast"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              Platform Analytics
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Counts and rates across all organizations. No organization's project, expense or beneficiary data is included.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100/80 p-1">
              {ranges.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRange(r.key)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    range === r.key
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Registered organizations"
            value={String(registered)}
            note="Approved, pending and suspended"
            icon={<Building2 className="h-5 w-5" />}
            tone="bg-blue-100 text-blue-700"
          />
          <SummaryCard
            label={`New in last ${range} months`}
            value={String(newRegistrations)}
            note="New registrations"
            icon={<TrendingUp className="h-5 w-5" />}
            tone="bg-indigo-100 text-indigo-700"
          />
          <SummaryCard
            label="Approval rate"
            value={`${approvalRate}%`}
            note="Of decided applications"
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            label="Active rate"
            value={`${activeRate}%`}
            note="Approved organizations active in 30 days"
            icon={<Activity className="h-5 w-5" />}
            tone="bg-teal-100 text-teal-700"
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Panel
            title="New registrations"
            subtitle={`Organizations that joined in the last ${range} months`}
          >
            <div className="flex h-52 items-end gap-2">
              {shownMonths.map((m) => (
                <div
                  key={m.label}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                  title={`${m.label}: ${m.count}`}
                >
                  <span className="text-[11px] font-bold text-slate-700">{m.count}</span>
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-blue-700 to-blue-400 transition-all"
                    style={{ height: `${Math.max(4, (m.count / maxMonth) * 75)}%` }}
                  />
                  <span className="text-[11px] text-slate-500">{m.short}</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Applications by status" subtitle="All organizations ever registered">
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <div
                className="relative h-40 w-40 shrink-0 rounded-full"
                style={{ background: `conic-gradient(${gradient})` }}
                role="img"
                aria-label="Donut chart of applications by status"
              >
                <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-2xl font-bold text-slate-900">{statusTotal}</span>
                  <span className="text-[11px] text-slate-400">applications</span>
                </div>
              </div>

              <ul className="flex w-full flex-col gap-2.5 text-xs">
                {statusSlices.map((s) => (
                  <li key={s.label} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 font-medium text-slate-700">
                      <span
                        className="h-3 w-3 rounded-sm"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.label}
                    </span>
                    <span className="font-bold text-slate-900">
                      {s.value}{" "}
                      <span className="font-medium text-slate-400">
                        ({pct(s.value, statusTotal)}%)
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Panel>

          <Panel
            title="Organizations by province"
            subtitle="Approved, pending and suspended"
          >
            <ul className="flex flex-col gap-3">
              {provinces.map((p) => (
                <BarRow
                  key={p.name}
                  label={p.name}
                  value={p.count}
                  max={maxProvince}
                  bar="from-blue-700 to-blue-400"
                />
              ))}
            </ul>
          </Panel>

          <Panel title="Users by role" subtitle={`${totalUsers} users across all organizations`}>
            <ul className="flex flex-col gap-3">
              {usersByRole.map((r) => (
                <BarRow
                  key={r.role}
                  label={r.role}
                  value={r.count}
                  max={maxRole}
                  bar={r.bar}
                />
              ))}
            </ul>
          </Panel>

          <Panel title="Plans" subtitle="Approved organizations">
            <div className="flex gap-4">
              <div className="flex-1 rounded-xl bg-slate-50 p-4 text-center">
                <p className="text-3xl font-bold text-slate-900">{plans.free}</p>
                <p className="text-xs text-slate-500">Free</p>
              </div>
              <div className="flex-1 rounded-xl bg-blue-50 p-4 text-center">
                <p className="text-3xl font-bold text-blue-700">{plans.paid}</p>
                <p className="text-xs text-slate-500">Paid</p>
              </div>
            </div>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-2.5 rounded-full bg-gradient-to-r from-blue-700 to-blue-400"
                style={{ width: `${paidRate}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              <strong className="text-slate-900">{paidRate}%</strong> of approved organizations are on a paid plan.
            </p>
          </Panel>

          <Panel title="Organization types" subtitle="All registered organizations">
            <div className="flex gap-4">
              <div className="flex-1 rounded-xl bg-blue-50 p-4 text-center">
                <p className="text-3xl font-bold text-blue-700">{orgTypes.ngo}</p>
                <p className="text-xs text-slate-500">NGO</p>
              </div>
              <div className="flex-1 rounded-xl bg-purple-50 p-4 text-center">
                <p className="text-3xl font-bold text-purple-700">{orgTypes.ingo}</p>
                <p className="text-xs text-slate-500">INGO</p>
              </div>
            </div>
            <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-2.5 bg-blue-600"
                style={{ width: `${pct(orgTypes.ngo, orgTypes.ngo + orgTypes.ingo)}%` }}
              />
              <div className="h-2.5 flex-1 bg-purple-600" />
            </div>
          </Panel>
        </div>

        {/* Downloadable reports */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Download reports</h3>
              <p className="text-xs text-slate-400">
                CSV files that open in Excel or Google Sheets.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {reports.map((r) => (
              <div
                key={r.title}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                    <FileSpreadsheet className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{r.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{r.description}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={r.action}
                  className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download CSV
                </button>
              </div>
            ))}
          </div>
        </section>

        <p className="text-xs text-slate-400">
          Approval rate = (approved + suspended) divided by (approved + suspended + rejected). Pending applications are not counted as decided. Active rate = approved organizations active in the last 30 days divided by all approved organizations. Numbers shown here are sample data.
        </p>
      </main>
    </>
  );
}