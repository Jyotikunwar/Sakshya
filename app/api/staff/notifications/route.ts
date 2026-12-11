import { NextRequest, NextResponse } from "next/server";
import {
  createOrUpsertServerNotification,
  deleteServerNotification,
  filterNotificationsByType,
  getServerStaffNotifications,
  markAllServerNotificationsRead,
  setServerNotificationRead,
  syncServerActivities,
} from "@/lib/server/staff-notifications-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const staffEmail = searchParams.get("staffEmail");
  const filter = searchParams.get("filter");

  const data = getServerStaffNotifications(staffEmail, filter);
  return NextResponse.json({
    ...data,
    serverTime: new Date().toISOString(),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const staffEmail = body?.staffEmail as string | undefined;

    if (body?.action === "syncActivities" && Array.isArray(body?.activities)) {
      const data = syncServerActivities(staffEmail, body.activities);
      const filtered = filterNotificationsByType(data.notifications, body?.filter);
      return NextResponse.json({
        ...data,
        notifications: filtered,
        allNotifications: data.notifications,
      });
    }

    if (!body?.title || !body?.message || !body?.type) {
      return NextResponse.json(
        { error: "Notification title, message, and type are required." },
        { status: 400 }
      );
    }

    const data = createOrUpsertServerNotification(staffEmail, body);
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("POST /api/staff/notifications failed:", error);
    return NextResponse.json(
      { error: "Invalid request payload" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const staffEmail = body?.staffEmail as string | undefined;
    const filter = body?.filter as string | undefined;

    const data =
      body?.action === "markAllRead"
        ? markAllServerNotificationsRead(staffEmail)
        : body?.id && typeof body?.read === "boolean"
        ? setServerNotificationRead(staffEmail, body.id, body.read)
        : null;

    if (!data) {
      return NextResponse.json(
        { error: "Provide action='markAllRead' or id and boolean read." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ...data,
      allNotifications: data.notifications,
      notifications: filterNotificationsByType(data.notifications, filter),
    });
  } catch (error) {
    console.error("PATCH /api/staff/notifications failed:", error);
    return NextResponse.json(
      { error: "Invalid request payload" },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const staffEmail = searchParams.get("staffEmail");
  const filter = searchParams.get("filter");

  if (!id) {
    return NextResponse.json(
      { error: "Notification id is required." },
      { status: 400 }
    );
  }

  const data = deleteServerNotification(staffEmail, id);
  return NextResponse.json({
    ...data,
    allNotifications: data.notifications,
    notifications: filterNotificationsByType(data.notifications, filter),
  });
}
