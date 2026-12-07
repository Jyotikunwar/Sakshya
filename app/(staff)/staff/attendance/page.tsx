
"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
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
} from "lucide-react";

type AttendanceStatus =
  | "Present"
  | "Late"
  | "Half Day"
  | "Absent"
  | "Incomplete";

type AttendanceRecord = {
  date: string;
  checkIn: string;
  checkOut: string;
  minutesWorked: number;
  status: AttendanceStatus;
  checkInTimestamp?: string;
  checkOutTimestamp?: string;
};

const STORAGE_KEY = "sakshya-staff-attendance";

const initialAttendance: AttendanceRecord[] = [
  {
    date: "2026-12-01",
    checkIn: "09:00 AM",
    checkOut: "05:00 PM",
    minutesWorked: 480,
    status: "Present",
  },
  {
    date: "2026-11-30",
    checkIn: "09:15 AM",
    checkOut: "05:00 PM",
    minutesWorked: 465,
    status: "Late",
  },
  {
    date: "2026-11-29",
    checkIn: "09:00 AM",
    checkOut: "01:00 PM",
    minutesWorked: 240,
    status: "Half Day",
  },
  {
    date: "2026-11-28",
    checkIn: "--",
    checkOut: "--",
    minutesWorked: 0,
    status: "Absent",
  },
  {
    date: "2026-11-27",
    checkIn: "09:05 AM",
    checkOut: "05:10 PM",
    minutesWorked: 485,
    status: "Present",
  },
];

function getLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatShortDate(dateKey: string) {
  const date = new Date(`${dateKey}T12:00:00`);

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function formatTime(date: Date) {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${hours}h ${String(remainingMinutes).padStart(2, "0")}m`;
}

function calculateMinutes(start: Date, end: Date) {
  return Math.max(
    0,
    Math.floor((end.getTime() - start.getTime()) / 60000)
  );
}

function getAttendanceStatus(
  checkIn: Date,
  minutesWorked: number
): AttendanceStatus {
  const checkInMinutes =
    checkIn.getHours() * 60 + checkIn.getMinutes();

  if (minutesWorked < 240) {
    return "Half Day";
  }

  if (checkInMinutes > 9 * 60 + 10) {
    return "Late";
  }

  return "Present";
}

function StatusBadge({ status }: { status: AttendanceStatus }) {
  const styles: Record<AttendanceStatus, string> = {
    Present: "bg-emerald-50 text-emerald-700",
    Late: "bg-amber-50 text-amber-700",
    "Half Day": "bg-blue-50 text-blue-700",
    Absent: "bg-red-50 text-red-700",
    Incomplete: "bg-orange-50 text-orange-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function SummaryCard({
  title,
  value,
  description,
  icon,
  iconStyle,
}: {
  title: string;
  value: string;
  description: string;
  icon: ReactNode;
  iconStyle: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {value}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${iconStyle}`}>
          {icon}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-500">{description}</p>
    </div>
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

      <p className="mt-2 text-xl font-semibold text-slate-900">
        {value}
      </p>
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
      <div className={`rounded-lg p-2 ${iconStyle}`}>
        {icon}
      </div>

      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 text-sm font-medium text-slate-900">
          {value}
        </p>
      </div>
    </div>
  );
}

