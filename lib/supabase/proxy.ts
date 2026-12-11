import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabase/config";
import { isProtectedPortalPath } from "@/lib/auth-routes";
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from "@/lib/admin-session";

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isProtected = isProtectedPortalPath(pathname);

  const hasAdminSession = Boolean(
    await verifyAdminSessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
  );

  if (!isSupabaseConfigured()) {
    if (!hasAdminSession && isProtected) {
      return NextResponse.redirect(new URL("/login?error=Configuration", request.url));
    }
    if (hasAdminSession && pathname === "/login" && !request.nextUrl.searchParams.has("error")) {
      return NextResponse.redirect(new URL("/auth/post-login", request.url));
    }
    return NextResponse.next({ request });
  }

  const { url, anonKey } = getSupabaseConfig();
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  // Refresh session cookies and verify the authenticated user with Supabase Auth.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAuthenticated = Boolean(user) || hasAdminSession;

  if (!isAuthenticated && isProtected) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthenticated && pathname === "/login" && !request.nextUrl.searchParams.has("error")) {
    const postLoginUrl = new URL("/auth/post-login", request.url);
    const wantedNext = request.nextUrl.searchParams.get("next");
    if (wantedNext) {
      postLoginUrl.searchParams.set("next", wantedNext);
    }
    return NextResponse.redirect(postLoginUrl);
  }

  return supabaseResponse;
}
