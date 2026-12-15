"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Building2,
  LayoutGrid,
  Table as TableIcon,
  Search,
  Ban,
  CheckCircle2,
  ArrowRight,
  MapPin,
  Users,
  Folder,
  ShieldCheck,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";

type Status = "approved" | "pending" | "suspended";

type Org = {
  id: string;
  name: string;
  reg: string;
  province: string;
  status: Status;
  projects: number;
  users: number;
  plan: "Free" | "Paid";
  joined: string;
};

const initialOrgs: Org[] = [
  { id: "o1", name: "Rural Support", reg: "NGO-0912", province: "Bagmati", status: "approved", projects: 6, users: 14, plan: "Paid", joined: "12 Mar 2026" },
  { id: "o2", name: "Himal Education Trust", reg: "NGO-0934", province: "Gandaki", status: "approved", projects: 5, users: 12, plan: "Paid", joined: "02 Apr 2026" },
  { id: "o3", name: "Women Health Nepal", reg: "NGO-0958", province: "Koshi", status: "approved", projects: 3, users: 7, plan: "Free", joined: "20 May 2026" },
  { id: "o4", name: "Rural Health Nepal", reg: "NGO-0971", province: "Lumbini", status: "suspended", projects: 2, users: 4, plan: "Free", joined: "11 Jun 2026" },
  { id: "o5", name: "Health for All Nepal", reg: "NGO-1024", province: "Bagmati", status: "pending", projects: 0, users: 1, plan: "Free", joined: "18 Nov 2026" },
  { id: "o6", name: "Education Nepal", reg: "NGO-1031", province: "Madhesh", status: "pending", projects: 0, users: 1, plan: "Free", joined: "17 Nov 2026" },
  { id: "o7", name: "Karnali Youth Club", reg: "NGO-0990", province: "Karnali", status: "approved", projects: 2, users: 5, plan: "Free", joined: "05 Aug 2026" },
  { id: "o8", name: "Far West Water Trust", reg: "NGO-1003", province: "Sudurpashchim", status: "approved", projects: 4, users: 9, plan: "Paid", joined: "29 Aug 2026" },
];

const statusStyle: Record<Status, string> = {
  approved: "bg-emerald-50 text-emerald-700 border border-emerald-200/60",
  pending: "bg-amber-50 text-amber-700 border border-amber-200/60",
  suspended: "bg-rose-50 text-rose-700 border border-rose-200/60",
};

const filters: { key: "all" | Status; label: string }[] = [
  { key: "all", label: "All" },
  { key: "approved", label: "Approved" },
  { key: "pending", label: "Pending" },
  { key: "suspended", label: "Suspended" },
];

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState<Org[]>(initialOrgs);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | Status>("all");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  const q = query.trim().toLowerCase();
  const shown = orgs.filter(
    (o) =>
      (filter === "all" || o.status === filter) &&
      (o.name.toLowerCase().includes(q) ||
        o.reg.toLowerCase().includes(q) ||
        o.province.toLowerCase().includes(q))
  );

  function count(key: "all" | Status) {
    return key === "all" ? orgs.length : orgs.filter((o) => o.status === key).length;
  }

  function suspend(o: Org) {
    const reason = window.prompt(`Reason for suspending ${o.name}:`);
    if (!reason || !reason.trim()) return;
    setOrgs((prev) => prev.map((x) => (x.id === o.id ? { ...x, status: "suspended" } : x)));
  }

  function reactivate(o: Org) {
    if (!window.confirm(`Reactivate ${o.name}?`)) return;
    setOrgs((prev) => prev.map((x) => (x.id === o.id ? { ...x, status: "approved" } : x)));
  }

  return (
    <>
      <AdminTopBar
        title="Organizations"
        subtitle="All NGOs registered on Sakshya"
        showSearch={true}
        searchPlaceholder="Search organizations or registration..."
        onSearch={setQuery}
        organizations={orgs}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* Controls: Filter chips, Search input, & View switcher */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition cursor-pointer ${
                  filter === f.key
                    ? "bg-slate-900 text-white shadow-xs font-semibold"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {f.label} ({count(f.key)})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-full max-w-xs">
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

            {/* Table / Grid View Switcher */}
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

        {/* 1. TABLE VIEW */}
        {viewMode === "table" && (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                    <th className="py-2.5 pr-4">Organization</th>
                    <th className="py-2.5 pr-4">Reg. no.</th>
                    <th className="py-2.5 pr-4">Province</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Projects</th>
                    <th className="py-2.5 pr-4">Users</th>
                    <th className="py-2.5 pr-4">Plan</th>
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
                            {o.name.charAt(0)}
                          </span>
                          <span className="font-semibold text-slate-900">{o.name}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-slate-700 font-semibold text-xs sm:text-sm">{o.reg}</td>
                      <td className="py-3 pr-4 text-slate-700 text-xs sm:text-sm">{o.province}</td>
                      <td className="py-3 pr-4">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${statusStyle[o.status]}`}>
                          {o.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-700 font-medium">{o.projects}</td>
                      <td className="py-3 pr-4 text-slate-700 font-medium">{o.users}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                            o.plan === "Paid"
                              ? "bg-blue-50 text-blue-700 border-blue-200/60"
                              : "bg-slate-100 text-slate-600 border-slate-200/60"
                          }`}
                        >
                          {o.plan}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-500 text-xs">{o.joined}</td>
                      <td className="py-3 text-right">
                        {o.status === "approved" && (
                          <button
                            type="button"
                            onClick={() => suspend(o)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Ban className="h-3 w-3" />
                            Suspend
                          </button>
                        )}
                        {o.status === "suspended" && (
                          <button
                            type="button"
                            onClick={() => reactivate(o)}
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
        )}

        {/* 2. GRID CARDS VIEW */}
        {viewMode === "grid" && (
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
                        {o.name.charAt(0)}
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
                        Province
                      </span>
                      <span className="font-semibold text-slate-800">{o.province}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Folder className="h-3.5 w-3.5 text-slate-400" />
                        Active Projects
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

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                        Subscription Plan
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                          o.plan === "Paid"
                            ? "bg-blue-50 text-blue-700 border-blue-200/60"
                            : "bg-slate-100 text-slate-600 border-slate-200/60"
                        }`}
                      >
                        {o.plan}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400">Joined on {o.joined}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end">
                  {o.status === "approved" && (
                    <button
                      type="button"
                      onClick={() => suspend(o)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Suspend NGO
                    </button>
                  )}
                  {o.status === "suspended" && (
                    <button
                      type="button"
                      onClick={() => reactivate(o)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Reactivate NGO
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
          Admins see counts and status only. NGO project, expense and beneficiary data is never shown here.
        </p>
      </main>
    </>
  );
}