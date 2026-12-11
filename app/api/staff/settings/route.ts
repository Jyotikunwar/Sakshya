import { NextRequest, NextResponse } from "next/server";
import {
  getServerStaffProfile,
  updateServerStaffNotifications,
  updateServerStaffPassword,
  updateServerStaffProfile,
} from "@/lib/server/staff-settings-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const staffEmail = searchParams.get("staffEmail");
  const profile = getServerStaffProfile(staffEmail);
  return NextResponse.json({ profile });
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body?.action as string | undefined;
    const staffEmail = body?.staffEmail as string | undefined;

    if (action === "updateProfile") {
      const res = updateServerStaffProfile(staffEmail, {
        name: body?.name,
        email: body?.email,
        phone: body?.phone,
        department: body?.department,
        avatarUrl: body?.avatarUrl,
        bio: body?.bio,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json({
        profile: res.profile,
        message: "Profile information saved successfully!",
      });
    }

    if (action === "updateNotifications") {
      const res = updateServerStaffNotifications(
        staffEmail,
        body?.notifications || {}
      );
      return NextResponse.json({
        profile: res.profile,
        message: "Notification preferences saved successfully!",
      });
    }

    if (action === "updatePassword") {
      const res = updateServerStaffPassword(staffEmail, {
        currentPassword: body?.currentPassword,
        newPassword: body?.newPassword,
        confirmPassword: body?.confirmPassword,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json({ message: res.message });
    }

    return NextResponse.json(
      { error: "Unsupported settings action." },
      { status: 400 }
    );
  } catch (error) {
    console.error("PATCH /api/staff/settings failed:", error);
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
