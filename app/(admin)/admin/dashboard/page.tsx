"use client";

import Link from "next/link";
import { useState } from "react";
import type { ElementType } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Ban,
  Activity,
  Users,
  Folder,
  CreditCard,
  Check,
  X,
  ArrowRight,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";

type Request = { id: string; name: string; reg: string; date: string };
type UserActivity = { text: string; time: string };
type Notice = { id: string; text: string; time: string; read: boolean };
type Tone = "blue" | "green" | "amber" | "red" | "slate" | "violet" | "teal";

const toneStyle: Record<Tone, string> = {
  blue: "bg-blue-50 text-blue-600 border border-blue-100",
  green: "bg-emerald-50 text-emerald-600 border border-emerald-100",
  amber: "bg-amber-50 text-amber-600 border border-amber-100",
  red: "bg-rose-50 text-rose-600 border border-rose-100",
  slate: "bg-slate-100 text-slate-700 border border-slate-200",
  violet: "bg-indigo-50 text-indigo-600 border border-indigo-100",
  teal: "bg-teal-50 text-teal-600 border border-teal-100",
};

const initialRequests: Request[] = [
  { id: "r1", name: "Health for All Nepal", reg: "NGO-1024", date: "18 Nov 2026" },
  { id: "r2", name: "Education Nepal", reg: "NGO-1031", date: "17 Nov 2026" },
  { id: "r3", name: "Himal Youth Club", reg: "NGO-1038", date: "16 Nov 2026" },
  { id: "r4", name: "Women Rise Foundation", reg: "NGO-1042", date: "15 Nov 2026" },
  { id: "r5", name: "Clean Water Trust", reg: "NGO-1047", date: "14 Nov 2026" },
];

const organizations = [
  { id: "o1", name: "Rural Support", reg: "NGO-0912", province: "Bagmati", status: "approved", projects: 6, users: 14, plan: "Paid" },
  { id: "o2", name: "Himal Education Trust", reg: "NGO-0934", province: "Gandaki", status: "approved", projects: 5, users: 12, plan: "Paid" },
  { id: "o3", name: "Women Health Nepal", reg: "NGO-0958", province: "Koshi", status: "approved", projects: 3, users: 7, plan: "Free" },
  { id: "o4", name: "Rural Health Nepal", reg: "NGO-0971", province: "Lumbini", status: "suspended", projects: 2, users: 4, plan: "Free" },
  { id: "o5", name: "Health for All Nepal", reg: "NGO-1024", province: "Bagmati", status: "pending", projects: 0, users: 1, plan: "Free" },
  { id: "o6", name: "Education Nepal", reg: "NGO-1031", province: "Madhesh", status: "pending", projects: 0, users: 1, plan: "Free" },
  { id: "o7", name: "Karnali Youth Club", reg: "NGO-0990", province: "Karnali", status: "approved", projects: 2, users: 5, plan: "Free" },
  { id: "o8", name: "Far West Water Trust", reg: "NGO-1003", province: "Sudurpashchim", status: "approved", projects: 4, users: 9, plan: "Paid" },
];

const provinces = [
  { name: "Koshi", count: 14 },
  { name: "Madhesh", count: 9 },
  { name: "Bagmati", count: 47 },
  { name: "Gandaki", count: 12 },
  { name: "Lumbini", count: 13 },
  { name: "Karnali", count: 6 },
  { name: "Sudurpashchim", count: 7 },
];

const initialNotices: Notice[] = [
  { id: "n1", text: "Health for All Nepal requested approval", time: "10 min ago", read: false },
  { id: "n2", text: "Education Nepal sent registration documents", time: "1 hour ago", read: false },
  { id: "n3", text: "Rural Health Nepal was suspended", time: "Yesterday", read: true },
];

const statusStyle: Record<string, string> = {
  approved: "bg-emerald-50 text-emerald-700 border border-emerald-200/60",
  pending: "bg-amber-50 text-amber-700 border border-amber-200/60",
  suspended: "bg-rose-50 text-rose-700 border border-rose-200/60",
};

const card = "rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs";

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-slate-900 text-xs font-bold text-white shadow-xs">
      {name.charAt(0)}
    </span>
  );
}

