"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ListTodo,
  Clock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  FolderKanban,
  ArrowRight,
  Upload,
  Files,
  Eye,
  ChevronRight,
  TrendingUp,
  MapPin,
  Sparkles,
  ShieldAlert,
  User,
  Lock,
} from "lucide-react";
import StaffTopBar from "@/components/Staff/StaffTopBar";
import StatCard from "@/components/StatCard";
import {
  getStaffDashboardData,
  type StaffDashboardData,
} from "@/app/actions/staff/dashboard";

export default function StaffDashboardPage() {
  const [data, setData] = useState<StaffDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await getStaffDashboardData();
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
        <StaffTopBar title="Field Staff Dashboard" subtitle="Field work overview" />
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
        <StaffTopBar title="Field Staff Dashboard" subtitle="Loading your field work..." />
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-4">
          <div className="h-40 w-full animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-28 w-full animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-64 w-full animate-pulse rounded-2xl bg-slate-200/70" />
        </main>
      </div>
    );
  }

  const { profile, counts, activities, correction, deadlines, projects, activeProjectCount } = data;
  const {
    totalAssigned,
    inProgress: inProgressCount,
    pendingReview: pendingReviewCount,
    completed: completedCount,
    needsCorrection: needsCorrectionCount,
  } = counts;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <StaffTopBar
        title="Field Staff Dashboard"
        subtitle={`Welcome back, ${profile.name}. Track your field assignments, enter actual results, and upload verified evidence.`}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {/* ==================================================================== */}
        {/* 1. Welcome + Staff Profile Section                                   */}
        {/* ==================================================================== */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 p-6 sm:p-7 text-white shadow-sm border border-emerald-900/40">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Profile Avatar + Persona Meta + Welcome Message */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="relative shrink-0">
                {profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover ring-2 ring-emerald-400/40 shadow-md"
                  />
                ) : (
                  <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-emerald-600 font-extrabold text-white text-xl ring-2 ring-emerald-400/40 shadow-md">
                    {profile.initials}
                  </div>
                )}
                <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-slate-900">
                  <span className="h-2 w-2 rounded-full bg-white" />
                </span>
              </div>

              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                    <MapPin className="h-3 w-3" />
                    <span>Assigned Station: {profile.location || "Station not set"}</span>
                  </span>
                  <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                    {profile.jobTitle}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Namaste, {profile.name}!
                </h2>

                <p className="text-sm text-emerald-100/90 leading-relaxed">
                  You are currently assigned to <span className="font-semibold text-white">{activeProjectCount} {activeProjectCount === 1 ? "project" : "projects"}</span>. Continue tracking your field activities, submitting actual results, and uploading verified evidence.
                </p>
              </div>
            </div>

            {/* Quick Staff Action Buttons */}
            <div className="flex flex-wrap sm:flex-nowrap lg:flex-col gap-2.5 shrink-0">
              <Link
                href="/staff/activities"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 transition hover:bg-emerald-50 shadow-sm"
              >
                <Upload className="h-4 w-4 text-emerald-600" />
                <span>Submit Evidence</span>
              </Link>
              <Link
                href="/staff/documents"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600/70 border border-emerald-400/30 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-600 shadow-sm"
              >
                <Files className="h-4 w-4" />
                <span>My Documents</span>
              </Link>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 2. Correction Requested Banner (Prominent & Linked to Needs Action)  */}
        {/* ==================================================================== */}
        {correction && (
          <section className="rounded-2xl border-2 border-rose-300 bg-rose-50/90 p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
                  <AlertCircle className="h-6 w-6" />
                </span>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white uppercase tracking-wider shadow-xs">
                      Correction Requested
                    </span>
                    <span className="rounded-md bg-rose-100 border border-rose-200 px-2 py-0.5 text-xs font-bold text-rose-900">
                      {correction.code}
                    </span>
                    <span className="text-xs font-bold text-slate-800">
                      {correction.title}
                    </span>
                    <span className="text-xs text-rose-700 font-medium">
                      • Due: {correction.dueDate}{correction.dueLabel ? ` (${correction.dueLabel})` : ""}
                    </span>
                  </div>

                  <div className="rounded-xl bg-white/80 border border-rose-200 p-3 text-xs text-rose-950">
                    <p className="font-semibold text-rose-900 mb-0.5 flex items-center gap-1.5">
                      <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                      <span>{correction.projectManager}&apos;s Review Note:</span>
                    </p>
                    <p className="text-rose-800 leading-relaxed font-medium">
                      &ldquo;{correction.note}&rdquo;
                    </p>
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex sm:flex-col justify-end">
                <Link
                  href={correction.actionUrl}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-rose-700 shadow-sm"
                >
                  <span>Fix & Resubmit Evidence</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* ==================================================================== */}
        {/* 3. Field Work Overview Cards (5 StatCards Aligned to Sakshya Specs) */}
        {/* ==================================================================== */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Field Work Overview
              </h3>
              <p className="text-xs text-slate-400 font-medium">
                Live counts across assigned field operations
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              Station: {profile.location || "Not set"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <StatCard
              label="Assigned Tasks"
              value={totalAssigned}
              subtitle="Total tasks assigned to you"
              icon={<ListTodo className="h-5 w-5" />}
              tone="blue"
            />
            <StatCard
              label="In Progress"
              value={inProgressCount}
              subtitle="Active field work"
              icon={<Clock className="h-5 w-5" />}
              tone="amber"
            />
            <StatCard
              label="Pending Review"
              value={pendingReviewCount}
              subtitle="Awaiting PM review"
              icon={<Sparkles className="h-5 w-5" />}
              tone="purple"
            />
            <StatCard
              label="Completed"
              value={completedCount}
              subtitle="Verified & confirmed"
              icon={<CheckCircle2 className="h-5 w-5" />}
              tone="emerald"
            />
            <StatCard
              label="Needs Action"
              value={needsCorrectionCount}
              subtitle={needsCorrectionCount > 0 ? "Correction requested" : "All clear"}
              icon={<AlertCircle className="h-5 w-5" />}
              tone={needsCorrectionCount > 0 ? "rose" : "slate"}
            />
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 4. My Active Activities (Displaying all 5 assigned activities)       */}
        {/* ==================================================================== */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <ListTodo className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  My Active Activities
                </h3>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  {activities.length} Assigned
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                All {activities.length} field tasks assigned to you. Enter progress updates and upload field evidence for PM review.
              </p>
            </div>

            <Link
              href="/staff/activities"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:underline shrink-0"
            >
              <span>View in Activities Hub ({activities.length})</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-3.5">
            {activities.length === 0 && (
              <p className="text-xs text-slate-500">
                No activities are assigned to you yet.
              </p>
            )}
            {activities.map((activity) => {
              const percent =
                activity.targetValue > 0
                  ? Math.min(100, Math.round((activity.currentActual / activity.targetValue) * 100))
                  : 0;

              // Distinct status badge styling
              const statusBadgeCls =
                activity.status === "Completed"
                  ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                  : activity.status === "Pending Review"
                  ? "bg-purple-100 text-purple-800 border-purple-200"
                  : activity.status === "Needs Correction"
                  ? "bg-rose-100 text-rose-800 border-rose-200 font-extrabold"
                  : "bg-blue-100 text-blue-800 border-blue-200";

              return (
                <div
                  key={activity.id}
                  className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-xl border p-4.5 transition hover:shadow-xs ${
                    activity.status === "Needs Correction"
                      ? "border-rose-200 bg-rose-50/30"
                      : "border-slate-200/90 bg-white"
                  }`}
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                        {activity.code}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeCls}`}
                      >
                        {activity.status}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">
                        • {activity.projectName}
                      </span>
                      {activity.status === "Pending Review" && (
                        <span className="rounded-md bg-purple-50 border border-purple-200 px-2 py-0.5 text-[11px] font-semibold text-purple-700">
                          Submitted for PM Confirmation
                        </span>
                      )}
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-slate-900 leading-snug">
                        {activity.title}
                      </h4>
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                        {activity.description}
                      </p>
                    </div>

                    {/* Target Indicator Progress & Location */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-w-2xl">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-600 truncate">
                            {activity.targetIndicator}
                          </span>
                          <span className="text-slate-900 font-bold shrink-0 ml-2">
                            {activity.currentActual} / {activity.targetValue} {activity.unit} ({percent}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              activity.status === "Completed"
                                ? "bg-emerald-500"
                                : percent > 50
                                ? "bg-blue-600"
                                : percent > 0
                                ? "bg-amber-500"
                                : "bg-slate-300"
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500 sm:justify-end sm:gap-4">
                        <span className="truncate flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                          <span>{activity.location}</span>
                        </span>
                        <span className="shrink-0 font-medium">
                          {activity.status === "Pending Review" ? (
                            <span className="text-purple-700 font-semibold">
                              Due: {activity.dueDate} (Under Review)
                            </span>
                          ) : (
                            <span>Due: {activity.dueDate}</span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions for this activity */}
                  <div className="flex flex-wrap sm:flex-nowrap lg:flex-col gap-2 shrink-0 lg:items-end justify-between border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                    <Link
                      href={`/staff/activities?code=${activity.code}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Details & Updates</span>
                    </Link>

                    {activity.status === "Needs Correction" && (
                      <Link
                        href={`/staff/activities?code=${activity.code}&submit=true`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-rose-700 shadow-xs"
                      >
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>Fix & Resubmit</span>
                      </Link>
                    )}

                    {activity.status === "In Progress" && (
                      <Link
                        href={`/staff/activities?code=${activity.code}&submit=true`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 shadow-xs"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Submit Result</span>
                      </Link>
                    )}

                    {activity.status === "Pending Review" && (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-purple-50 border border-purple-200 px-3 py-2 text-xs font-semibold text-purple-700">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Awaiting PM</span>
                      </span>
                    )}

                    {activity.status === "Completed" && (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Verified</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 5. Upcoming Deadlines (Closest Deadlines Highlighted)                */}
        {/* ==================================================================== */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-amber-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Upcoming Deadlines
                </h3>
                <p className="text-xs text-slate-500">
                  Priority operational deadlines, nearest due date first.
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {deadlines.length === 0
                ? "No upcoming deadlines"
                : `${deadlines.length} task${deadlines.length === 1 ? "" : "s"} due soon`}
            </span>
          </div>

          {deadlines.length === 0 && (
            <p className="text-xs text-slate-500">
              No upcoming deadlines for your activities.
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {deadlines.map((item) => (
              <div
                key={item.code}
                className={`flex flex-col justify-between rounded-xl border p-4 transition hover:shadow-xs space-y-3 ${
                  item.urgencyTone === "rose"
                    ? "border-rose-200 bg-rose-50/40"
                    : item.urgencyTone === "amber"
                    ? "border-amber-200 bg-amber-50/40"
                    : "border-blue-200 bg-blue-50/30"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-white/90 border border-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700 shadow-2xs">
                      {item.code}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        item.urgencyTone === "rose"
                          ? "bg-rose-600 text-white"
                          : item.urgencyTone === "amber"
                          ? "bg-amber-600 text-white"
                          : "bg-blue-600 text-white"
                      }`}
                    >
                      {item.dueLabel} • {item.urgency}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.projectName}
                    </p>
                  </div>

                  <div className="text-xs text-slate-600 space-y-0.5 pt-1">
                    <p className="flex items-center gap-1.5 font-medium">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <span>Due Date: <strong className="text-slate-800">{item.dueDate}</strong></span>
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      <span className="truncate">{item.location}</span>
                    </p>
                    <p className="text-[11px] font-medium text-slate-600">
                      Target: {item.targetText}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/60">
                  <Link
                    href={item.actionUrl}
                    className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold shadow-2xs transition ${
                      item.urgencyTone === "rose"
                        ? "bg-rose-600 text-white hover:bg-rose-700"
                        : item.urgencyTone === "amber"
                        ? "bg-amber-600 text-white hover:bg-amber-700"
                        : "bg-blue-600 text-white hover:bg-blue-700"
                    }`}
                  >
                    <span>{item.actionText}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 6. Assigned Projects (Explicitly View-Only for Field Staff)           */}
        {/* ==================================================================== */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-emerald-600" />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Assigned Projects
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    <Lock className="h-3 w-3 text-slate-400" />
                    <span>View-Only</span>
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Projects assigned to your station. Staff can view progress and objectives; project scope is governed by the PM.
                </p>
              </div>
            </div>

            <Link
              href="/staff/projects"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:underline shrink-0"
            >
              <span>View Full Project Profiles</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-3.5 transition hover:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 uppercase tracking-wider">
                        {proj.code}
                      </span>
                      <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {proj.category}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">
                      {proj.name}
                    </h4>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="flex items-center gap-1 text-emerald-700">
                      <TrendingUp className="h-4 w-4" />
                      <span className="text-base font-extrabold">{proj.progress}%</span>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500">
                      Project Progress
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                      style={{ width: `${proj.progress}%` }}
                    />
                  </div>
                </div>

                {/* Key Metadata Required by Staff */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-white rounded-lg p-3 border border-slate-200/70">
                  <div>
                    <span className="text-slate-400 text-[11px] block">Project Manager</span>
                    <span className="font-bold text-slate-800">{proj.projectManager}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px] block">Location</span>
                    <span className="font-semibold text-slate-700">{proj.location}</span>
                  </div>
                  <div className="sm:col-span-2 pt-1 border-t border-slate-100">
                    <span className="text-slate-400 text-[11px] block">Your Assigned Role</span>
                    <span className="font-semibold text-emerald-800">{proj.staffRole}</span>
                  </div>
                </div>

                {/* Key Indicators Preview */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    Key Target Indicators
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {proj.targets.slice(0, 2).map((tgt, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg bg-white p-2 border border-slate-100 text-[11px]"
                      >
                        <p className="text-slate-500 truncate">{tgt.indicator}</p>
                        <p className="font-bold text-slate-800 mt-0.5">
                          {tgt.actual} / {tgt.target} {tgt.unit} ({tgt.progressPercent}%)
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                  <span className="text-[11px] text-slate-500">
                    Duration: {proj.startDate} – {proj.endDate}
                  </span>
                  <Link
                    href={`/staff/projects#${proj.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700"
                  >
                    <span>View project & targets</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
