"use client";

// Donor Dashboard (read-only).
// Everything this page needs is in this one file (types, sample data, helpers, small charts).
//
// What a donor may see (BRD / TRD):
// - only the projects they are linked to (project_donor_access)
// - only APPROVED expenses and only CONFIRMED funding in the totals (RU-2, RU-5)
// - never pending or rejected expenses, never internal PM notes
// A donor cannot create or edit funding. They only confirm or dispute it (RU-6).

import Link from "next/link";
import { Landmark, Clock, TrendingUp, FolderKanban, AlertCircle } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Routes. Change these to match your donor pages.                      */
/* ------------------------------------------------------------------ */

const ROUTES = {
  confirmations: "/donor/confirmations", // Funding Confirmations page
  projects: "/donor/projects", // My Projects page
};

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

type FundingStatus = "Confirmed" | "Pending" | "Disputed";

type Project = {
  id: string;
  name: string;
  sector: string;
  start: string; // ISO date
  end: string; // ISO date
  budget: number; // NPR
  confirmedAllDonors: number; // NPR, confirmed funding of ALL donors in this project
  approvedSpending: number; // NPR, approved expenses only
  progress: number; // 0-100, weighted, approved results only (from Impact & Monitoring)
};

type MyFunding = {
  id: string;
  projectId: string;
  label: string; // e.g. "Tranche 1"
  reference: string;
  amount: number; // NPR
  date: string; // ISO date the Project Manager recorded it
  recordedBy: string;
  status: FundingStatus;
  respondedAt?: string; // ISO date I confirmed or disputed
  myComment?: string; // my comment when I disputed
};

/* ------------------------------------------------------------------ */
/* Sample data. TODO: replace with API data (same shapes).              */
/* The API must return only what this donor is allowed to see.          */
/* ------------------------------------------------------------------ */

const DONOR = { organization: "Himalayan Development Partners", contact: "Maya Koirala" };

// Projects the platform has. The donor sees only the ones they are linked to.
const ALL_PROJECTS: Project[] = [
  { id: "PRJ-001", name: "Rural Student Digital Literacy", sector: "Education", start: "2026-01-01", end: "2026-12-31", budget: 1600000, confirmedAllDonors: 1400000, approvedSpending: 385000, progress: 93.0 },
  { id: "PRJ-002", name: "Community Health & Nutrition Camp", sector: "Health", start: "2026-02-01", end: "2026-12-31", budget: 1600000, confirmedAllDonors: 1200000, approvedSpending: 0, progress: 86.7 },
  { id: "PRJ-003", name: "Community Climate Resilient Farming", sector: "Climate & Agriculture", start: "2026-01-01", end: "2026-12-31", budget: 1200000, confirmedAllDonors: 1000000, approvedSpending: 0, progress: 36.0 },
  { id: "PRJ-004", name: "Karnali Safe Drinking Water Initiative", sector: "Water & Sanitation", start: "2025-08-01", end: "2026-06-30", budget: 800000, confirmedAllDonors: 800000, approvedSpending: 410000, progress: 100 },
];

// project_donor_access: the projects this donor is linked to.
const DONOR_PROJECT_IDS = new Set(["PRJ-001", "PRJ-004"]);

