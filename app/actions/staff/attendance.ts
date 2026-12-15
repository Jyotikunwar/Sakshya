"use server";

// Field staff attendance: check in, check out, and monthly history.
// Each staff member has one row per work day (unique on userId + date).

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import type { AttendanceStatus } from "@/app/generated/prisma/client";

/* ------------------------------------------------------------------ */
/* Types (the attendance page imports these with `import type`)        */
/* ------------------------------------------------------------------ */

export type AttendanceStatusUi =
  | "Present"
  | "Late"
  | "Half Day"
  | "Absent"
  | "Incomplete";

export type AttendanceDay = {
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  minutesWorked: number;
  status: AttendanceStatusUi;
};

export type AttendanceMonthOption = { value: string; label: string };

export type StaffAttendanceSummary = {
  present: number;
  late: number;
  halfDay: number;
  absent: number;
  incomplete: number;
  minutes: number;
};

export type StaffAttendanceData = {
  name: string;
  station: string;
  today: AttendanceDay | null;
  month: string;
  monthLabel: string;
  months: AttendanceMonthOption[];
  records: AttendanceDay[];
  summary: StaffAttendanceSummary;
  serverNow: string;
};

export type StaffAttendanceResult =
  | { ok: true; data: StaffAttendanceData }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const TZ = "Asia/Kathmandu";
const PAGE_PATH = "/staff/attendance";

const dateKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const STATUS_LABEL: Record<AttendanceStatus, AttendanceStatusUi> = {
  PRESENT: "Present",
  LATE: "Late",
  HALF_DAY: "Half Day",
  ABSENT: "Absent",
  INCOMPLETE: "Incomplete",
};

const LATE_AFTER_MINUTES = 9 * 60 + 10;

function localDateKey(d: Date): string {
  return dateKeyFmt.format(d);
}

