"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Clock,
  ExternalLink,
  FileText,
  ImageIcon,
  Layers,
  Target,
  TrendingUp,
} from "lucide-react";

import {
  getDonorResultsData,
  type DonorResultProjectStatus,
  type DonorResultsData,
  type DonorTargetLevel,
  type DonorVerifiedTarget,
  type DonorVisibleEvidence,
} from "@/app/actions/donor/results";
import { npr } from "@/lib/format";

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

const statusTone: Record<DonorResultProjectStatus, PillTone> = {
  Planned: "blue",
  Ongoing: "green",
  Completed: "slate",
  "On Hold": "slate",
  Cancelled: "slate",
};

function targetStatusPill(
  target: DonorVerifiedTarget
): { label: string; tone: PillTone } {
  if (target.status === "Achieved") return { label: "Achieved", tone: "green" };
  if (target.status === "Delayed") return { label: "Delayed", tone: "amber" };
  if (target.status === "Not Started") return { label: "Not Started", tone: "slate" };
  return { label: "In Progress", tone: "blue" };
}

const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default function DonorResultsPage() {
  const [data, setData] = useState<DonorResultsData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [projectFilter, setProjectFilter] = useState("All");
  const [levelFilter, setLevelFilter] = useState<"All" | DonorTargetLevel>("All");
  const [evidenceTarget, setEvidenceTarget] = useState<DonorVerifiedTarget | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{
    activityLabel: string;
    evidence: DonorVisibleEvidence;
  } | null>(null);

  useEffect(() => {
    let active = true;
    getDonorResultsData()
      .then((res) => {
        if (!active) return;
        setData(res);
        setLoadError(null);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load verified project results. Please try again.");
      });
    return () => {
      active = false;
    };
  }, []);

  const projects = useMemo(() => data?.projects ?? [], [data]);

  const scope =
    projectFilter === "All"
      ? projects
      : projects.filter((project) => project.id === projectFilter);

  const visibleTargets = scope.flatMap((project) =>
    project.targets.filter(
      (target) => levelFilter === "All" || target.level === levelFilter
    )
  );

  const achieved = visibleTargets.filter(
    (target) => target.status === "Achieved"
  ).length;

  const inProgress = visibleTargets.filter(
    (target) => target.status === "In Progress" || target.status === "Delayed"
  ).length;

  const notStartedTargets = visibleTargets.filter(
    (target) => target.status === "Not Started"
  ).length;

  const startedProjects = scope.filter((project) => project.status !== "Planned");
  const averageProgress = startedProjects.length
    ? Math.round(
        (startedProjects.reduce((total, project) => total + project.progress, 0) /
          startedProjects.length) *
          10
      ) / 10
    : 0;

  if (loadError) {
    return (
      <>
        <PageHeader
          title="Results"
          subtitle="Track the verified targets and achievements of the projects you support."
          organizationName={data?.donor.organizationName}
        />
        <main className="p-6 sm:p-8">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs font-semibold text-rose-700">
            {loadError}
          </div>
        </main>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <PageHeader
          title="Results"
          subtitle="Track the verified targets and achievements of the projects you support."
        />
        <main className="p-6 sm:p-8 text-sm text-slate-500">
          Loading verified project results...
        </main>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Results"
        subtitle="Track the verified targets and achievements of the projects you support."
        organizationName={data.donor.organizationName}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        <ViewOnlyBanner>
          Only actual results approved by the organization&apos;s Project Manager are shown.
          Updates waiting for approval or sent back for correction are never counted or shown.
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
            onChange={(value) => setLevelFilter(value as "All" | DonorTargetLevel)}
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
            <p className="text-xs font-medium text-emerald-700">Achieved</p>
            <p className="mt-1 text-2xl font-bold text-emerald-800">{achieved}</p>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <p className="text-xs font-medium text-blue-700">In Progress / Delayed</p>
            <p className="mt-1 text-2xl font-bold text-blue-800">{inProgress}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-600">Not Started</p>
            <p className="mt-1 text-2xl font-bold text-slate-800">{notStartedTargets}</p>
          </div>
        </section>

        {/* Project Results */}
        {scope.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-bold text-slate-900">
              No supported projects found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Verified project targets and evidence will appear once you are linked to a project.
            </p>
          </section>
        ) : (
          <div className="space-y-5">
            {scope.map((project) => {
              const rows = project.targets.filter(
                (target) => levelFilter === "All" || target.level === levelFilter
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
                          {project.organizationName} · {project.sector} · {project.location}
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
                        <strong className="text-slate-900">{project.targets.length}</strong>
                      </span>

                      <span>
                        Achieved{" "}
                        <strong className="text-emerald-700">
                          {project.targets.filter((target) => target.status === "Achieved").length}
                        </strong>
                      </span>

                      <span>
                        Verified Cost per Result{" "}
                        <strong className="text-slate-900">
                          {project.verifiedCostPerResult
                            ? `${npr(project.verifiedCostPerResult.amount)} per ${project.verifiedCostPerResult.unit}`
                            : "N/A"}
                        </strong>
                      </span>

                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {project.timePassed === null
                          ? "Not started yet"
                          : `${project.timePassed}% of the period has passed`}
                      </span>

                      {weightTotal !== 100 && project.targets.length > 0 && (
                        <span className="font-semibold text-amber-700">
                          Target weights add up to {weightTotal}%, not 100%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Target Table */}
                  {rows.length === 0 ? (
                    <p className="px-6 py-8 text-center text-xs text-slate-500">
                      {project.targets.length === 0
                        ? "No targets defined for this project yet."
                        : `No ${levelFilter.toLowerCase()} targets in this project.`}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[820px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                            <th className="py-3 pl-6 pr-4">Target</th>
                            <th className="py-3 pr-4">Planned</th>
                            <th className="py-3 pr-4">Approved Actual</th>
                            <th className="py-3 pr-4">Remaining</th>
                            <th className="py-3 pr-4">Progress</th>
                            <th className="py-3 pr-4">Status</th>
                            <th className="py-3 pr-6 text-right">Evidence</th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                          {rows.map((target) => {
                            const status = targetStatusPill(target);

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
                                      tone={target.level === "Outcome" ? "violet" : "slate"}
                                    />
                                    <span className="text-[10px] font-semibold text-slate-500">
                                      Weight {target.weight}%
                                    </span>
                                    {target.deadline && (
                                      <span className="text-[10px] text-slate-400">
                                        · Due {fmtDate(target.deadline)}
                                      </span>
                                    )}
                                  </div>
                                </td>

                                <td className="whitespace-nowrap py-3.5 pr-4 text-xs font-semibold text-slate-900">
                                  {target.target.toLocaleString()} {target.unit}
                                </td>

                                <td className="whitespace-nowrap py-3.5 pr-4 text-xs font-bold text-emerald-700">
                                  {target.actual.toLocaleString()} {target.unit}
                                </td>

                                <td className="whitespace-nowrap py-3.5 pr-4 text-xs font-medium text-slate-700">
                                  {target.remaining.toLocaleString()} {target.unit}
                                </td>

                                <td className="py-3.5 pr-4">
                                  <div className="w-36">
                                    <p className="mb-1 text-xs font-bold text-slate-900">
                                      {target.achievementPct}%
                                      {target.achievementPct > 100 ? " (above target)" : ""}
                                    </p>

                                    <ProgressBar
                                      value={target.achievementPct}
                                      tone={target.actual >= target.target ? "green" : "blue"}
                                      label={`${target.title} approved progress`}
                                    />
                                  </div>
                                </td>

                                <td className="py-3.5 pr-4">
                                  <Pill label={status.label} tone={status.tone} />
                                </td>

                                <td className="py-3.5 pr-6 text-right">
                                  {target.evidence.length > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setEvidenceTarget(target)}
                                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                                    >
                                      <FileText className="h-3 w-3" />
                                      {target.evidence.length}{" "}
                                      {target.evidence.length === 1 ? "item" : "items"}
                                    </button>
                                  ) : (
                                    <span className="text-xs text-slate-400">None yet</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Verified Activity Photos & Evidence */}
                  {project.activities.length > 0 && (
                    <div className="border-t border-slate-100 bg-slate-50/40 px-6 py-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                            <ImageIcon className="h-4 w-4 text-emerald-600" />
                            <span>Verified Activity Photos & Evidence</span>
                          </h4>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Manager-confirmed field photos and supporting documents from project activities.
                          </p>
                        </div>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          {project.activities.reduce((sum, a) => sum + a.photos.length, 0)} photo(s) ·{" "}
                          {project.activities.reduce((sum, a) => sum + a.documents.length, 0)} document(s)
                        </span>
                      </div>

                      <div className="space-y-4">
                        {project.activities.map((act) => (
                          <div
                            key={act.id}
                            className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                                  {act.code}
                                </span>
                                <span className="text-xs font-bold text-slate-900">
                                  {act.title}
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-500">{act.location}</span>
                            </div>

                            {act.photos.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {act.photos.map((photo) => (
                                  <button
                                    key={photo.id}
                                    type="button"
                                    onClick={() =>
                                      setPreviewPhoto({
                                        activityLabel: `${act.code} · ${act.title}`,
                                        evidence: photo,
                                      })
                                    }
                                    className="group overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50 text-left transition hover:border-emerald-300 hover:shadow-sm cursor-pointer"
                                  >
                                    <div className="relative h-40 w-full overflow-hidden bg-slate-200">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={photo.url}
                                        alt={photo.title}
                                        loading="lazy"
                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                      />
                                      <span className="absolute right-2 top-2 rounded-full bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                                        Verified Photo
                                      </span>
                                    </div>
                                    <div className="p-3 space-y-1">
                                      <p className="text-xs font-bold text-slate-900 truncate">
                                        {photo.title}
                                      </p>
                                      {photo.caption && (
                                        <p className="text-[11px] text-slate-600 line-clamp-2">
                                          {photo.caption}
                                        </p>
                                      )}
                                      <p className="text-[10px] text-slate-400">
                                        {fmtDate(photo.date)} · {photo.location}
                                      </p>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}

                            {act.documents.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {act.documents.map((doc) => (
                                  <a
                                    key={doc.id}
                                    href={doc.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 transition"
                                  >
                                    <FileText className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate max-w-[200px]">{doc.title}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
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
              <strong>Output</strong> means what the project delivered, such as people trained or facilities built.
            </li>
            <li>
              <strong>Outcome</strong> means the change achieved, such as improved knowledge or access to services.
            </li>
            <li>
              Each target compares its planned value with the Project Manager-approved actual value.
            </li>
            <li>
              A target can exceed 100% when its approved actual is higher than the planned value.
            </li>
            <li>
              Submissions waiting for Project Manager review or sent back for correction are not counted.
            </li>
          </ul>
        </section>
      </main>

      {/* Evidence Details Modal */}
      {evidenceTarget && (
        <Modal
          title={evidenceTarget.title}
          subtitle={`${evidenceTarget.code} · Manager-verified evidence`}
          onClose={() => setEvidenceTarget(null)}
        >
          {evidenceTarget.evidence.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-500">
              No verified evidence available.
            </p>
          ) : (
            <ul className="space-y-2.5 max-h-[60vh] overflow-y-auto">
              {evidenceTarget.evidence.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3"
                >
                    <div className="flex items-start gap-3 min-w-0">
                      {ev.fileType === "PHOTO" ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewPhoto({
                              activityLabel: `${evidenceTarget.code} · ${evidenceTarget.title}`,
                              evidence: ev,
                            })
                          }
                          className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 cursor-pointer"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ev.url}
                            alt={ev.title}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                          <FileText className="h-5 w-5" />
                        </span>
                      )}

                    <div className="min-w-0 text-xs">
                      <p className="font-bold text-slate-900 truncate">{ev.title}</p>
                      {ev.caption && (
                        <p className="text-slate-600 mt-0.5">{ev.caption}</p>
                      )}
                      <p className="text-slate-400 mt-0.5">
                        {fmtDate(ev.date)} · {ev.location}
                      </p>
                    </div>
                  </div>

                  <a
                    href={ev.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    <span>Open</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-[11px] text-slate-400">
            Only evidence verified by the organization&apos;s Project Manager is shown here.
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

      {/* Activity Photo Lightbox Modal */}
      {previewPhoto && (
        <Modal
          title={previewPhoto.evidence.title}
          subtitle={previewPhoto.activityLabel}
          onClose={() => setPreviewPhoto(null)}
        >
          <div className="space-y-3">
            <div className="flex max-h-[60vh] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewPhoto.evidence.url}
                alt={previewPhoto.evidence.title}
                className="max-h-[55vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
            {previewPhoto.evidence.caption && (
              <p className="text-xs text-slate-700">{previewPhoto.evidence.caption}</p>
            )}
            <p className="text-[11px] text-slate-500">
              Verified date: {fmtDate(previewPhoto.evidence.date)} · {previewPhoto.evidence.location}
            </p>
            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <a
                href={previewPhoto.evidence.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open full image
              </a>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
