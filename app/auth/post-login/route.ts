import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { syncAndGetAppUser } from "@/lib/auth";
import { destinationForRole } from "@/lib/auth-routes";

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(new URL("/login?error=Configuration", request.url));
  }

  const { user, accessError } = await syncAndGetAppUser();

  if (accessError) {
    if (accessError !== "Configuration") {
      const supabase = await createClient();
      await supabase.auth.signOut();
    }
    return NextResponse.redirect(new URL(`/login?error=${accessError}`, request.url));
  }

  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const wantedNext = request.nextUrl.searchParams.get("next");
  return NextResponse.redirect(
    new URL(destinationForRole(user.role, wantedNext), request.url)
  );
}
