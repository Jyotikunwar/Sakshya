"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  Search,
  X,
  XCircle,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";
import StatCard from "@/components/StatCard";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import {
  getAdminActivityLogData,
  type AdminAuditEntryItem,
} from "@/app/actions/admin/platform";

const statusStyle: Record<AdminAuditEntryItem["status"], string> = {
  Success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Warning: "border-amber-200 bg-amber-50 text-amber-800",
  Failed: "border-rose-200 bg-rose-50 text-rose-700",
};

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
        .join(",")
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function AdminActivityLogPage() {
  const [logs, setLogs] = useState<AdminAuditEntryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"All" | AdminAuditEntryItem["status"]>("All");
  const [selectedLog, setSelectedLog] = useState<AdminAuditEntryItem | null>(null);

  useEffect(() => {
    let active = true;
    getAdminActivityLogData()
      .then((rows) => {
        if (!active) return;
        setLogs(rows);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load activity log.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const list = Array.from(new Set(logs.map((l) => l.category))).sort();
    return ["All", ...list];
  }, [logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (categoryFilter !== "All" && log.category !== categoryFilter) return false;
      if (statusFilter !== "All" && log.status !== statusFilter) return false;
      if (!q) return true;
      return (
        log.title.toLowerCase().includes(q) ||
        log.description.toLowerCase().includes(q) ||
        log.actor.toLowerCase().includes(q) ||
        log.organization.toLowerCase().includes(q) ||
        log.category.toLowerCase().includes(q)
      );
    });
  }, [logs, query, categoryFilter, statusFilter]);

  const successCount = logs.filter((l) => l.status === "Success").length;
  const warningCount = logs.filter((l) => l.status === "Warning").length;
  const failedCount = logs.filter((l) => l.status === "Failed").length;

  function handleExportCsv() {
    downloadCsv("sakshya-admin-audit-log.csv", [
      ["Date", "Time", "Event", "Category", "Actor", "Actor Role", "Organization", "Status", "Details"],
      ...filtered.map((l) => [
        l.date,
        l.time,
        l.title,
        l.category,
        l.actor,
        l.actorRole,
        l.organization,
        l.status,
        l.description,
      ]),
    ]);
  }

  return (
    <>
      <AdminTopBar
        title="Platform Activity Log"
        subtitle="Audit trail of verification, account, funding, expense, and progress events"
        showSearch
        searchPlaceholder="Search action, actor, or organization..."
        onSearch={setQuery}
      />

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        {loadError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {loadError}
          </div>
        )}

        {loading ? (
          <PortalPageSkeleton />
        ) : (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Recorded Events"
                value={String(logs.length)}
                subtitle="Latest audit trail entries"
                icon={<Activity className="h-5 w-5" />}
                tone="slate"
              />
              <StatCard
                label="Completed / Approved"
                value={String(successCount)}
                subtitle="Verified actions"
                icon={<CheckCircle2 className="h-5 w-5" />}
                tone="emerald"
              />
              <StatCard
                label="Warnings / Returned"
                value={String(warningCount)}
                subtitle="Suspensions or revisions"
                icon={<AlertTriangle className="h-5 w-5" />}
                tone="amber"
              />
              <StatCard
                label="Rejected / Failed"
                value={String(failedCount)}
                subtitle="Denied or declined items"
                icon={<XCircle className="h-5 w-5" />}
                tone="rose"
              />
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Filter audit log entries..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c === "All" ? "All Categories" : c}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as "All" | AdminAuditEntryItem["status"])
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Success">Success</option>
                    <option value="Warning">Warning</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pr-4">Timestamp</th>
                      <th className="py-2.5 pr-4">Event</th>
                      <th className="py-2.5 pr-4">Actor</th>
                      <th className="py-2.5 pr-4">Organization</th>
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 whitespace-nowrap text-xs text-slate-500">
                          <div className="font-medium text-slate-800">{log.date}</div>
                          <div>{log.time}</div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-slate-900">{log.title}</div>
                          <div className="max-w-md truncate text-xs text-slate-500">
                            {log.description}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-medium text-slate-800">{log.actor}</div>
                          <div className="text-slate-500">{log.actorRole}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-700">
                          <div>{log.organization}</div>
                          {log.organizationReg !== "—" && (
                            <div className="text-slate-400">{log.organizationReg}</div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {log.category}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              statusStyle[log.status]
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedLog(log)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filtered.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">
                  No audit events match your search or filters.
                </p>
              )}
            </section>
          </>
        )}
      </main>

      {/* Human-readable Audit Event Detail Modal (never raw JSON) */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span
                  className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    statusStyle[selectedLog.status]
                  }`}
                >
                  {selectedLog.status}
                </span>
                <h2 className="mt-2 text-base font-bold text-slate-900">{selectedLog.title}</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedLog.date} at {selectedLog.time} · {selectedLog.category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                <div>
                  <span className="text-slate-400">Performed By</span>
                  <p className="mt-0.5 font-semibold text-slate-900">{selectedLog.actor}</p>
                  <p className="text-slate-500">{selectedLog.actorRole}</p>
                </div>
                <div>
                  <span className="text-slate-400">Organization</span>
                  <p className="mt-0.5 font-semibold text-slate-900">{selectedLog.organization}</p>
                  <p className="text-slate-500">{selectedLog.organizationReg}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Event Summary
                </p>
                <p className="mt-1 text-sm text-slate-800">{selectedLog.description}</p>
              </div>

              {selectedLog.summaryRows.length > 0 && (
                <div className="rounded-xl border border-slate-200/80 divide-y divide-slate-100">
                  {selectedLog.summaryRows.map((row) => (
                    <div
                      key={`${row.label}-${row.value}`}
                      className="flex items-center justify-between gap-4 px-3.5 py-2"
                    >
                      <span className="font-medium text-slate-500">{row.label}</span>
                      <span className="font-semibold text-slate-900 text-right">{row.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
