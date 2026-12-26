"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Ban,
  Building2,
  CheckCircle2,
  Folder,
  LayoutGrid,
  MapPin,
  Search,
  Table as TableIcon,
  Users,
  X,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import {
  getAdminOrganizationsData,
  reactivateOrganizationByAdmin,
  suspendOrganizationByAdmin,
  type AdminOrgListItem,
} from "@/app/actions/admin/platform";

type OrgStatus = AdminOrgListItem["status"];
type FilterKey = "all" | OrgStatus;

const statusStyle: Record<OrgStatus, string> = {
  approved: "bg-emerald-50 text-emerald-700 border border-emerald-200/70",
  pending: "bg-amber-50 text-amber-800 border border-amber-200/70",
  suspended: "bg-rose-50 text-rose-700 border border-rose-200/70",
  rejected: "bg-slate-100 text-slate-600 border border-slate-200/70",
};

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState<AdminOrgListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  const [suspendTarget, setSuspendTarget] = useState<AdminOrgListItem | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [reactivateTarget, setReactivateTarget] = useState<AdminOrgListItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    getAdminOrganizationsData()
      .then((rows) => {
        if (!active) return;
        setOrgs(rows);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load organizations.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const counts = {
    all: orgs.length,
    approved: orgs.filter((o) => o.status === "approved").length,
    pending: orgs.filter((o) => o.status === "pending").length,
    suspended: orgs.filter((o) => o.status === "suspended").length,
    rejected: orgs.filter((o) => o.status === "rejected").length,
  };

  const q = query.trim().toLowerCase();
  const shown = orgs.filter((o) => {
    if (filter !== "all" && o.status !== filter) return false;
    if (!q) return true;
    return (
      o.name.toLowerCase().includes(q) ||
      o.reg.toLowerCase().includes(q) ||
      o.province.toLowerCase().includes(q) ||
      o.district.toLowerCase().includes(q) ||
      o.type.toLowerCase().includes(q) ||
      o.email.toLowerCase().includes(q)
    );
  });

  async function handleConfirmSuspend() {
    if (!suspendTarget) return;
    if (suspendReason.trim().length < 3) {
      setActionError("Please enter a suspension reason (minimum 3 characters).");
      return;
    }
    setSubmitting(true);
    setActionError(null);
    const res = await suspendOrganizationByAdmin(suspendTarget.id, suspendReason);
    setSubmitting(false);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setOrgs(res.data);
    setToast({ type: "success", text: `${suspendTarget.name} suspended and organization access paused.` });
    setSuspendTarget(null);
    setSuspendReason("");
  }

  async function handleConfirmReactivate() {
    if (!reactivateTarget) return;
    setSubmitting(true);
    setActionError(null);
    const res = await reactivateOrganizationByAdmin(reactivateTarget.id);
    setSubmitting(false);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setOrgs(res.data);
    setToast({ type: "success", text: `${reactivateTarget.name} reactivated.` });
    setReactivateTarget(null);
  }

  const filterChips: { key: FilterKey; label: string }[] = [
    { key: "all", label: "All" },
    { key: "approved", label: "Approved" },
    { key: "pending", label: "Pending" },
    { key: "suspended", label: "Suspended" },
    { key: "rejected", label: "Rejected" },
  ];

  return (
    <>
      <AdminTopBar
        title="Organizations"
        subtitle="NGOs and INGOs registered on SAKSHYA"
        showSearch
        searchPlaceholder="Search organization, reg. no., or district..."
        onSearch={setQuery}
        organizations={orgs.map((o) => ({
          id: o.id,
          name: o.name,
          reg: o.reg,
          province: o.province,
          status: o.status === "suspended" ? "pending" : o.status === "rejected" ? "pending" : o.status,
          projects: o.projects,
          users: o.users,
        }))}
      />

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        {toast && (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 hover:bg-black/5 cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {loadError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {loadError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {filterChips.map((chip) => {
              const active = filter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setFilter(chip.key)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {chip.label} ({counts[chip.key]})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-60 sm:flex-none">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-3.5 w-3.5" />
              </span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter current list..."
                className="w-full rounded-lg border border-slate-200/90 bg-white py-1.5 pl-8 pr-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  viewMode === "table"
                    ? "bg-white text-slate-900 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                aria-label="Table View"
              >
                <TableIcon className="h-3.5 w-3.5" />
                Table
              </button>

              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-white text-slate-900 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                aria-label="Grid View"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Grid
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <PortalPageSkeleton />
        ) : viewMode === "table" ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                    <th className="py-2.5 pr-4">Organization</th>
                    <th className="py-2.5 pr-4">Reg. no.</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Location</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Projects</th>
                    <th className="py-2.5 pr-4">Users</th>
                    <th className="py-2.5 pr-4">Joined</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shown.map((o) => (
                    <tr key={o.id} className="transition hover:bg-slate-50/70">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-slate-900 text-xs font-bold text-white shadow-xs">
                            {o.name.charAt(0).toUpperCase()}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">{o.name}</div>
                            <div className="text-xs text-slate-500">{o.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-slate-700 font-semibold text-xs sm:text-sm">{o.reg}</td>
                      <td className="py-3 pr-4">
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {o.type}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-700 text-xs sm:text-sm">
                        {o.district !== "—" ? `${o.district}, ${o.province}` : o.province}
                      </td>
                      <td className="py-3 pr-4">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${statusStyle[o.status]}`}>
                          {o.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-700 font-medium">{o.projects}</td>
                      <td className="py-3 pr-4 text-slate-700 font-medium">{o.users}</td>
                      <td className="py-3 pr-4 text-slate-500 text-xs">{o.joined}</td>
                      <td className="py-3 text-right">
                        {o.status === "approved" && (
                          <button
                            type="button"
                            onClick={() => {
                              setSuspendTarget(o);
                              setSuspendReason("");
                              setActionError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Ban className="h-3 w-3" />
                            Suspend
                          </button>
                        )}
                        {o.status === "suspended" && (
                          <button
                            type="button"
                            onClick={() => {
                              setReactivateTarget(o);
                              setActionError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Reactivate
                          </button>
                        )}
                        {o.status === "pending" && (
                          <Link
                            href="/admin/pending"
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                          >
                            Review
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        )}
                        {o.status === "rejected" && (
                          <span className="text-xs text-slate-400" title={o.rejectionNote}>
                            Rejected
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {shown.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-500">No organizations match your search.</p>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((o) => (
              <div
                key={o.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-slate-900 text-sm font-bold text-white shadow-xs">
                        {o.name.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <h3 className="font-semibold text-slate-900 leading-snug">{o.name}</h3>
                        <span className="text-xs text-slate-500">{o.reg}</span>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize shrink-0 ${statusStyle[o.status]}`}
                    >
                      {o.status}
                    </span>
                  </div>

                  <div className="space-y-2.5 py-2.5 text-xs text-slate-600 border-y border-slate-100 my-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        Location
                      </span>
                      <span className="font-semibold text-slate-800">
                        {o.district !== "—" ? `${o.district}, ${o.province}` : o.province}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        Organization Type
                      </span>
                      <span className="font-semibold text-slate-800">{o.type}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Folder className="h-3.5 w-3.5 text-slate-400" />
                        Projects
                      </span>
                      <span className="font-semibold text-slate-800">{o.projects}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        Users
                      </span>
                      <span className="font-semibold text-slate-800">{o.users}</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400">Joined on {o.joined}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end">
                  {o.status === "approved" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSuspendTarget(o);
                        setSuspendReason("");
                        setActionError(null);
                      }}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Suspend Organization
                    </button>
                  )}
                  {o.status === "suspended" && (
                    <button
                      type="button"
                      onClick={() => {
                        setReactivateTarget(o);
                        setActionError(null);
                      }}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Reactivate Organization
                    </button>
                  )}
                  {o.status === "pending" && (
                    <Link
                      href="/admin/pending"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2 text-xs font-semibold text-white transition hover:bg-amber-600"
                    >
                      Review Registration
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  {o.status === "rejected" && (
                    <span className="w-full text-center text-xs text-slate-400 py-1">
                      Rejected{o.rejectionNote ? ` · ${o.rejectionNote}` : ""}
                    </span>
                  )}
                </div>
              </div>
            ))}

            {shown.length === 0 && (
              <div className="col-span-full rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-sm text-slate-500">
                <Building2 className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                No organizations match your search or filter.
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-slate-400">
          Admins oversee organization verification, account counts, and compliance status. Internal NGO financial ledgers and beneficiary records remain isolated.
        </p>
      </main>

      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Suspend {suspendTarget.name}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  All staff, finance, and manager accounts under {suspendTarget.reg} will be temporarily suspended.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Suspension reason <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={3}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="State compliance or verification reason..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
              />
              {actionError && <p className="mt-1.5 text-xs font-medium text-rose-600">{actionError}</p>}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSuspend}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Suspending..." : "Confirm Suspend"}
              </button>
            </div>
          </div>
        </div>
      )}

      {reactivateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Reactivate {reactivateTarget.name}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  This restores approved status and re-enables non-donor member logins for {reactivateTarget.reg}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReactivateTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {actionError && <p className="mt-3 text-xs font-medium text-rose-600">{actionError}</p>}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReactivateTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmReactivate}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Reactivating..." : "Confirm Reactivate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
