"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import StatCard from "@/components/StatCard";
import StaffTopBar from "@/components/Staff/StaffTopBar";
import {
  CalendarDays,
  Clock3,
  CheckCircle2,
  CircleAlert,
  MapPin,
  LogIn,
  LogOut,
  Timer,
  CalendarCheck,
  Info,
} from "lucide-react";
import {
  getStaffAttendance,
  staffCheckIn,
  staffCheckOut,
  type AttendanceStatusUi,
  type StaffAttendanceData,
} from "@/app/actions/staff/attendance";

const TZ = "Asia/Kathmandu";

function formatTime(iso: string | null) {
  if (!iso) return "--:--";
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: TZ,
  });
}

function formatDateKey(key: string) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: TZ,
  });
}

function formatToday() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: TZ,
  });
}

function formatMinutes(minutes: number) {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${hours}h ${String(rest).padStart(2, "0")}m`;
}

function StatusBadge({ status }: { status: AttendanceStatusUi }) {
  const styles: Record<AttendanceStatusUi, string> = {
    Present: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Late: "bg-amber-50 text-amber-700 border-amber-200",
    "Half Day": "bg-blue-50 text-blue-700 border-blue-200",
    Absent: "bg-rose-50 text-rose-700 border-rose-200",
    Incomplete: "bg-orange-50 text-orange-700 border-orange-200",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function TimeCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: string;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        {icon}
        {title}
      </div>
      <p className="mt-2 text-xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function InfoRow({
  icon,
  iconStyle,
  label,
  value,
}: {
  icon: ReactNode;
  iconStyle: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className={`rounded-lg p-2 ${iconStyle}`}>{icon}</div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 text-sm font-medium text-slate-900">{value}</p>
      </div>
    </div>
  );
}

export default function AttendancePage() {
  const [data, setData] = useState<StaffAttendanceData | null>(null);
  const [month, setMonth] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [confirmEarlyCheckOut, setConfirmEarlyCheckOut] = useState(false);

  const load = useCallback(async (nextMonth?: string) => {
    setLoading(true);
    const result = await getStaffAttendance(nextMonth || undefined);
    if (!result.ok) {
      setError(result.error);
    } else {
      setError(null);
      setData(result.data);
      setMonth(result.data.month);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Live working time for the open day.
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  async function handleCheckIn() {
    setBusy(true);
    setError(null);
    const result = await staffCheckIn(month || undefined);
    if (!result.ok) setError(result.error);
    else setData(result.data);
    setBusy(false);
  }

  async function handleCheckOut() {
    setConfirmEarlyCheckOut(false);
    setBusy(true);
    setError(null);
    const result = await staffCheckOut(month || undefined);
    if (!result.ok) setError(result.error);
    else setData(result.data);
    setBusy(false);
  }

  function requestCheckOut() {
    if (liveMinutes < 240) {
      setConfirmEarlyCheckOut(true);
      return;
    }
    void handleCheckOut();
  }

  const today = data?.today ?? null;
  const isCheckedIn = Boolean(today?.checkIn);
  const isCheckedOut = Boolean(today?.checkOut);

  const liveMinutes =
    today && today.checkIn && !today.checkOut
      ? Math.max(0, Math.floor((clock - new Date(today.checkIn).getTime()) / 60000))
      : today?.minutesWorked ?? 0;

  const todayStatus: AttendanceStatusUi = today
    ? today.status
    : "Incomplete";

  return (
    <>
      <StaffTopBar
        title="Attendance"
        subtitle="Check in and check out each work day. Your hours are saved to the database."
        showSearch={true}
      />
      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        <div className="w-full space-y-6">
          <div className="flex justify-end">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-600 shadow-2xs">
              <CalendarDays className="h-4 w-4 text-slate-500" />
              {formatToday()}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            <CircleAlert className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && !data ? (
          <div className="space-y-4">
            <div className="h-56 w-full animate-pulse rounded-2xl bg-slate-200/70" />
            <div className="h-40 w-full animate-pulse rounded-2xl bg-slate-200/70" />
          </div>
        ) : data ? (
          <>
            {/* Today */}
            <div className="grid gap-6 xl:grid-cols-3">
              <section className="rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-2">
                <div className="flex flex-col justify-between gap-4 sm:flex-row">
                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      Today&apos;s Attendance
                    </p>
                    <h2 className="mt-2 text-xl font-semibold text-slate-900">
                      {isCheckedOut
                        ? "Attendance completed"
                        : isCheckedIn
                        ? "You are currently working"
                        : "You have not checked in yet"}
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      {isCheckedOut
                        ? "Your hours are saved for today."
                        : isCheckedIn
                        ? "Remember to check out when your work is finished."
                        : "Check in when you start your work."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    <StatusBadge status={todayStatus} />
                    {today?.isLate && todayStatus !== "Late" && (
                      <span className="inline-flex h-fit items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                        Late check-in
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-7 grid gap-4 sm:grid-cols-3">
                  <TimeCard
                    title="Check In"
                    value={formatTime(today?.checkIn ?? null)}
                    icon={<LogIn className="h-4 w-4" />}
                  />
                  <TimeCard
                    title="Check Out"
                    value={formatTime(today?.checkOut ?? null)}
                    icon={<LogOut className="h-4 w-4" />}
                  />
                  <TimeCard
                    title={isCheckedIn && !isCheckedOut ? "Working Now" : "Working Hours"}
                    value={formatMinutes(liveMinutes)}
                    icon={<Timer className="h-4 w-4" />}
                  />
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  {!isCheckedIn && (
                    <button
                      type="button"
                      onClick={handleCheckIn}
                      disabled={busy}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <LogIn className="h-4 w-4" />
                      {busy ? "Please wait..." : "Check In"}
                    </button>
                  )}

                  {isCheckedIn && !isCheckedOut && (
                    <button
                      type="button"
                      onClick={requestCheckOut}
                      disabled={busy}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <LogOut className="h-4 w-4" />
                      {busy ? "Please wait..." : "Check Out"}
                    </button>
                  )}

                  {isCheckedOut && (
                    <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                      <CheckCircle2 className="h-5 w-5" />
                      Checked in and out today · {formatMinutes(today?.minutesWorked ?? 0)}
                    </div>
                  )}
                </div>

                <p className="mt-4 flex items-start gap-1.5 text-[11px] text-slate-500">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>
                    Late means check-in after 9:10 AM. Less than 4 hours counts as
                    a half day. Times are in Nepal time.
                  </span>
                </p>
              </section>

              {/* Work information */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-semibold text-slate-900">Work Information</h2>
                <div className="mt-5 space-y-5">
                  <InfoRow
                    icon={<MapPin className="h-5 w-5" />}
                    iconStyle="bg-blue-50 text-blue-600"
                    label="Assigned Station"
                    value={data.station}
                  />
                  <InfoRow
                    icon={<CalendarCheck className="h-5 w-5" />}
                    iconStyle="bg-purple-50 text-purple-600"
                    label="Working Schedule"
                    value="9:00 AM – 5:00 PM"
                  />
                  <InfoRow
                    icon={<Clock3 className="h-5 w-5" />}
                    iconStyle="bg-amber-50 text-amber-600"
                    label="Staff Member"
                    value={data.name}
                  />
                </div>
              </section>
            </div>

            {/* Monthly summary */}
            <section>
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Monthly Summary
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Your attendance for {data.monthLabel}.
                  </p>
                </div>

                <select
                  value={month}
                  onChange={(event) => {
                    setMonth(event.target.value);
                    void load(event.target.value);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-emerald-500"
                >
                  {data.months.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Present Days"
                  value={String(data.summary.present)}
                  note="Full days worked"
                  icon={<CheckCircle2 className="h-5 w-5" />}
                  tone="emerald"
                />
                <StatCard
                  label="Late Days"
                  value={String(data.summary.late)}
                  note="Check-in after 9:10 AM"
                  icon={<Clock3 className="h-5 w-5" />}
                  tone="amber"
                />
                <StatCard
                  label="Half Days"
                  value={String(data.summary.halfDay)}
                  note="Less than 4 hours"
                  icon={<CircleAlert className="h-5 w-5" />}
                  tone="blue"
                />
                <StatCard
                  label="Working Hours"
                  value={formatMinutes(data.summary.minutes)}
                  note={`${data.records.length} record${data.records.length === 1 ? "" : "s"} this month`}
                  icon={<Timer className="h-5 w-5" />}
                  tone="blue"
                />
              </div>
            </section>

            {/* History */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-6 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Attendance History
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Your saved attendance for {data.monthLabel}.
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-sm text-slate-600">
                  <CalendarDays className="h-4 w-4" />
                  {data.monthLabel}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-4 font-medium">Date</th>
                      <th className="px-6 py-4 font-medium">Check In</th>
                      <th className="px-6 py-4 font-medium">Check Out</th>
                      <th className="px-6 py-4 font-medium">Hours</th>
                      <th className="px-6 py-4 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.records.length > 0 ? (
                      data.records.map((record) => (
                        <tr key={record.date} className="transition hover:bg-slate-50">
                          <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-slate-900">
                            {formatDateKey(record.date)}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            {formatTime(record.checkIn)}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            {formatTime(record.checkOut)}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            {formatMinutes(record.minutesWorked)}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusBadge status={record.status} />
                              {record.isLate && record.status !== "Late" && (
                                <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                                  Late check-in
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center">
                          <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
                          <p className="mt-3 text-sm font-medium text-slate-700">
                            No attendance records
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            Check in today to start your record for {data.monthLabel}.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-slate-100 px-6 py-4 text-sm text-slate-500">
                Showing {data.records.length} attendance record
                {data.records.length === 1 ? "" : "s"}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>

    {confirmEarlyCheckOut && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm early check out"
          className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-amber-100 p-2 text-amber-700">
              <CircleAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Check out before 4 hours?
              </h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                You checked in {formatMinutes(liveMinutes)} ago (under 4 hours). Checking out now will record today as <strong>Half Day</strong>
                {today?.isLate ? " and keep your Late check-in record" : ""}.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmEarlyCheckOut(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Stay Checked In
            </button>
            <button
              type="button"
              onClick={() => void handleCheckOut()}
              disabled={busy}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              {busy ? "Checking out..." : "Confirm Check Out"}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
