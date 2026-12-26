"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";
import StatCard from "@/components/StatCard";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import {
  getAdminUsersData,
  toggleAdminUserStatus,
  type AdminPlatformUserItem,
} from "@/app/actions/admin/platform";

const PAGE_SIZE = 12;

const roleBadgeStyle: Record<AdminPlatformUserItem["role"], string> = {
  "Super Admin": "border-slate-300 bg-slate-100 text-slate-800",
  "Project Manager": "border-blue-200 bg-blue-50 text-blue-700",
  "Finance Officer": "border-emerald-200 bg-emerald-50 text-emerald-700",
  "Field Staff": "border-amber-200 bg-amber-50 text-amber-800",
  Donor: "border-violet-200 bg-violet-50 text-violet-700",
};

const statusBadgeStyle: Record<AdminPlatformUserItem["status"], string> = {
  Active: "border-emerald-200 bg-emerald-50 text-emerald-700",
  "Pending Activation": "border-amber-200 bg-amber-50 text-amber-700",
  Inactive: "border-slate-200 bg-slate-100 text-slate-600",
};

function fmtDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminPlatformUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [orgFilter, setOrgFilter] = useState<string>("All");
  const [page, setPage] = useState(1);

  const [modalUser, setModalUser] = useState<{
    user: AdminPlatformUserItem;
    activate: boolean;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getAdminUsersData()
      .then((rows) => {
        if (!active) return;
        setUsers(rows);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load users.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const organizations = useMemo(() => {
    const names = Array.from(new Set(users.map((u) => u.organization))).sort();
    return ["All", ...names];
  }, [users]);

  const roleCounts = useMemo(() => {
    const roles: AdminPlatformUserItem["role"][] = [
      "Super Admin",
      "Project Manager",
      "Finance Officer",
      "Field Staff",
      "Donor",
    ];
    return roles.map((role) => ({
      role,
      count: users.filter((u) => u.role === role).length,
    }));
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "All" && u.role !== roleFilter) return false;
      if (statusFilter !== "All" && u.status !== statusFilter) return false;
      if (orgFilter !== "All" && u.organization !== orgFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.organization.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [users, query, roleFilter, statusFilter, orgFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeCount = users.filter((u) => u.status === "Active").length;
  const pendingCount = users.filter((u) => u.status === "Pending Activation").length;
  const inactiveCount = users.filter((u) => u.status === "Inactive").length;
  const maxRoleCount = Math.max(1, ...roleCounts.map((r) => r.count));

  async function handleConfirmToggle() {
    if (!modalUser) return;
    setSubmitting(true);
    setModalError(null);
    const res = await toggleAdminUserStatus(modalUser.user.id, modalUser.activate, reason);
    setSubmitting(false);
    if (!res.ok) {
      setModalError(res.error);
      return;
    }
    setUsers(res.data);
    setToast(
      `${modalUser.user.name} has been ${modalUser.activate ? "activated" : "deactivated"}.`
    );
    setModalUser(null);
    setReason("");
  }

  return (
    <>
      <AdminTopBar
        title="Platform Users"
        subtitle="Manage account status across organizations and roles"
        showSearch
        searchPlaceholder="Search by name, email, role, or organization..."
        onSearch={(v) => {
          setQuery(v);
          setPage(1);
        }}
      />

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        {toast && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 hover:bg-black/5 cursor-pointer"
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

        {loading ? (
          <PortalPageSkeleton />
        ) : (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total Users"
                value={String(users.length)}
                subtitle="Registered across platform"
                icon={<Users className="h-5 w-5" />}
                tone="slate"
              />
              <StatCard
                label="Active Accounts"
                value={String(activeCount)}
                subtitle={users.length ? `${Math.round((activeCount / users.length) * 100)}% active` : "0%"}
                icon={<UserCheck className="h-5 w-5" />}
                tone="emerald"
              />
              <StatCard
                label="Pending Activation"
                value={String(pendingCount)}
                subtitle="Email verification or setup"
                icon={<ShieldAlert className="h-5 w-5" />}
                tone="amber"
              />
              <StatCard
                label="Deactivated"
                value={String(inactiveCount)}
                subtitle="Paused or suspended access"
                icon={<UserX className="h-5 w-5" />}
                tone="slate"
              />
            </section>

            {/* Role distribution */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">Role Distribution</h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {roleCounts.map((item) => (
                  <div key={item.role} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{item.role}</span>
                      <span className="font-bold text-slate-900">{item.count}</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-slate-900 transition-all"
                        style={{ width: `${Math.round((item.count / maxRoleCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Filter controls */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search name, email, or organization..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                <select
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
                >
                  <option value="All">All Roles</option>
                  <option value="Super Admin">Super Admin</option>
                  <option value="Project Manager">Project Manager</option>
                  <option value="Finance Officer">Finance Officer</option>
                  <option value="Field Staff">Field Staff</option>
                  <option value="Donor">Donor</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
                >
                  <option value="All">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Pending Activation">Pending Activation</option>
                  <option value="Inactive">Inactive</option>
                </select>

                <select
                  value={orgFilter}
                  onChange={(e) => {
                    setOrgFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600 max-w-[220px]"
                >
                  {organizations.map((org) => (
                    <option key={org} value={org}>
                      {org === "All" ? "All Organizations" : org}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pr-4">User</th>
                      <th className="py-2.5 pr-4">Role</th>
                      <th className="py-2.5 pr-4">Organization</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4">Joined</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pageItems.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-slate-900 text-xs font-bold text-white">
                              {u.name.charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <div className="font-semibold text-slate-900">
                                {u.name}{" "}
                                {u.isSelf && (
                                  <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                              roleBadgeStyle[u.role]
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-700">{u.organization}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              statusBadgeStyle[u.status]
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-500">{fmtDate(u.joined)}</td>
                        <td className="py-3 text-right">
                          {u.isSelf ? (
                            <span className="text-xs text-slate-400">Current Admin</span>
                          ) : u.status === "Inactive" ? (
                            <button
                              type="button"
                              onClick={() => {
                                setModalUser({ user: u, activate: true });
                                setReason("");
                                setModalError(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Activate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setModalUser({ user: u, activate: false });
                                setReason("");
                                setModalError(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              Deactivate
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filtered.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">
                  No users match the selected filters.
                </p>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <span>
                    Showing {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} users
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <span>
                      Page {safePage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {modalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {modalUser.activate ? "Activate" : "Deactivate"} {modalUser.user.name}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {modalUser.user.email} · {modalUser.user.role} ({modalUser.user.organization})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalUser(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Audit Note (Optional)
              </label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  modalUser.activate
                    ? "Reason for re-activating account..."
                    : "Reason for deactivating account..."
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
              />
              {modalError && <p className="mt-1.5 text-xs font-medium text-rose-600">{modalError}</p>}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalUser(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmToggle}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer ${
                  modalUser.activate
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {submitting
                  ? "Saving..."
                  : modalUser.activate
                  ? "Confirm Activate"
                  : "Confirm Deactivate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
