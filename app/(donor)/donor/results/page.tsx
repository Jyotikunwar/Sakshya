
"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Clock,
  FileText,
  Layers,
  Target,
  TrendingUp,
} from "lucide-react";

import {
  getDonorProjects,
  fmtDate,
  targetPct,
  type DonorTarget,
  type ProjectStatus,
  type TargetLevel,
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

const statusTone: Record<ProjectStatus, PillTone> = {
  Planned: "blue",
  Ongoing: "green",
  Completed: "slate",
};

function targetStatus(
  target: DonorTarget
): { label: string; tone: PillTone } {
  if (target.actual >= target.target) {
    return { label: "Achieved", tone: "green" };
  }

  if (target.actual === 0) {
    return { label: "Not started", tone: "slate" };
  }

  return { label: "In progress", tone: "blue" };
}

export default function DonorResultsPage() {
  const projects = useMemo(() => getDonorProjects(), []);

  const [projectFilter, setProjectFilter] = useState("All");
  const [levelFilter, setLevelFilter] =
    useState<"All" | TargetLevel>("All");

  const [evidenceTarget, setEvidenceTarget] =
    useState<DonorTarget | null>(null);

  // Only projects supported by this donor are included.
  const scope =
    projectFilter === "All"
      ? projects
      : projects.filter((project) => project.id === projectFilter);

  // Apply the selected target level.
  const visibleTargets = scope.flatMap((project) =>
    project.targets.filter(
      (target) =>
        levelFilter === "All" || target.level === levelFilter
    )
  );

  const achieved = visibleTargets.filter(
    (target) => target.actual >= target.target
  ).length;

  const inProgress = visibleTargets.filter(
    (target) => target.actual > 0 && target.actual < target.target
  ).length;

  const notStartedTargets = visibleTargets.filter(
    (target) => target.actual === 0
  ).length;

  // Average project progress, excluding projects that have not started.
  const startedProjects = scope.filter(
    (project) => project.status !== "Planned"
  );

  const averageProgress = startedProjects.length
    ? Math.round(
        (startedProjects.reduce(
          (total, project) => total + project.progress,
          0
        ) /
          startedProjects.length) *
          10
      ) / 10
    : 0;

  return (
    <>
      <PageHeader
        title="Results"
        subtitle="Track the verified targets and achievements of the projects you support."
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        <ViewOnlyBanner>
          Only actual results approved by the organization's Project
          Manager are shown. Updates waiting for approval are not
          included. Evidence details are provided for transparency.
        </ViewOnlyBanner>

        {/* Filters */}
        <section className="flex flex-wrap items-center gap-3">
          <FilterSelect
            label="Project"
            value={projectFilter}
            onChange={setProjectFilter}
            options={[
              { value: "All", label: "All Projects" },
              ...projects.map((project) => ({
                value: project.id,
                label: project.name,
              })),
            ]}
          />

          <FilterSelect
            label="Target Level"
            value={levelFilter}
            onChange={(value) =>
              setLevelFilter(value as "All" | TargetLevel)
            }
            options={[
              { value: "All", label: "Output and Outcome" },
              { value: "Output", label: "Output only" },
              { value: "Outcome", label: "Outcome only" },
            ]}
          />
        </section>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Projects"
            value={String(scope.length)}
            note="Projects you support"
            icon={<Layers className="h-5 w-5" />}
            tone="bg-blue-100 text-blue-700"
          />

          <SummaryCard
            label="Verified Targets"
            value={String(visibleTargets.length)}
            note="Approved target indicators"
            icon={<Target className="h-5 w-5" />}
            tone="bg-indigo-100 text-indigo-700"
          />

          <SummaryCard
            label="Targets Achieved"
            value={String(achieved)}
            note="Reached 100% or above"
            icon={<Award className="h-5 w-5" />}
            tone="bg-emerald-100 text-emerald-700"
          />

          <SummaryCard
            label="Average Progress"
            value={`${averageProgress}%`}
            note="Projects that have started"
            icon={<TrendingUp className="h-5 w-5" />}
            tone="bg-teal-100 text-teal-700"
          />
        </div>

        {/* Target Status Overview */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-medium text-emerald-700">
              Achieved
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-800">
              {achieved}
            </p>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <p className="text-xs font-medium text-blue-700">
              In Progress
            </p>
            <p className="mt-1 text-2xl font-bold text-blue-800">
              {inProgress}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-600">
              Not Started
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-800">
              {notStartedTargets}
            </p>
          </div>
        </section>

        {/* Project Results */}
        {scope.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-bold text-slate-900">
              No supported projects found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              There are no project results available for this selection.
            </p>
          </section>
        ) : (
          <div className="space-y-5">
            {scope.map((project) => {
              const rows = project.targets.filter(
                (target) =>
                  levelFilter === "All" ||
                  target.level === levelFilter
              );

              const weightTotal = project.targets.reduce(
                (total, target) => total + target.weight,
                0
              );

              return (
                <section
                  key={project.id}
                  className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs"
                >
                  {/* Project Header */}
                  <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">
                            {project.name}
                          </h3>

                          <Pill
                            label={project.status}
                            tone={statusTone[project.status]}
                          />
                        </div>

                        <p className="text-[11px] text-slate-400">
                          {project.sector} · {project.location}
                        </p>
                      </div>

                      <div className="flex w-full items-center gap-3 sm:w-64">
                        <div className="flex-1">
                          <ProgressBar
                            value={project.progress}
                            tone="green"
                            label={`${project.name} overall progress`}
                          />
                        </div>

                        <span className="text-xs font-bold text-emerald-700">
                          {project.progress}%
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
                      <span>
                        Verified targets{" "}
                        <strong className="text-slate-900">
                          {project.targets.length}
                        </strong>
                      </span>

                      <span>
                        Achieved{" "}
                        <strong className="text-emerald-700">
                          {
                            project.targets.filter(
                              (target) =>
                                target.actual >= target.target
                            ).length
                          }
                        </strong>
                      </span>

                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {project.timePassed === null
                          ? "Not started yet"
                          : `${project.timePassed}% of the period has passed`}
                      </span>

                      {weightTotal !== 100 && (
                        <span className="font-semibold text-amber-700">
                          Target weights add up to {weightTotal}%,
                          not 100%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Target Table */}
                  {rows.length === 0 ? (
                    <p className="px-6 py-8 text-center text-xs text-slate-500">
                      No {levelFilter.toLowerCase()} targets in this
                      project.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[800px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                            <th className="py-3 pl-6 pr-4">
                              Target
                            </th>
                            <th className="py-3 pr-4">
                              Planned
                            </th>
                            <th className="py-3 pr-4">
                              Approved Actual
                            </th>
                            <th className="py-3 pr-4">
                              Progress
                            </th>
                            <th className="py-3 pr-4">
                              Status
                            </th>
                            <th className="py-3 pr-6 text-right">
                              Evidence
                            </th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                          {rows.map((target) => {
                            const percentage = targetPct(target);
                            const status = targetStatus(target);

                            return (
                              <tr
                                key={target.id}
                                className="align-top transition-colors hover:bg-slate-50/60"
                              >
                                <td className="max-w-[280px] py-3.5 pl-6 pr-4">
                                  <p className="text-[11px] font-bold text-slate-500">
                                    {target.code}
                                  </p>

                                  <p className="text-xs font-bold leading-snug text-slate-900">
                                    {target.title}
                                  </p>

                                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                    <Pill
                                      label={target.level}
                                      tone={
                                        target.level === "Outcome"
                                          ? "violet"
                                          : "slate"
                                      }
                                    />

                                    <span className="text-[10px] font-semibold text-slate-500">
                                      Weight {target.weight}%
                                    </span>
                                  </div>
                                </td>

                                <td className="whitespace-nowrap py-3.5 pr-4 text-xs font-semibold text-slate-900">
                                  {target.target.toLocaleString()}{" "}
                                  {target.unit}
                                </td>

                                <td className="whitespace-nowrap py-3.5 pr-4 text-xs font-bold text-emerald-700">
                                  {target.actual.toLocaleString()}{" "}
                                  {target.unit}
                                </td>

                                <td className="py-3.5 pr-4">
                                  <div className="w-36">
                                    <p className="mb-1 text-xs font-bold text-slate-900">
                                      {percentage}%
                                      {percentage > 100
                                        ? " (above target)"
                                        : ""}
                                    </p>

                                    <ProgressBar
                                      value={percentage}
                                      tone={
                                        target.actual >= target.target
                                          ? "green"
                                          : "blue"
                                      }
                                      label={`${target.title} approved progress`}
                                    />
                                  </div>
                                </td>

                                <td className="py-3.5 pr-4">
                                  <Pill
                                    label={status.label}
                                    tone={status.tone}
                                  />
                                </td>

                                <td className="py-3.5 pr-6 text-right">
                                  {target.evidence.length > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEvidenceTarget(target)
                                      }
                                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                                    >
                                      <FileText className="h-3 w-3" />
                                      {target.evidence.length}{" "}
                                      {target.evidence.length === 1
                                        ? "item"
                                        : "items"}
                                    </button>
                                  ) : (
                                    <span className="text-xs text-slate-400">
                                      None listed
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {/* Explanation */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Understanding Project Results
          </h3>

          <ul className="mt-3 list-inside list-disc space-y-2 text-xs text-slate-600">
            <li>
              <strong>Output</strong> means what the project delivered,
              such as people trained or facilities built.
            </li>
            <li>
              <strong>Outcome</strong> means the change achieved,
              such as improved knowledge or access to services.
            </li>
            <li>
              Each target compares its planned value with the
              Project Manager-approved actual value.
            </li>
            <li>
              A target can exceed 100% when its approved actual is
              higher than the planned value.
            </li>
            <li>
              Updates waiting for the Project Manager's approval
              are not counted.
            </li>
          </ul>
        </section>

        <p className="text-xs text-slate-400">
          Dates are shown in AD. Results shown here are sample data.
        </p>
      </main>

      {/* Evidence Details Modal */}
      {evidenceTarget && (
        <Modal
          title={evidenceTarget.title}
          subtitle={`${evidenceTarget.code} · approved evidence`}
          onClose={() => setEvidenceTarget(null)}
        >
          {evidenceTarget.evidence.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-500">
              No evidence details available.
            </p>
          ) : (
            <ul className="space-y-2">
              {evidenceTarget.evidence.map((evidence, index) => (
                <li
                  key={`${evidence.title}-${index}`}
                  className="flex items-start gap-3 rounded-xl border border-slate-200/90 bg-white p-3"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                    <FileText className="h-5 w-5" />
                  </span>

                  <div className="min-w-0 text-xs">
                    <p className="font-bold text-slate-900">
                      {evidence.title}
                    </p>

                    <p className="text-slate-500">
                      {fmtDate(evidence.date)} · {evidence.location}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-[11px] text-slate-400">
            Only evidence approved by the Project Manager is listed.
            Actual photo and document access can be connected to the
            organization's approved evidence files.
          </p>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setEvidenceTarget(null)}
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
