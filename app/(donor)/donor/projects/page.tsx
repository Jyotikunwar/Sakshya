"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, Calendar, Folder, MapPin, Receipt, RotateCcw, Search } from "lucide-react";
import { npr } from "@/lib/format";

import {
  getDonorProjects,
  type DonorProject,
  type DonorProjectsData,
  type DonorProjectStatus,
} from "@/app/actions/donor/projects";

import {
  FilterSelect,
  Modal,
  PageHeader,
  Pill,
  ProgressBar,
  SummaryCard,
  ViewOnlyBanner,
  type PillTone,
} from "@/components/Donor/ui";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";

type StatusFilter = "All" | DonorProjectStatus;
type SortOption = "name" | "progress" | "budget" | "startDesc" | "startAsc";
type Tab = "mine" | "explore";

const statusTone: Record<DonorProjectStatus, PillTone> = {
  Planned: "blue",
  Ongoing: "green",
  Completed: "slate",
  "On Hold": "slate",
  Cancelled: "slate",
};

// Dates are ISO strings (AD) and only formatted for display.
const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function percentageOf(amount: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((amount / total) * 1000) / 10;
}

export default function DonorProjectsPage() {
  const searchId = useId();

  // null = still loading. The data comes from the server (getDonorProjects).
  const [data, setData] = useState<DonorProjectsData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>("mine");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [sectorFilter, setSectorFilter] = useState("All");
  const [sortBy, setSortBy] = useState<SortOption>("name");
  const [detail, setDetail] = useState<DonorProject | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await getDonorProjects());
      setLoadError(null);
    } catch {
      setLoadError("Could not load projects. Please try again.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    getDonorProjects()
      .then((res) => {
        if (!active) return;
        setData(res);
        setLoadError(null);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load projects. Please try again.");
      });
    return () => {
      active = false;
    };
  }, []);

  const supported = useMemo(() => data?.supported ?? [], [data]);
  const explore = useMemo(() => data?.explore ?? [], [data]);
  const projects = tab === "mine" ? supported : explore;

  const sectors = useMemo(() => [...new Set(projects.map((p) => p.sector))].sort(), [projects]);

  // Summary cards always describe the projects the donor supports
  const totalBudget = supported.reduce((t, p) => t + (p.budget ?? 0), 0);
  const spendingTotal = supported.reduce((t, p) => t + (p.approvedSpending ?? 0), 0);
  const myFundingTotal = supported.reduce((t, p) => t + p.myConfirmedFunding, 0);
  const averageProgress =
    supported.length > 0 ? Math.round(supported.reduce((t, p) => t + (p.progress ?? 0), 0) / supported.length) : 0;

  // Search, filter and sort
  const q = query.trim().toLowerCase();

  const shown = useMemo(() => {
    const filtered = projects.filter((p) => {
      const matchesStatus = statusFilter === "All" || p.status === statusFilter;
      const matchesSector = sectorFilter === "All" || p.sector === sectorFilter;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.sector.toLowerCase().includes(q) ||
        p.organizationName.toLowerCase().includes(q);
      return matchesStatus && matchesSector && matchesSearch;
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case "progress":
          return (b.progress ?? 0) - (a.progress ?? 0);
        case "budget":
          return (b.budget ?? 0) - (a.budget ?? 0);
        case "startDesc":
          return b.startDate.localeCompare(a.startDate);
        case "startAsc":
          return a.startDate.localeCompare(b.startDate);
        default:
          return a.name.localeCompare(b.name);
      }
    });
  }, [projects, statusFilter, sectorFilter, q, sortBy]);

  const hasFilters = q !== "" || statusFilter !== "All" || sectorFilter !== "All" || sortBy !== "name";

  function resetFilters() {
    setQuery("");
    setStatusFilter("All");
    setSectorFilter("All");
    setSortBy("name");
  }

  function switchTab(next: Tab) {
    setTab(next);
    resetFilters();
  }

  if (data === null) {
    return (
      <>
        <PageHeader title="My Projects" subtitle="Explore the projects your funding supports." />
        <main className="p-6 sm:p-8">
          {loadError ? (
            <div role="alert" className="flex flex-col items-start gap-3">
              <p className="text-sm text-rose-700">{loadError}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Try again
              </button>
            </div>
          ) : (
            <PortalPageSkeleton />
          )}
        </main>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="My Projects"
        subtitle="Explore the projects your funding supports. Track project progress, approved spending and verified results. You can also look at other projects."
        userName={data.donor?.name}
        organizationName={data.donor?.organizationName || undefined}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        <ViewOnlyBanner>
          This page is for viewing project information only. Progress and results are based on information verified
          by the project manager. Only approved expenses are included in spending.
        </ViewOnlyBanner>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Projects you support"
            value={String(supported.length)}
            note={`${npr(myFundingTotal)} confirmed by you`}
            icon={<Folder className="h-5 w-5" />}
            tone="bg-blue-100 text-blue-700"
          />
          <SummaryCard
            label="Total project budget"
            value={npr(totalBudget)}
            note="Combined budget of these projects"
            icon={<Receipt className="h-5 w-5" />}
            tone="bg-indigo-100 text-indigo-700"
          />
          <SummaryCard
            label="Approved spending"
            value={npr(spendingTotal)}
            note="Across these projects"
            icon={<Receipt className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            label="Average progress"
            value={`${averageProgress}%`}
            note="Average progress of supported projects"
            icon={<Folder className="h-5 w-5" />}
            tone="bg-amber-100 text-amber-700"
          />
        </div>

        {/* Tabs */}
        <div role="tablist" aria-label="Project lists" className="flex w-fit gap-1 rounded-xl border border-slate-200/80 bg-white p-1 shadow-xs">
          {(
            [
              { id: "mine", label: `My projects (${supported.length})` },
              { id: "explore", label: `Explore other projects (${explore.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => switchTab(t.id)}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === t.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Search and Filters */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="relative w-full max-w-md">
            <label htmlFor={searchId} className="sr-only">
              Search projects
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by project, organization, sector or location..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <FilterSelect
              label="Status"
              value={statusFilter}
              onChange={(value) => setStatusFilter(value as StatusFilter)}
              options={[
                { value: "All", label: "All Status" },
                { value: "Planned", label: "Planned" },
                { value: "Ongoing", label: "Ongoing" },
                { value: "Completed", label: "Completed" },
                { value: "On Hold", label: "On Hold" },
                { value: "Cancelled", label: "Cancelled" },
              ]}
            />

            <FilterSelect
              label="Sector"
              value={sectorFilter}
              onChange={setSectorFilter}
              options={[
                { value: "All", label: "All Sectors" },
                ...sectors.map((sector) => ({ value: sector, label: sector })),
              ]}
            />

            <FilterSelect
              label="Sort"
              value={sortBy}
              onChange={(value) => setSortBy(value as SortOption)}
              options={
                tab === "mine"
                  ? [
                      { value: "name", label: "Name (A to Z)" },
                      { value: "progress", label: "Highest progress" },
                      { value: "budget", label: "Largest budget" },
                    ]
                  : [
                      { value: "name", label: "Name (A to Z)" },
                      { value: "startDesc", label: "Start date (Newest)" },
                      { value: "startAsc", label: "Start date (Oldest)" },
                    ]
              }
            />

            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-slate-500">
                Showing <strong className="text-slate-900">{shown.length}</strong> of {projects.length}
              </span>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Project Cards */}
        {shown.length === 0 ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
            <p className="text-base font-bold text-slate-900">
              {projects.length === 0
                ? tab === "mine"
                  ? "No funded projects yet"
                  : "No other projects to show right now"
                : "No matching projects"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              {projects.length === 0
                ? tab === "mine"
                  ? "Projects appear here after the Project Manager records funding from you."
                  : "New projects will appear here when organizations add them."
                : "No projects match your search and filters. Try adjusting or resetting them."}
            </p>
            {projects.length === 0 && tab === "mine" && explore.length > 0 && (
              <button
                type="button"
                onClick={() => switchTab("explore")}
                className="mt-4 cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Explore other projects
              </button>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {shown.map((project) => (
              <section
                key={project.id}
                className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-md"
              >
                <div className="space-y-4">
                  {/* Project Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold leading-snug text-slate-900">{project.name}</h3>
                      {!project.isSupported && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                          {project.organizationName}
                        </p>
                      )}
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {project.location} · {project.sector}
                      </p>
                    </div>
                    <Pill label={project.status} tone={statusTone[project.status]} />
                  </div>

                  {/* Supported projects show progress, financials, and timeline; explore projects show basic info only */}
                  {project.isSupported ? (
                    <>
                      <div>
                        <div className="mb-1 flex items-baseline justify-between text-xs">
                          <span className="text-slate-500">Overall approved progress</span>
                          <span className="font-bold text-slate-900">{project.progress ?? 0}%</span>
                        </div>
                        <ProgressBar
                          value={project.progress ?? 0}
                          tone={project.status === "Completed" ? "green" : "blue"}
                          label={`${project.name} progress`}
                        />
                        <p className="mt-1 text-[11px] text-slate-400">
                          {project.timePassed === null
                            ? "Not started yet"
                            : `${project.timePassed}% of the project period has passed`}
                        </p>
                      </div>

                      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                        <div>
                          <dt className="text-[10px] font-semibold uppercase text-slate-400">Project budget</dt>
                          <dd className="font-semibold text-slate-900">{npr(project.budget ?? 0)}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold uppercase text-slate-400">Approved spending</dt>
                          <dd className="font-semibold text-slate-900">{npr(project.approvedSpending ?? 0)}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold uppercase text-slate-400">Budget used</dt>
                          <dd className="font-semibold text-slate-900">
                            {percentageOf(project.approvedSpending ?? 0, project.budget ?? 0)}%
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold uppercase text-slate-400">Cost per result</dt>
                          <dd className="font-semibold text-slate-900">
                            {project.cost ? `${npr(project.cost.amount)} per ${project.cost.unit}` : "Not available yet"}
                          </dd>
                        </div>
                        <div className="col-span-2 border-t border-slate-200/60 pt-2.5">
                          <dt className="text-[10px] font-semibold uppercase text-slate-400">Your confirmed funding</dt>
                          <dd className="font-semibold text-slate-900">
                            {npr(project.myConfirmedFunding)}
                            {project.myWaitingFunding > 0 && (
                              <span className="ml-2 font-medium text-amber-600">
                                + {npr(project.myWaitingFunding)} waiting for your confirmation
                              </span>
                            )}
                          </dd>
                        </div>
                      </dl>
                    </>
                  ) : (
                    <>
                      <p className="line-clamp-3 text-xs leading-relaxed text-slate-600">
                        {project.summary || "No project description provided."}
                      </p>

                      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                        <div>
                          <dt className="text-[10px] font-semibold uppercase text-slate-400">Start date</dt>
                          <dd className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-900">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            {fmtDate(project.startDate)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold uppercase text-slate-400">End date</dt>
                          <dd className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-900">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            {fmtDate(project.endDate)}
                          </dd>
                        </div>
                      </dl>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setDetail(project)}
                  className="inline-flex w-fit cursor-pointer items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  View details
                  <ArrowRight className="h-3 w-3" />
                </button>
              </section>
            ))}
          </div>
        )}

        <p className="text-xs text-slate-400">
          Spending includes only approved expenses. Results are based on verified target updates. Dates are shown in
          AD. Budgets, spending, progress, results and cost per result are shown only for projects you support; other
          projects show basic overview details only.
        </p>
      </main>

      {/* Project Details Modal */}
      {detail && (
        <Modal
          title={detail.name}
          subtitle={`${detail.sector} · ${detail.location}`}
          onClose={() => setDetail(null)}
          wide
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Pill label={detail.status} tone={statusTone[detail.status]} />
              <Pill
                label={detail.isSupported ? "You support this project" : "Basic overview only"}
                tone="blue"
              />
              <Pill label="View only" tone="blue" />
            </div>

            {detail.summary ? (
              <p className="text-xs leading-relaxed text-slate-600">{detail.summary}</p>
            ) : (
              !detail.isSupported && (
                <p className="text-xs italic text-slate-400">No project description provided.</p>
              )
            )}

            {detail.isSupported ? (
              <>
                {/* Project Financial Overview */}
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    1. Project Financial Overview
                  </h4>

                  <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-4">
                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Project budget</dt>
                      <dd className="font-bold text-slate-900">{npr(detail.budget ?? 0)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Approved spending</dt>
                      <dd className="font-bold text-slate-900">{npr(detail.approvedSpending ?? 0)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Budget used</dt>
                      <dd className="font-bold text-slate-900">
                        {percentageOf(detail.approvedSpending ?? 0, detail.budget ?? 0)}%
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Your confirmed funding</dt>
                      <dd className="font-bold text-slate-900">{npr(detail.myConfirmedFunding)}</dd>
                    </div>
                  </dl>

                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Only project manager-approved expenses are included.
                  </p>
                </div>

                {/* Project Results */}
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    2. Verified Results
                  </h4>

                  <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                    <div>
                      <div className="mb-1 flex justify-between">
                        <span className="text-slate-500">Overall approved progress</span>
                        <span className="font-bold text-slate-900">{detail.progress ?? 0}%</span>
                      </div>
                      <ProgressBar value={detail.progress ?? 0} label={`${detail.name} progress`} />
                    </div>

                    {detail.targets.length === 0 ? (
                      <p className="py-3 text-center text-slate-500">No verified targets available yet.</p>
                    ) : (
                      <ul className="divide-y divide-slate-200/60">
                        {detail.targets.map((target) => (
                          <li
                            key={target.id}
                            className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                          >
                            <span className="min-w-0 truncate font-semibold text-slate-800">{target.title}</span>
                            <span className="shrink-0 text-slate-600">
                              {target.actual.toLocaleString()} / {target.target.toLocaleString()} {target.unit}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <p className="text-[11px] text-slate-500">
                      Cost per result:{" "}
                      <strong className="text-slate-800">
                        {detail.cost
                          ? `${npr(detail.cost.amount)} per ${detail.cost.unit} (based on ${detail.cost.basedOn})`
                          : "Not available yet"}
                      </strong>
                    </p>

                    <Link
                      href="/donor/results"
                      className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline"
                    >
                      See all results
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </>
            ) : (
              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">1. Overview</h4>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                  <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Implemented by</dt>
                      <dd className="font-semibold text-slate-900">{detail.organizationName}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Sector</dt>
                      <dd className="font-semibold text-slate-900">{detail.sector}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">Location</dt>
                      <dd className="font-semibold text-slate-900">{detail.location}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}

            {/* Project Timeline */}
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                {detail.isSupported ? "3. Project Timeline" : "2. Project Timeline"}
              </h4>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                <div>
                  <dt className="text-[10px] font-semibold uppercase text-slate-400">Start</dt>
                  <dd className="font-semibold text-slate-900">{fmtDate(detail.startDate)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase text-slate-400">End</dt>
                  <dd className="font-semibold text-slate-900">{fmtDate(detail.endDate)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase text-slate-400">Time passed</dt>
                  <dd className="font-semibold text-slate-900">
                    {detail.timePassed === null ? "Not started" : `${detail.timePassed}%`}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setDetail(null)}
              className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}