export default function AttendancePage() {
  const [now, setNow] = useState<Date | null>(null);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [attendance, setAttendance] =
    useState<AttendanceRecord[]>(initialAttendance);

  const [checkedInAt, setCheckedInAt] = useState<Date | null>(null);
  const [checkedOutAt, setCheckedOutAt] = useState<Date | null>(null);

  const [isLoaded, setIsLoaded] = useState(false);

  // Initialize date and load saved attendance after mounting.
  useEffect(() => {
    const current = new Date();

    setNow(current);

    setSelectedMonth(
      `${current.getFullYear()}-${String(
        current.getMonth() + 1
      ).padStart(2, "0")}`
    );

    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved) {
        const parsed = JSON.parse(saved) as {
          attendance?: AttendanceRecord[];
          checkIn?: string | null;
          checkOut?: string | null;
        };

        if (Array.isArray(parsed.attendance)) {
          setAttendance(parsed.attendance);
        }

        if (parsed.checkIn) {
          setCheckedInAt(new Date(parsed.checkIn));
        }

        if (parsed.checkOut) {
          setCheckedOutAt(new Date(parsed.checkOut));
        }
      }
    } catch {
      console.error("Could not load attendance data.");
    }

    setIsLoaded(true);
  }, []);

  // Update the displayed time every minute.
  useEffect(() => {
    if (!now) return;

    const interval = setInterval(() => {
      setNow(new Date());
    }, 60000);

    return () => clearInterval(interval);
  }, [now]);

  // Save demo attendance to localStorage.
  useEffect(() => {
    if (!isLoaded) return;

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          attendance,
          checkIn: checkedInAt?.toISOString() ?? null,
          checkOut: checkedOutAt?.toISOString() ?? null,
        })
      );
    } catch {
      console.error("Could not save attendance data.");
    }
  }, [attendance, checkedInAt, checkedOutAt, isLoaded]);

  const todayKey = now ? getLocalDateKey(now) : "";

  const todayRecord = attendance.find(
    (record) => record.date === todayKey
  );

  const isCheckedIn = Boolean(checkedInAt);
  const isCheckedOut = Boolean(checkedOutAt);

  const todayMinutes =
    checkedInAt && checkedOutAt
      ? calculateMinutes(checkedInAt, checkedOutAt)
      : checkedInAt && now
        ? calculateMinutes(checkedInAt, now)
        : todayRecord?.minutesWorked ?? 0;

  const monthlyRecords = useMemo(() => {
    return attendance
      .filter((record) => record.date.startsWith(selectedMonth))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance, selectedMonth]);

  const monthlyPresent = monthlyRecords.filter(
    (record) => record.status === "Present"
  ).length;

  const monthlyLate = monthlyRecords.filter(
    (record) => record.status === "Late"
  ).length;

  const monthlyAbsent = monthlyRecords.filter(
    (record) => record.status === "Absent"
  ).length;

  const monthlyMinutes = monthlyRecords.reduce(
    (total, record) => total + record.minutesWorked,
    0
  );

  const monthOptions = useMemo(() => {
    if (!now) return [];

    const options: { value: string; label: string }[] = [];

    for (let i = 0; i < 6; i++) {
      const date = new Date(
        now.getFullYear(),
        now.getMonth() - i,
        1
      );

      const value = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}`;

      const label = date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });

      options.push({ value, label });
    }

    return options;
  }, [now]);

  const selectedMonthLabel =
    monthOptions.find(
      (month) => month.value === selectedMonth
    )?.label ?? "Select month";

  const handleCheckIn = () => {
    if (!now || isCheckedIn || todayRecord) return;

    const checkInTime = new Date();
    const dateKey = getLocalDateKey(checkInTime);

    setCheckedInAt(checkInTime);
    setCheckedOutAt(null);

    const record: AttendanceRecord = {
      date: dateKey,
      checkIn: formatTime(checkInTime),
      checkOut: "--",
      minutesWorked: 0,
      status: "Incomplete",
      checkInTimestamp: checkInTime.toISOString(),
    };

    setAttendance((previous) => [record, ...previous]);
  };

  const handleCheckOut = () => {
    if (!checkedInAt || checkedOutAt) return;

    const checkOutTime = new Date();
    const minutesWorked = calculateMinutes(
      checkedInAt,
      checkOutTime
    );

    const status = getAttendanceStatus(
      checkedInAt,
      minutesWorked
    );

    const dateKey = getLocalDateKey(checkedInAt);

    setCheckedOutAt(checkOutTime);

    setAttendance((previous) =>
      previous.map((record) =>
        record.date === dateKey
          ? {
              ...record,
              checkOut: formatTime(checkOutTime),
              minutesWorked,
              status,
              checkOutTimestamp: checkOutTime.toISOString(),
            }
          : record
      )
    );
  };

  const todayStatus: AttendanceStatus =
    isCheckedOut
      ? todayRecord?.status ?? "Present"
      : isCheckedIn
        ? "Incomplete"
        : todayRecord?.status ?? "Incomplete";

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-7">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Attendance
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track your daily attendance and working hours.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            <CalendarDays className="h-4 w-4" />
            {now ? formatDate(now) : "Loading date..."}
          </div>
        </div>

        {/* Today's Attendance */}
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
                      : "You haven't checked in yet"}
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  {isCheckedOut
                    ? "Your attendance has been recorded for today."
                    : isCheckedIn
                      ? "Remember to check out when your work is finished."
                      : "Check in when you start your work."}
                </p>
              </div>

              <StatusBadge status={todayStatus} />
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-3">
              <TimeCard
                title="Check In"
                value={
                  checkedInAt
                    ? formatTime(checkedInAt)
                    : todayRecord?.checkIn ?? "--:--"
                }
                icon={<LogIn className="h-4 w-4" />}
              />

              <TimeCard
                title="Check Out"
                value={
                  checkedOutAt
                    ? formatTime(checkedOutAt)
                    : todayRecord?.checkOut ?? "--:--"
                }
                icon={<LogOut className="h-4 w-4" />}
              />

              <TimeCard
                title="Working Hours"
                value={formatMinutes(todayMinutes)}
                icon={<Timer className="h-4 w-4" />}
              />
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {!isCheckedIn && !todayRecord && (
                <button
                  onClick={handleCheckIn}
                  disabled={!now}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4" />
                  Check In
                </button>
              )}

              {isCheckedIn && !isCheckedOut && (
                <button
                  onClick={handleCheckOut}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
                >
                  <LogOut className="h-4 w-4" />
                  Check Out
                </button>
              )}

              {todayRecord && !isCheckedIn && (
                <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                  Attendance already recorded today
                </div>
              )}

              {isCheckedOut && (
                <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                  Checked out successfully
                </div>
              )}
            </div>
          </section>

          {/* Work Information */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-semibold text-slate-900">
              Work Information
            </h2>

            <div className="mt-5 space-y-5">
              <InfoRow
                icon={<MapPin className="h-5 w-5" />}
                iconStyle="bg-blue-50 text-blue-600"
                label="Assigned Station"
                value="Bidur, Nuwakot"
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
                label="Attendance Note"
                value="Check in and check out daily to record your working hours."
              />
            </div>
          </section>
        </div>

        {/* Monthly Summary */}
        <section>
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Monthly Summary
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Your attendance overview for {selectedMonthLabel}.
              </p>
            </div>

            <select
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
              disabled={!selectedMonth}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-emerald-500"
            >
              {monthOptions.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              title="Present Days"
              value={String(monthlyPresent)}
              description="Recorded present days"
              icon={<CheckCircle2 className="h-5 w-5" />}
              iconStyle="bg-emerald-50 text-emerald-600"
            />

            <SummaryCard
              title="Late Days"
              value={String(monthlyLate)}
              description="Late check-ins"
              icon={<Clock3 className="h-5 w-5" />}
              iconStyle="bg-amber-50 text-amber-600"
            />

            <SummaryCard
              title="Absent Days"
              value={String(monthlyAbsent)}
              description="Recorded absent days"
              icon={<CircleAlert className="h-5 w-5" />}
              iconStyle="bg-red-50 text-red-600"
            />

            <SummaryCard
              title="Working Hours"
              value={formatMinutes(monthlyMinutes)}
              description="Total recorded hours"
              icon={<Timer className="h-5 w-5" />}
              iconStyle="bg-blue-50 text-blue-600"
            />
          </div>
        </section>

        {/* Attendance History */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Attendance History
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                View your previous attendance records.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-sm text-slate-600">
              <CalendarDays className="h-4 w-4" />
              {selectedMonthLabel}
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
                {monthlyRecords.length > 0 ? (
                  monthlyRecords.map((record) => (
                    <tr
                      key={record.date}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-slate-900">
                        {formatShortDate(record.date)}
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-600">
                        {record.checkIn}
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-600">
                        {record.checkOut}
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-600">
                        {formatMinutes(record.minutesWorked)}
                      </td>

                      <td className="px-6 py-4">
                        <StatusBadge status={record.status} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-12 text-center"
                    >
                      <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />

                      <p className="mt-3 text-sm font-medium text-slate-700">
                        No attendance records
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        There are no records for {selectedMonthLabel}.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 px-6 py-4 text-sm text-slate-500">
            Showing {monthlyRecords.length} attendance records
          </div>
        </section>
      </div>
    </div>
  );
}
