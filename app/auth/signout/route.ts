import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ADMIN_COOKIE_NAME } from "@/lib/admin-session";

export async function GET(request: NextRequest) {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore upstream sign-out failures; cookies are still cleared below.
    }
  }

  const loginUrl = new URL("/login", request.url);
  const error = request.nextUrl.searchParams.get("error");
  if (error) {
    loginUrl.searchParams.set("error", error);
  }
  const next = request.nextUrl.searchParams.get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    loginUrl.searchParams.set("next", next);
  }

  const response = NextResponse.redirect(loginUrl);
  response.cookies.delete(ADMIN_COOKIE_NAME);
  return response;
}
