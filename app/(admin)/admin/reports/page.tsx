"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Download,
  FolderKanban,
  Printer,
  TrendingUp,
  Users,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";
import StatCard from "@/components/StatCard";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import {
  getAdminReportsData,
  type AdminReportsData,
} from "@/app/actions/admin/platform";

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminReportsPage() {
  const [data, setData] = useState<AdminReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [range, setRange] = useState<3 | 6 | 12>(6);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getAdminReportsData()
      .then((res) => {
        if (!active) return;
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load platform analytics.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const monthly = data?.monthly ?? [];
  const shownMonths = monthly.slice(-range);
  const maxMonth = Math.max(1, ...shownMonths.map((m) => m.count));

  const statusCounts = data?.statusCounts ?? {
    approved: 0,
    pending: 0,
    suspended: 0,
    rejected: 0,
  };
  const statusTotal =
    statusCounts.approved + statusCounts.pending + statusCounts.suspended + statusCounts.rejected;

  const statusSlices = [
    { label: "Approved", value: statusCounts.approved, color: "#059669" },
    { label: "Pending", value: statusCounts.pending, color: "#f59e0b" },
    { label: "Suspended", value: statusCounts.suspended, color: "#e11d48" },
    { label: "Rejected", value: statusCounts.rejected, color: "#94a3b8" },
  ];

  let gradient = "#e2e8f0 0% 100%";
  if (statusTotal > 0) {
    let running = 0;
    gradient = statusSlices
      .map((s) => {
        const start = (running / statusTotal) * 100;
        running += s.value;
        const end = (running / statusTotal) * 100;
        return `${s.color} ${start}% ${end}%`;
      })
      .join(", ");
  }

  const provinces = data?.provinces ?? [];
  const maxProvince = Math.max(1, ...provinces.map((p) => p.count));
  const usersByRole = data?.usersByRole ?? [];
  const maxRole = Math.max(1, ...usersByRole.map((r) => r.count));
  const orgTypes = data?.orgTypes ?? [];
  const maxOrgType = Math.max(1, ...orgTypes.map((o) => o.count));

  function exportSummary() {
    if (!data) return;
    downloadCsv("sakshya-platform-summary.csv", [
      ["Metric", "Value"],
      ["Total Organizations", data.totalOrganizations],
      ["Approved", statusCounts.approved],
      ["Pending", statusCounts.pending],
      ["Suspended", statusCounts.suspended],
      ["Rejected", statusCounts.rejected],
      ["Organizations with Activity (30d)", data.activeIn30Days],
      ["Total Users", data.totalUsers],
      ["Total Projects", data.totalProjects],
      ...usersByRole.map((r) => [`Users (${r.role})`, r.count]),
      ...orgTypes.map((t) => [`Type (${t.label})`, t.count]),
    ]);
    setToast("Platform summary exported (sakshya-platform-summary.csv).");
  }

  function exportMonthly() {
    downloadCsv("sakshya-registrations-by-month.csv", [
      ["Month", "New Organizations"],
      ...shownMonths.map((m) => [m.label, m.count]),
    ]);
    setToast(`Monthly registrations exported (${range} months).`);
  }

  function exportProvinces() {
    downloadCsv("sakshya-organizations-by-province.csv", [
      ["Province", "Organizations"],
      ...provinces.map((p) => [p.name, p.count]),
    ]);
    setToast("Province distribution exported (sakshya-organizations-by-province.csv).");
  }

  return (
    <>
      <div className="print:hidden">
        <AdminTopBar
          title="Reports & Analytics"
          subtitle="Live organization onboarding, user distribution, and project volume"
        />
      </div>

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        {toast && (
          <div className="print:hidden rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {toast}
          </div>
        )}

        {loadError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {loadError}
          </div>
        )}

        {loading || !data ? (
          <PortalPageSkeleton />
        ) : (
          <>
            {/* Export & print toolbar */}
            <div className="print:hidden flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Growth Window:
                </span>
                {([3, 6, 12] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      range === r
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {r} Months
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={exportSummary}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Summary CSV
                </button>
                <button
                  type="button"
                  onClick={exportMonthly}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Monthly CSV
                </button>
                <button
                  type="button"
                  onClick={exportProvinces}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Province CSV
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / PDF
                </button>
              </div>
            </div>

            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Organizations"
                value={String(data.totalOrganizations)}
                subtitle={`${statusCounts.pending} pending review`}
                icon={<Building2 className="h-5 w-5" />}
                tone="slate"
              />
              <StatCard
                label="Approved Organizations"
                value={String(statusCounts.approved)}
                subtitle={`${pct(statusCounts.approved, data.totalOrganizations)}% of total`}
                icon={<CheckCircle2 className="h-5 w-5" />}
                tone="emerald"
              />
              <StatCard
                label="Platform Users"
                value={String(data.totalUsers)}
                subtitle={`${data.activeIn30Days} orgs active in 30d`}
                icon={<Users className="h-5 w-5" />}
                tone="blue"
              />
              <StatCard
                label="Platform Projects"
                value={String(data.totalProjects)}
                subtitle="Across approved organizations"
                icon={<FolderKanban className="h-5 w-5" />}
                tone="amber"
              />
            </section>

            {/* Monthly Registrations + Status Breakdown */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <section className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Organization Registrations ({range} Months)
                    </h2>
                    <p className="text-xs text-slate-500">
                      New organizations onboarded per month
                    </p>
                  </div>
                  <TrendingUp className="h-5 w-5 text-slate-400" />
                </div>

                <div className="mt-6 flex h-52 items-end gap-2 sm:gap-3">
                  {shownMonths.map((m) => (
                    <div key={m.label} className="flex flex-1 flex-col items-center gap-2">
                      <span className="text-xs font-bold text-slate-800">{m.count}</span>
                      <div className="flex h-36 w-full items-end justify-center rounded-lg bg-slate-50 p-1">
                        <div
                          className="w-full max-w-[36px] rounded-md bg-slate-900 transition-all"
                          style={{
                            height: `${m.count > 0 ? Math.max(10, Math.round((m.count / maxMonth) * 100)) : 4}%`,
                            opacity: m.count > 0 ? 1 : 0.2,
                          }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">{m.short}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">Verification Status</h2>
                <p className="text-xs text-slate-500">Current distribution across organizations</p>

                <div className="my-6 flex justify-center">
                  <div
                    className="relative flex h-36 w-36 items-center justify-center rounded-full"
                    style={{ background: `conic-gradient(${gradient})` }}
                  >
                    <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white text-center">
                      <span className="text-xl font-bold text-slate-900">{statusTotal}</span>
                      <span className="text-[10px] font-medium text-slate-500">Total Orgs</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  {statusSlices.map((s) => (
                    <div key={s.label} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.label}
                      </span>
                      <span className="font-bold text-slate-900">
                        {s.value} ({pct(s.value, statusTotal)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Province, Role & Type distributions */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">By Province</h2>
                {provinces.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">No province records yet.</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {provinces.map((p) => (
                      <li key={p.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">{p.name}</span>
                          <span className="font-bold text-slate-900">{p.count}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${Math.round((p.count / maxProvince) * 100)}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">Users by Role</h2>
                {usersByRole.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">No user accounts yet.</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {usersByRole.map((r) => (
                      <li key={r.role} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">{r.role}</span>
                          <span className="font-bold text-slate-900">{r.count}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${Math.round((r.count / maxRole) * 100)}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">Organization Types & Projects</h2>
                <ul className="mt-4 space-y-3">
                  {orgTypes.map((t) => (
                    <li key={t.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{t.label}</span>
                        <span className="font-bold text-slate-900">{t.count}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{ width: `${Math.round((t.count / maxOrgType) * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>

                {data.projectsByStatus.length > 0 && (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Projects by Status
                    </h3>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {data.projectsByStatus.map((ps) => (
                        <span
                          key={ps.status}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                        >
                          {ps.status}: {ps.count}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </>
  );
}
