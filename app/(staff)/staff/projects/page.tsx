"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FolderKanban,
  Target,
  CheckCircle2,
  MapPin,
  User,
  Mail,
  TrendingUp,
  ChevronRight,
} from "lucide-react";
import StaffTopBar from "@/components/Staff/StaffTopBar";
import StatCard from "@/components/StatCard";
import {
  getStaffProjectsData,
  type StaffProjectsData,
} from "@/app/actions/staff/projects";

export default function StaffProjectsPage() {
  const [data, setData] = useState<StaffProjectsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await getStaffProjectsData();
      if (cancelled) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setData(result.data);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="flex flex-col min-h-screen bg-slate-50">
        <StaffTopBar title="My Assigned Projects" subtitle="Project profiles" />
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-bold text-slate-900">{error}</p>
          </div>
        </main>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col min-h-screen bg-slate-50">
        <StaffTopBar title="My Assigned Projects" subtitle="Assigned project profiles" />
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-4">
          <div className="h-24 w-full animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-72 w-full animate-pulse rounded-2xl bg-slate-200/70" />
        </main>
      </div>
    );
  }

  const { projects, summary } = data;
  const {
    totalProjects,
    averageProgress: avgProgress,
    totalTargets: totalTargetsTracked,
    stationLabel,
    stationDetail,
  } = summary;

  const filteredProjects = projects.filter((p) => {
    const matchSelected =
      selectedProjectId === "All" || p.id === selectedProjectId;
    const matchSearch =
      !searchQuery ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchSelected && matchSearch;
  });

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <StaffTopBar
        title="My Assigned Projects"
        subtitle="Review project objectives, target indicator milestones, and your field activities."
        onSearch={(q) => setSearchQuery(q)}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Assigned Projects"
            value={totalProjects}
            subtitle="Active field deployments"
            icon={<FolderKanban className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="Average Progress"
            value={`${avgProgress}%`}
            subtitle="Project delivery milestone"
            icon={<TrendingUp className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Target Indicators"
            value={totalTargetsTracked}
            subtitle="Tracked across projects"
            icon={<Target className="h-5 w-5" />}
            tone="purple"
          />
          <StatCard
            label="Field Station"
            value={stationLabel}
            subtitle={stationDetail}
            icon={<MapPin className="h-5 w-5" />}
            tone="amber"
          />
        </div>

        {/* Filter Navigation */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 pb-3">
          <button
            type="button"
            onClick={() => setSelectedProjectId("All")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              selectedProjectId === "All"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            All Projects ({projects.length})
          </button>
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProjectId(p.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                selectedProjectId === p.id
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              {p.code}: {p.name}
            </button>
          ))}
        </div>

        {/* Projects List */}
        <div className="space-y-8">
          {filteredProjects.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-bold text-slate-900">
                No projects match this filter.
              </p>
            </div>
          )}
          {filteredProjects.map((project) => {
            const projectActivities = project.activities;

            return (
              <div
                key={project.id}
                className="rounded-3xl border border-slate-200/80 bg-white shadow-xs overflow-hidden transition hover:shadow-md"
              >
                {/* Project Header Banner */}
                <div className="border-b border-slate-100 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-6 text-white">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                          {project.code}
                        </span>
                        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
                          {project.category}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-slate-400">
                          <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                          {project.locationLine}
                        </span>
                      </div>

                      <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                        {project.name}
                      </h2>
                      <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
                        {project.description}
                      </p>
                    </div>

                    {/* Progress Circle / Badge */}
                    <div className="rounded-2xl bg-white/10 border border-white/10 p-4 text-center shrink-0 min-w-32">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
                        Project Progress
                      </span>
                      <span className="text-3xl font-extrabold text-white">
                        {project.progress}%
                      </span>
                      <span className="text-[10px] text-slate-300 block mt-0.5">
                        {project.startDate} - {project.endDate}
                      </span>
                    </div>
                  </div>

                  {/* Staff Role Callout */}
                  <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-400">Your Assigned Role:</span>
                      <span className="font-bold text-emerald-300 bg-emerald-900/60 rounded-md px-2 py-0.5">
                        {project.staffRole}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        PM: <strong>{project.projectManager}</strong>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {project.pmEmail}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Project Body: Objectives, Targets, Activities */}
                <div className="p-6 space-y-6">
                  {/* 1. Project Objectives Checklist */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Project Strategic Objectives
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {project.objectives.map((obj, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                        >
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="font-medium text-slate-700 leading-snug">
                            {obj}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 2. Target Indicators (Target vs Actual) */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Target Indicators & Achievements ({project.targets.length})
                      </h3>
                      <span className="text-xs text-slate-400 font-medium">
                        PM Verified Field Outcomes
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {project.targets.map((tgt, i) => {
                        const badgeCls =
                          tgt.status === "Achieved"
                            ? "bg-emerald-100 text-emerald-800"
                            : tgt.status === "Delayed"
                            ? "bg-rose-100 text-rose-800"
                            : tgt.status === "Not Started"
                            ? "bg-slate-100 text-slate-700"
                            : tgt.status === "In Progress"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-blue-100 text-blue-800";
                        const barCls =
                          tgt.status === "Achieved"
                            ? "bg-emerald-500"
                            : tgt.status === "Delayed"
                            ? "bg-rose-500"
                            : tgt.status === "Not Started"
                            ? "bg-slate-300"
                            : tgt.status === "In Progress"
                            ? "bg-amber-500"
                            : "bg-blue-600";

                        return (
                          <div
                            key={i}
                            className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2.5 shadow-2xs"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badgeCls}`}
                              >
                                {tgt.status}
                              </span>
                              <span className="font-extrabold text-slate-900">
                                {tgt.progressPercent}%
                              </span>
                            </div>

                            <div>
                              <h4 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                                {tgt.indicator}
                              </h4>
                              <p className="text-base font-extrabold text-slate-900 mt-1">
                                {tgt.actual} / {tgt.target}{" "}
                                <span className="text-xs text-slate-500 font-medium">
                                  {tgt.unit}
                                </span>
                              </p>
                            </div>

                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${barCls}`}
                                style={{ width: `${Math.min(100, tgt.progressPercent)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. Assigned Activities in this Project */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Your Field Activities in this Project ({projectActivities.length})
                      </h3>
                      <Link
                        href="/staff/activities"
                        className="text-xs font-bold text-emerald-600 hover:text-emerald-700"
                      >
                        Go to My Activities
                      </Link>
                    </div>

                    <div className="space-y-2">
                      {projectActivities.map((act) => (
                        <div
                          key={act.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 hover:bg-slate-50 transition"
                        >
                          <div className="flex items-center gap-3">
                            <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                              {act.code}
                            </span>
                            <div>
                              <h5 className="text-xs font-bold text-slate-900">
                                {act.title}
                              </h5>
                              <p className="text-[11px] text-slate-500">
                                Target: {act.targetIndicator} • Due {act.dueDate}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 self-end sm:self-auto">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                act.status === "Completed"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : act.status === "Needs Correction"
                                  ? "bg-rose-100 text-rose-800"
                                  : act.status === "Pending Review"
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-blue-100 text-blue-800"
                              }`}
                            >
                              {act.status}
                            </span>
                            <Link
                              href={`/staff/activities?code=${act.code}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:border-emerald-300"
                            >
                              <span>Update</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
