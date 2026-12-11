import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { syncAndGetAppUser } from "@/lib/auth";
import { destinationForRole } from "@/lib/auth-routes";

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(new URL("/login?error=Configuration", request.url));
  }

  const { searchParams } = request.nextUrl;
  const oauthError = searchParams.get("error");
  if (oauthError) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(oauthError)}`, request.url)
    );
  }

  const code = searchParams.get("code");
  const wantedNext = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=OAuthCallbackError", request.url));
  }

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return NextResponse.redirect(new URL("/login?error=OAuthCallbackError", request.url));
  }

  const { user, accessError } = await syncAndGetAppUser();

  if (accessError) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL(`/login?error=${accessError}`, request.url));
  }

  if (!user) {
    return NextResponse.redirect(new URL("/login?error=OAuthCallbackError", request.url));
  }

  return NextResponse.redirect(
    new URL(destinationForRole(user.role, wantedNext), request.url)
  );
}