function dayRow(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`);
}

function localMinutesOfDay(d: Date): number {
  const [h, m] = timeFmt.format(d).split(":").map(Number);
  return h * 60 + m;
}

function monthLabel(value: string): string {
  const [year, month] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function currentMonth(): string {
  return localDateKey(new Date()).slice(0, 7);
}

function normalizeMonth(month?: string): string {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(month ?? ""))
    ? String(month)
    : currentMonth();
}

function monthStart(month: string): Date {
  return dayRow(`${month}-01`);
}

function monthEnd(month: string): Date {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m, 1));
}

function recentMonths(): AttendanceMonthOption[] {
  const [year, month] = currentMonth().split("-").map(Number);
  const options: AttendanceMonthOption[] = [];
  for (let i = 0; i < 6; i += 1) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    const value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    options.push({ value, label: monthLabel(value) });
  }
  return options;
}

async function writeAudit(userId: string, action: string, details: Record<string, unknown>) {
  await prisma.auditLog.create({
    data: {
      userId,
      action,
      module: "ATTENDANCE",
      recordId: userId,
      details: JSON.stringify(details),
    },
  });
}

async function requireStaff(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user || !user.isActive) {
    return { ok: false, error: "You must be signed in." };
  }
  if (user.role !== "STAFF") {
    return { ok: false, error: "Attendance is only for field staff." };
  }
  if (!user.organizationId) {
    return { ok: false, error: "Your account is not linked to an organization." };
  }
  return { ok: true, userId: user.id };
}

async function buildData(userId: string, month: string): Promise<StaffAttendanceData> {
  const start = monthStart(month);
  const end = monthEnd(month);
  const todayKey = localDateKey(new Date());

  const [user, rows, todayRow] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, location: true },
    }),
    prisma.attendance.findMany({
      where: { userId, date: { gte: start, lt: end } },
      orderBy: { date: "desc" },
      select: {
        date: true,
        checkIn: true,
        checkOut: true,
        minutesWorked: true,
        status: true,
      },
    }),
    prisma.attendance.findUnique({
      where: { userId_date: { userId, date: dayRow(todayKey) } },
      select: {
        date: true,
        checkIn: true,
        checkOut: true,
        minutesWorked: true,
        status: true,
      },
    }),
  ]);

  const records: AttendanceDay[] = rows.map((r) => ({
    date: r.date.toISOString().slice(0, 10),
    checkIn: r.checkIn ? r.checkIn.toISOString() : null,
    checkOut: r.checkOut ? r.checkOut.toISOString() : null,
    minutesWorked: r.minutesWorked,
    status: STATUS_LABEL[r.status],
  }));

  const summary: StaffAttendanceSummary = {
    present: records.filter((r) => r.status === "Present").length,
    late: records.filter((r) => r.status === "Late").length,
    halfDay: records.filter((r) => r.status === "Half Day").length,
    absent: records.filter((r) => r.status === "Absent").length,
    incomplete: records.filter((r) => r.status === "Incomplete").length,
    minutes: records.reduce((total, r) => total + r.minutesWorked, 0),
  };

  return {
    name: user?.name?.trim() || user?.email.split("@")[0] || "Field staff",
    station: user?.location?.trim() || "Station not set",
    today: todayRow
      ? {
          date: todayRow.date.toISOString().slice(0, 10),
          checkIn: todayRow.checkIn ? todayRow.checkIn.toISOString() : null,
          checkOut: todayRow.checkOut ? todayRow.checkOut.toISOString() : null,
          minutesWorked: todayRow.minutesWorked,
          status: STATUS_LABEL[todayRow.status],
        }
      : null,
    month,
    monthLabel: monthLabel(month),
    months: recentMonths(),
    records,
    summary,
    serverNow: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getStaffAttendance(
  month?: string
): Promise<StaffAttendanceResult> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return { ok: false, error: auth.error };
    return { ok: true, data: await buildData(auth.userId, normalizeMonth(month)) };
  } catch (e) {
    console.error("getStaffAttendance", e);
    return { ok: false, error: "Attendance could not be loaded. Please refresh." };
  }
}

/* ------------------------------------------------------------------ */
/* Check in / check out                                                */
/* ------------------------------------------------------------------ */

export async function staffCheckIn(month?: string): Promise<StaffAttendanceResult> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return { ok: false, error: auth.error };

    const now = new Date();
    const date = dayRow(localDateKey(now));

    const existing = await prisma.attendance.findUnique({
      where: { userId_date: { userId: auth.userId, date } },
      select: { id: true, checkIn: true },
    });

    if (existing?.checkIn) {
      return { ok: false, error: "You already checked in today." };
    }

    if (existing) {
      await prisma.attendance.update({
        where: { id: existing.id },
        data: { checkIn: now, checkOut: null, minutesWorked: 0, status: "INCOMPLETE" },
      });
    } else {
      await prisma.attendance.create({
        data: {
          userId: auth.userId,
          date,
          checkIn: now,
          status: "INCOMPLETE",
        },
      });
    }

    await writeAudit(auth.userId, "ATTENDANCE_CHECK_IN", { at: now.toISOString() });
    revalidatePath(PAGE_PATH);
    return { ok: true, data: await buildData(auth.userId, normalizeMonth(month)) };
  } catch (e) {
    console.error("staffCheckIn", e);
    return { ok: false, error: "Check in failed. Please try again." };
  }
}

export async function staffCheckOut(month?: string): Promise<StaffAttendanceResult> {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return { ok: false, error: auth.error };

    const now = new Date();
    const date = dayRow(localDateKey(now));

    const existing = await prisma.attendance.findUnique({
      where: { userId_date: { userId: auth.userId, date } },
      select: { id: true, checkIn: true, checkOut: true },
    });

    if (!existing?.checkIn) {
      return { ok: false, error: "Check in first, then check out." };
    }
    if (existing.checkOut) {
      return { ok: false, error: "You already checked out today." };
    }

    const minutesWorked = Math.max(
      0,
      Math.floor((now.getTime() - existing.checkIn.getTime()) / 60_000)
    );
    const status: AttendanceStatus =
      minutesWorked < 240
        ? "HALF_DAY"
        : localMinutesOfDay(existing.checkIn) > LATE_AFTER_MINUTES
        ? "LATE"
        : "PRESENT";

    await prisma.attendance.update({
      where: { id: existing.id },
      data: { checkOut: now, minutesWorked, status },
    });

    await writeAudit(auth.userId, "ATTENDANCE_CHECK_OUT", {
      at: now.toISOString(),
      minutesWorked,
      status,
    });
    revalidatePath(PAGE_PATH);
    return { ok: true, data: await buildData(auth.userId, normalizeMonth(month)) };
  } catch (e) {
    console.error("staffCheckOut", e);
    return { ok: false, error: "Check out failed. Please try again." };
  }
}