function StatCard({
  label,
  value,
  note,
  icon: Icon,
  tone,
  highlight = false,
}: {
  label: string;
  value: number;
  note: string;
  icon: ElementType;
  tone: Tone;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-2xl border p-5 shadow-xs transition hover:shadow-sm ${
        highlight
          ? "border-amber-300 bg-amber-50/40 ring-1 ring-amber-200/70"
          : "border-slate-200/80 bg-white hover:border-slate-300"
      }`}
    >
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</span>
        <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{value}</span>
        <span className="text-xs text-slate-400">{note}</span>
      </div>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${toneStyle[tone]}`}>
        <Icon className="h-5 w-5" />
      </span>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [requests, setRequests] = useState<Request[]>(initialRequests);
  const [approved, setApproved] = useState(85);
  const [pending, setPending] = useState(20);
  const [notices, setNotices] = useState<Notice[]>(initialNotices);
  const [activity, setActivity] = useState<UserActivity[]>([
    { text: "Rural Support registered", time: "10:30 AM" },
    { text: "Himal Education Trust approved", time: "09:15 AM" },
    { text: "Rural Health Nepal suspended", time: "Yesterday" },
  ]);

  const suspended = 3;
  const registered = approved + pending + suspended;
  const maxProvince = Math.max(...provinces.map((p) => p.count));

  const [searchQuery, setSearchQuery] = useState("");

  const q = searchQuery.trim().toLowerCase();
  const filteredRequests = q
    ? requests.filter((r) => r.name.toLowerCase().includes(q) || r.reg.toLowerCase().includes(q))
    : requests;
  const filteredOrgs = q
    ? organizations.filter(
        (o) =>
          o.name.toLowerCase().includes(q) ||
          o.reg.toLowerCase().includes(q) ||
          o.province.toLowerCase().includes(q)
      )
    : organizations;

  function addActivity(text: string) {
    setActivity((prev) => [{ text, time: "Just now" }, ...prev].slice(0, 5));
  }

  function handleApprove(r: Request) {
    if (!window.confirm(`Approve ${r.name}?`)) return;
    setRequests((prev) => prev.filter((x) => x.id !== r.id));
    setApproved((a) => a + 1);
    setPending((p) => p - 1);
    addActivity(`${r.name} approved`);
  }

  function handleReject(r: Request) {
    const reason = window.prompt(`Reason for rejecting ${r.name}:`);
    if (!reason || !reason.trim()) return;
    setRequests((prev) => prev.filter((x) => x.id !== r.id));
    setPending((p) => p - 1);
    addActivity(`${r.name} rejected`);
  }

  function markAllRead() {
    setNotices((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  return (
    <>
      <AdminTopBar
        title="Platform Dashboard"
        subtitle="Welcome back, Admin"
        showSearch={true}
        searchPlaceholder="Search organizations, NGOs..."
        onSearch={setSearchQuery}
        organizations={organizations}
        adminName="Platform Admin"
        adminRole="Super Admin"
        adminInitials="AD"
        notices={notices}
        onMarkAllRead={markAllRead}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8">
        {/* Platform Overview Banner */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-blue-900 p-6 sm:p-7 text-white shadow-xs border border-slate-800/60">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-200 border border-blue-400/20 mb-2">
              Platform Overview
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {pending} organizations are waiting for approval
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              {registered} NGOs are registered on the Sakshya governance platform.
            </p>
          </div>
          <Link
            href="/admin/pending"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 shadow-xs transition hover:bg-blue-50 cursor-pointer"
          >
            Review requests
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        {/* 8 Metric Stat Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Registered NGOs" value={registered} note="On Sakshya" icon={Building2} tone="blue" />
          <StatCard label="Approved" value={approved} note="Allowed to use" icon={CheckCircle2} tone="green" />
          <StatCard label="Pending approval" value={pending} note="Needs your action" icon={Clock} tone="amber" highlight />
          <StatCard label="Suspended" value={suspended} note="Currently blocked" icon={Ban} tone="red" />
          <StatCard label="Active in 30 days" value={62} note="Logged in or entered data" icon={Activity} tone="teal" />
          <StatCard label="Total users" value={450} note="Across all NGOs" icon={Users} tone="violet" />
          <StatCard label="Total projects" value={210} note="Across all NGOs" icon={Folder} tone="slate" />
          <StatCard label="Paid plans" value={12} note="Paying NGOs" icon={CreditCard} tone="blue" />
        </div>

        {/* Main Content 2-Column Grid */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="flex flex-col gap-6 xl:col-span-2">
            {/* 1. Pending Requests Section (Clean List View) */}
            <section className={card}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Pending requests</h3>
                  <p className="text-xs text-slate-400">Organizations waiting for verification</p>
                </div>

                <Link href="/admin/pending" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
                  View all ({pending}) <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {filteredRequests.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  {q ? "No pending requests matched your search." : "No pending requests."}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-slate-100">
                  {filteredRequests.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 transition hover:bg-slate-50/50 rounded-lg px-2">
                      <div className="flex items-center gap-3">
                        <Avatar name={r.name} />
                        <div>
                          <p className="font-semibold text-slate-900 text-sm">{r.name}</p>
                          <p className="text-xs text-slate-400">
                            Reg: {r.reg} · Applied: {r.date}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleApprove(r)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 shadow-xs cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* 2. Organizations Section (Clean Table View) */}
            <section className={card}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Organizations</h3>
                  <p className="text-xs text-slate-400">All registered NGOs and current status</p>
                </div>

                <Link href="/admin/organizations" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
                  View all ({organizations.length}) <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {filteredOrgs.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  No organizations found matching &quot;{q}&quot;.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                        <th className="py-2.5 pr-4">Organization</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 pr-4">Projects</th>
                        <th className="py-2.5 pr-4">Users</th>
                        <th className="py-2.5 pr-4">Plan</th>
                        <th className="py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredOrgs.map((o) => (
                        <tr key={o.name} className="transition hover:bg-slate-50/70">
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-3">
                              <Avatar name={o.name} />
                              <span className="font-semibold text-slate-900">{o.name}</span>
                            </div>
                          </td>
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
                          <td className="py-3 text-right">
                            <Link href="/admin/organizations" className="font-semibold text-xs text-blue-600 hover:text-blue-700 hover:underline">
                              View
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Status Summary, Province Breakdown, Activity */}
          <div className="flex flex-col gap-6">
            <section className={card}>
              <h3 className="mb-4 text-base font-semibold text-slate-900">Organization status</h3>
              <ul className="flex flex-col gap-4 text-sm">
                {[
                  { label: "Approved", value: approved, bar: "from-emerald-600 to-emerald-400" },
                  { label: "Pending", value: pending, bar: "from-amber-500 to-amber-300" },
                  { label: "Suspended", value: suspended, bar: "from-rose-600 to-rose-400" },
                ].map((s) => (
                  <li key={s.label}>
                    <div className="mb-1 flex justify-between">
                      <span className="text-slate-700 text-xs font-medium">{s.label}</span>
                      <span className="font-bold text-slate-900 text-xs">{s.value}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100">
                      <div
                        className={`h-2 rounded-full bg-gradient-to-r ${s.bar}`}
                        style={{ width: `${(s.value / registered) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className={card}>
              <h3 className="text-base font-semibold text-slate-900">NGOs by province</h3>
              <p className="mb-4 text-xs text-slate-400">Province-wise organization count</p>
              <ul className="flex flex-col gap-3 text-sm">
                {provinces.map((p) => (
                  <li key={p.name}>
                    <div className="mb-1 flex justify-between">
                      <span className="text-slate-700 text-xs font-medium">{p.name}</span>
                      <span className="font-bold text-slate-900 text-xs">{p.count}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-gradient-to-r from-blue-600 to-blue-400"
                        style={{ width: `${(p.count / maxProvince) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className={card}>
              <h3 className="mb-4 text-base font-semibold text-slate-900">Recent activity</h3>
              <ul className="flex flex-col gap-3.5 text-sm">
                {activity.map((a, i) => (
                  <li key={`${a.text}-${i}`} className="flex items-start gap-3">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600 ring-4 ring-blue-50" />
                    <div className="flex flex-1 items-start justify-between gap-2">
                      <span className="text-xs font-medium text-slate-800">{a.text}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{a.time}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}