
"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Folder,
  MapPin,
  Receipt,
  RotateCcw,
  Search,
} from "lucide-react";

import {
  getDonorProjects,
  npr,
  fmtDate,
  type DonorProject,
  type ProjectStatus,
} from "@/lib/donor-sample";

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

type StatusFilter = "All" | ProjectStatus;
type SortOption = "name" | "progress" | "budget";

const statusTone: Record<ProjectStatus, PillTone> = {
  Planned: "blue",
  Ongoing: "green",
  Completed: "slate",
};

function percentageOf(amount: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((amount / total) * 1000) / 10;
}

export default function DonorProjectsPage() {
  const searchId = useId();

  const projects = useMemo(() => getDonorProjects(), []);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("All");
  const [sectorFilter, setSectorFilter] = useState("All");
  const [sortBy, setSortBy] = useState<SortOption>("name");
  const [detail, setDetail] = useState<DonorProject | null>(null);

  const sectors = useMemo(
    () =>
      [...new Set(projects.map((project) => project.sector))].sort(),
    [projects]
  );

  // Project summary calculations
  const totalBudget = projects.reduce(
    (total, project) => total + project.budget,
    0
  );

  const spendingTotal = projects.reduce(
    (total, project) => total + project.approvedSpending,
    0
  );

  const averageProgress =
    projects.length > 0
      ? Math.round(
          projects.reduce(
            (total, project) => total + project.progress,
            0
          ) / projects.length
        )
      : 0;

  // Search, filter and sort
  const q = query.trim().toLowerCase();

  const shown = useMemo(() => {
    const filtered = projects.filter((project) => {
      const matchesStatus =
        statusFilter === "All" ||
        project.status === statusFilter;

      const matchesSector =
        sectorFilter === "All" ||
        project.sector === sectorFilter;

      const matchesSearch =
        !q ||
        project.name.toLowerCase().includes(q) ||
        project.location.toLowerCase().includes(q) ||
        project.sector.toLowerCase().includes(q);

      return (
        matchesStatus &&
        matchesSector &&
        matchesSearch
      );
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case "progress":
          return b.progress - a.progress;

        case "budget":
          return b.budget - a.budget;

        default:
          return a.name.localeCompare(b.name);
      }
    });
  }, [projects, statusFilter, sectorFilter, q, sortBy]);

  const hasFilters =
    q !== "" ||
    statusFilter !== "All" ||
    sectorFilter !== "All" ||
    sortBy !== "name";

  function resetFilters() {
    setQuery("");
    setStatusFilter("All");
    setSectorFilter("All");
    setSortBy("name");
  }

  return (
    <>
      <PageHeader
        title="My Projects"
        subtitle="Explore the projects your funding supports. Track project progress, approved spending and verified results."
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        <ViewOnlyBanner>
          This page is for viewing project information only.
          Progress and results are based on information verified
          by the project manager. Only approved expenses are
          included in spending.
        </ViewOnlyBanner>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Projects you support"
            value={String(projects.length)}
            note="Your supported projects"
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
              onChange={(event) =>
                setQuery(event.target.value)
              }
              placeholder="Search by project, sector or location..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <FilterSelect
              label="Status"
              value={statusFilter}
              onChange={(value) =>
                setStatusFilter(value as StatusFilter)
              }
              options={[
                { value: "All", label: "All Status" },
                { value: "Planned", label: "Planned" },
                { value: "Ongoing", label: "Ongoing" },
                { value: "Completed", label: "Completed" },
              ]}
            />

            <FilterSelect
              label="Sector"
              value={sectorFilter}
              onChange={setSectorFilter}
              options={[
                { value: "All", label: "All Sectors" },
                ...sectors.map((sector) => ({
                  value: sector,
                  label: sector,
                })),
              ]}
            />

            <FilterSelect
              label="Sort"
              value={sortBy}
              onChange={(value) =>
                setSortBy(value as SortOption)
              }
              options={[
                { value: "name", label: "Name (A to Z)" },
                { value: "progress", label: "Highest progress" },
                { value: "budget", label: "Largest budget" },
              ]}
            />

            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-slate-500">
                Showing{" "}
                <strong className="text-slate-900">
                  {shown.length}
                </strong>{" "}
                of {projects.length}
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
              No matching projects
            </p>

            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              No projects match your search and filters.
              Try adjusting or resetting them.
            </p>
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
                      <h3 className="text-base font-bold leading-snug text-slate-900">
                        {project.name}
                      </h3>

                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {project.location} · {project.sector}
                      </p>
                    </div>

                    <Pill
                      label={project.status}
                      tone={statusTone[project.status]}
                    />
                  </div>

                  {/* Project Progress */}
                  <div>
                    <div className="mb-1 flex items-baseline justify-between text-xs">
                      <span className="text-slate-500">
                        Overall approved progress
                      </span>

                      <span className="font-bold text-slate-900">
                        {project.progress}%
                      </span>
                    </div>

                    <ProgressBar
                      value={project.progress}
                      tone={
                        project.status === "Completed"
                          ? "green"
                          : "blue"
                      }
                      label={`${project.name} progress`}
                    />

                    <p className="mt-1 text-[11px] text-slate-400">
                      {project.timePassed === null
                        ? "Not started yet"
                        : `${project.timePassed}% of the project period has passed`}
                    </p>
                  </div>

                  {/* Project Financial Overview */}
                  <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">
                        Project budget
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {npr(project.budget)}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">
                        Approved spending
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {npr(project.approvedSpending)}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">
                        Budget used
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {percentageOf(
                          project.approvedSpending,
                          project.budget
                        )}%
                      </dd>
                    </div>

                    <div>
                      <dt className="text-[10px] font-semibold uppercase text-slate-400">
                        Cost per result
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {project.cost
                          ? `${npr(project.cost.amount)} per ${project.cost.unit}`
                          : "Not available yet"}
                      </dd>
                    </div>
                  </dl>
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
          Spending includes only approved expenses. Results are
          based on verified target updates. Dates are shown in AD.
          Numbers here are sample data.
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
              <Pill
                label={detail.status}
                tone={statusTone[detail.status]}
              />
              <Pill label="View only" tone="blue" />
            </div>

            <p className="text-xs text-slate-600">
              {detail.summary}
            </p>

            {/* Project Financial Overview */}
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                1. Project Financial Overview
              </h4>

              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-[10px] font-semibold uppercase text-slate-400">
                    Project budget
                  </dt>
                  <dd className="font-bold text-slate-900">
                    {npr(detail.budget)}
                  </dd>
                </div>

                <div>
                  <dt className="text-[10px] font-semibold uppercase text-slate-400">
                    Approved spending
                  </dt>
                  <dd className="font-bold text-slate-900">
                    {npr(detail.approvedSpending)}
                  </dd>
                </div>

                <div>
                  <dt className="text-[10px] font-semibold uppercase text-slate-400">
                    Budget used
                  </dt>
                  <dd className="font-bold text-slate-900">
                    {percentageOf(
                      detail.approvedSpending,
                      detail.budget
                    )}%
                  </dd>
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
                    <span className="text-slate-500">
                      Overall approved progress
                    </span>

                    <span className="font-bold text-slate-900">
                      {detail.progress}%
                    </span>
                  </div>

                  <ProgressBar
                    value={detail.progress}
                    label={`${detail.name} progress`}
                  />
                </div>

                {detail.targets.length === 0 ? (
                  <p className="py-3 text-center text-slate-500">
                    No verified targets available yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200/60">
                    {detail.targets.map((target) => (
                      <li
                        key={target.id}
                        className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                      >
                        <span className="min-w-0 truncate font-semibold text-slate-800">
                          {target.title}
                        </span>

                        <span className="shrink-0 text-slate-600">
                          {target.actual.toLocaleString()} /{" "}
                          {target.target.toLocaleString()}{" "}
                          {target.unit}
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

            {/* Project Timeline */}
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                3. Project Timeline
              </h4>

              <dl className="grid grid-cols-3 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                <div>
                  <dt className="text-[10px] font-semibold uppercase text-slate-400">
                    Start
                  </dt>
                  <dd className="font-semibold text-slate-900">
                    {fmtDate(detail.startDate)}
                  </dd>
                </div>

                <div>
                  <dt className="text-[10px] font-semibold uppercase text-slate-400">
                    End
                  </dt>
                  <dd className="font-semibold text-slate-900">
                    {fmtDate(detail.endDate)}
                  </dd>
                </div>

                <div>
                  <dt className="text-[10px] font-semibold uppercase text-slate-400">
                    Time passed
                  </dt>
                  <dd className="font-semibold text-slate-900">
                    {detail.timePassed === null
                      ? "Not started"
                      : `${detail.timePassed}%`}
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