const ALL_FUNDING: MyFunding[] = [
  { id: "f-1", projectId: "PRJ-001", label: "Tranche 1", reference: "Grant agreement, first release", amount: 600000, date: "2026-01-20", recordedBy: "Sita Sharma", status: "Confirmed", respondedAt: "2026-01-22" },
  { id: "f-2", projectId: "PRJ-001", label: "Tranche 2", reference: "Grant agreement, second release", amount: 400000, date: "2026-03-18", recordedBy: "Sita Sharma", status: "Confirmed", respondedAt: "2026-03-20" },
  { id: "f-3", projectId: "PRJ-001", label: "Tranche 3", reference: "Grant agreement, third release", amount: 200000, date: "2026-07-20", recordedBy: "Sita Sharma", status: "Pending" },
  { id: "f-4", projectId: "PRJ-004", label: "Tranche 1", reference: "Water programme, first release", amount: 500000, date: "2025-11-18", recordedBy: "Sita Sharma", status: "Confirmed", respondedAt: "2025-11-20" },
  {
    id: "f-5", projectId: "PRJ-004", label: "Tranche 2", reference: "Water programme, second release", amount: 300000, date: "2026-06-03", recordedBy: "Sita Sharma", status: "Disputed",
    respondedAt: "2026-06-10", myComment: "Our bank record shows NPR 2,95,000 after transfer charges.",
  },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const parseISO = (iso: string) => new Date(`${iso}T00:00:00`);
// TODO: show Bikram Sambat when the interface language is Nepali.
const formatDate = (iso: string) =>
  parseISO(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

// Lakh/crore grouping, e.g. 5200000 -> NPR 52,00,000
const formatNPR = (n: number) =>
  `${n < 0 ? "-" : ""}NPR ${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`;

const pctOf = (n: number, d: number) => (d > 0 ? (n / d) * 100 : 0);
const clampPct = (n: number) => Math.min(Math.max(n, 0), 100);

const sumAmount = (list: MyFunding[]) => list.reduce((s, f) => s + f.amount, 0);

const statusStyles: Record<FundingStatus, { badge: string; dot: string; label: string }> = {
  Confirmed: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60", dot: "bg-emerald-500", label: "Confirmed by me" },
  Pending: { badge: "bg-amber-50 text-amber-700 border-amber-200/60", dot: "bg-amber-500", label: "Waiting for my confirmation" },
  Disputed: { badge: "bg-rose-50 text-rose-700 border-rose-200/60", dot: "bg-rose-500", label: "Disputed by me" },
};

/* ------------------------------------------------------------------ */
/* Small charts                                                        */
/* ------------------------------------------------------------------ */

// One stacked bar: how my recorded funding is split by status.
function FundingStatusBar({ confirmed, pending, disputed }: { confirmed: number; pending: number; disputed: number }) {
  const total = confirmed + pending + disputed;
  if (total <= 0) return <p className="text-xs text-slate-400">No funding recorded yet.</p>;
  const parts = [
    { key: "Confirmed", amount: confirmed, color: "bg-emerald-500" },
    { key: "Waiting for my confirmation", amount: pending, color: "bg-amber-400" },
    { key: "Disputed", amount: disputed, color: "bg-rose-400" },
  ];
  return (
    <div>
      <div
        role="img"
        aria-label={`My funding: confirmed ${formatNPR(confirmed)}, waiting for my confirmation ${formatNPR(pending)}, disputed ${formatNPR(disputed)}`}
        className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100"
      >
        {parts.map((p) => (
          <div key={p.key} className={`h-full ${p.color}`} style={{ width: `${pctOf(p.amount, total)}%` }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${p.color}`} />
            {p.key}: <strong className="text-slate-800">{formatNPR(p.amount)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DonorDashboardPage() {
  // Access rule: only linked projects and only the funding of those projects.
  const projects = ALL_PROJECTS.filter((p) => DONOR_PROJECT_IDS.has(p.id));
  const funding = ALL_FUNDING.filter((f) => DONOR_PROJECT_IDS.has(f.projectId));

  const confirmedList = funding.filter((f) => f.status === "Confirmed");
  const pendingList = funding.filter((f) => f.status === "Pending");
  const disputedList = funding.filter((f) => f.status === "Disputed");

  const myConfirmed = sumAmount(confirmedList); // only confirmed funding counts as funding (RU-5)
  const myPending = sumAmount(pendingList);
  const myDisputed = sumAmount(disputedList);
  const approvedSpending = projects.reduce((s, p) => s + p.approvedSpending, 0); // approved only (RU-2)

  const activity = [...funding].sort((a, b) => b.date.localeCompare(a.date));
  const projectName = (id: string) => ALL_PROJECTS.find((p) => p.id === id)?.name ?? id;

  return (
    <>
      {/* TODO: use your donor top bar here */}
      <header className="border-b border-slate-200/80 bg-white px-6 py-5 sm:px-8">
        <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500">
          Welcome, {DONOR.contact} ({DONOR.organization}). See how your funding is used and what it achieved. You see
          approved spending and confirmed funding only.
        </p>
      </header>

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* Notices */}
        {pendingList.length > 0 && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          >
            <p className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0" />
              {pendingList.length} funding entr{pendingList.length === 1 ? "y" : "ies"} ({formatNPR(myPending)}) waiting
              for your confirmation. It is not counted as funding until you confirm it.
            </p>
            <Link
              href={ROUTES.confirmations}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Review and confirm
            </Link>
          </div>
        )}
        {disputedList.length > 0 && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            You disputed {disputedList.length} entr{disputedList.length === 1 ? "y" : "ies"} ({formatNPR(myDisputed)}).
            The Project Manager needs to record a corrected entry for you to confirm.
          </p>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">My Confirmed Funding</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{formatNPR(myConfirmed)}</span>
              <span className="text-xs text-slate-400">
                In {projects.length} project{projects.length === 1 ? "" : "s"}. Confirmed by you only.
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 border border-violet-100">
              <Landmark className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Waiting for My Confirmation</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{pendingList.length}</span>
              <span className={`text-xs ${pendingList.length > 0 ? "text-amber-600 font-medium" : "text-slate-400"}`}>
                {pendingList.length > 0 ? formatNPR(myPending) : "Nothing is waiting"}
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <Clock className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Approved Spending</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{formatNPR(approvedSpending)}</span>
              <span className="text-xs text-slate-400">
                All approved expenses of these projects, from all donors&apos; funds
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <TrendingUp className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Projects I Fund</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight">{projects.length}</span>
              <span className="text-xs text-slate-400">Progress is shown for each project below</span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <FolderKanban className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* My funding by status */}
        <section aria-labelledby="funding-status" className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <h2 id="funding-status" className="text-base font-bold text-slate-900">My Funding by Status</h2>
          <p className="mb-4 text-xs text-slate-500">
            Funding the Project Manager recorded for you. Only the confirmed part counts as funding.
          </p>
          <FundingStatusBar confirmed={myConfirmed} pending={myPending} disputed={myDisputed} />
        </section>

        {/* Projects */}
        <section aria-labelledby="my-projects">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="my-projects" className="text-base font-bold text-slate-900">My Projects</h2>
            <Link href={ROUTES.projects} className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              See all projects
            </Link>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              You are not linked to any project yet. Ask the organization to invite you to a project.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {projects.map((p) => {
                const mine = funding.filter((f) => f.projectId === p.id);
                const myConfirmedHere = sumAmount(mine.filter((f) => f.status === "Confirmed"));
                const pendingHere = mine.filter((f) => f.status === "Pending").length;
                const disputedHere = mine.filter((f) => f.status === "Disputed").length;
                const spentPct = pctOf(p.approvedSpending, p.budget);
                const tick = clampPct(pctOf(p.confirmedAllDonors, p.budget));
                return (
                  <article key={p.id} className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{p.name}</h3>
                        <p className="text-xs text-slate-500">
                          {p.sector} · {formatDate(p.start)} to {formatDate(p.end)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {pendingHere > 0 && (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                            {pendingHere} waiting for my confirmation
                          </span>
                        )}
                        {disputedHere > 0 && (
                          <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
                            {disputedHere} disputed by me
                          </span>
                        )}
                      </div>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                      <div>
                        <dt className="text-slate-400">My confirmed funding</dt>
                        <dd className="font-semibold text-slate-900">{formatNPR(myConfirmedHere)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Project budget</dt>
                        <dd className="font-semibold text-slate-900">{formatNPR(p.budget)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Confirmed funding, all donors</dt>
                        <dd className="font-semibold text-slate-900">{formatNPR(p.confirmedAllDonors)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Approved spending</dt>
                        <dd className="font-semibold text-slate-900">{formatNPR(p.approvedSpending)}</dd>
                      </div>
                    </dl>

                    {/* Spending vs budget */}
                    <div className="mt-5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-semibold text-slate-700">Budget spent</span>
                        <span className="text-slate-500">
                          <strong className="text-slate-900">{spentPct.toFixed(1)}%</strong> of budget
                        </span>
                      </div>
                      <div className="relative mt-1.5 h-3">
                        <div
                          role="progressbar"
                          aria-valuenow={Math.round(clampPct(spentPct))}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${p.name} budget spent`}
                          className="absolute inset-0 overflow-hidden rounded-full bg-slate-100"
                        >
                          <div className="h-full rounded-full bg-blue-600" style={{ width: `${clampPct(spentPct)}%` }} />
                        </div>
                        {tick > 0 && tick < 100 && (
                          <span
                            title={`Confirmed funding, all donors: ${formatNPR(p.confirmedAllDonors)}`}
                            className="absolute -bottom-1 -top-1 w-0.5 rounded bg-slate-700"
                            style={{ left: `${tick}%` }}
                          />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        The dark mark shows confirmed funding from all donors. Full bar = project budget.
                      </p>
                    </div>

                    {/* Progress */}
                    <div className="mt-4">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-semibold text-slate-700">Overall progress</span>
                        <span className="text-slate-500">
                          <strong className="text-slate-900">{p.progress.toFixed(1)}%</strong> (approved results only)
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-valuenow={Math.round(clampPct(p.progress))}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${p.name} overall progress`}
                        className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-100"
                      >
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${clampPct(p.progress)}%` }} />
                      </div>
                    </div>

                    <div className="mt-5 flex justify-end">
                      <Link
                        href={`${ROUTES.projects}/${p.id}`}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View project
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Funding activity */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">My Funding Activity</h2>
            <p className="text-xs text-slate-500">
              Confirmed means you agreed with the amount the Project Manager recorded. Sakshya does not verify bank transfers.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Recorded</th>
                  <th className="px-6 py-3.5">Project & Tranche</th>
                  <th className="px-6 py-3.5 text-right">Amount</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activity.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      No funding has been recorded for you yet.
                    </td>
                  </tr>
                ) : (
                  activity.map((f) => {
                    const st = statusStyles[f.status];
                    return (
                      <tr key={f.id} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4 text-xs text-slate-600 whitespace-nowrap">{formatDate(f.date)}</td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-900">{projectName(f.projectId)}</span>
                            <span className="text-[11px] text-slate-500">
                              {f.label} · {f.reference}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {formatNPR(f.amount)}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-600">
                          {f.status === "Pending" && (
                            <Link href={ROUTES.confirmations} className="font-semibold text-blue-600 hover:text-blue-700">
                              Review and confirm
                            </Link>
                          )}
                          {f.status === "Confirmed" && f.respondedAt && <>Confirmed on {formatDate(f.respondedAt)}</>}
                          {f.status === "Disputed" && (
                            <>
                              Disputed on {f.respondedAt ? formatDate(f.respondedAt) : ""}.
                              {f.myComment ? ` Your comment: ${f.myComment}` : ""}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          This page is read-only. You can confirm or dispute funding on the Funding Confirmations page, but you cannot
          create or edit funding. Numbers here are sample data.
        </p>
      </main>
    </>
  );
}