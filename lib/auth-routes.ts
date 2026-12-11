export type AppUserRole =
  | "SUPER_ADMIN"
  | "PROJECT_MANAGER"
  | "FINANCE_MANAGER"
  | "FINANCE_OFFICER"
  | "STAFF"
  | "DONOR";

export type SignupRole = "DONOR" | "PROJECT_MANAGER";

export function normalizeSignupRole(value: string | null | undefined): SignupRole {
  return value === "PROJECT_MANAGER" ? "PROJECT_MANAGER" : "DONOR";
}

const ROLE_HOME: Record<AppUserRole, string> = {
  SUPER_ADMIN: "/admin/organizations",
  PROJECT_MANAGER: "/manager/dashboard",
  FINANCE_MANAGER: "/finance/dashboard",
  FINANCE_OFFICER: "/finance/dashboard",
  STAFF: "/staff/dashboard",
  DONOR: "/donor/dashboard",
};

const ROLE_AREA: Record<AppUserRole, string> = {
  SUPER_ADMIN: "/admin",
  PROJECT_MANAGER: "/manager",
  FINANCE_MANAGER: "/finance",
  FINANCE_OFFICER: "/finance",
  STAFF: "/staff",
  DONOR: "/donor",
};

export const PROTECTED_PORTAL_PREFIXES = [
  "/admin",
  "/manager",
  "/finance",
  "/staff",
  "/donor",
] as const;

export function isProtectedPortalPath(pathname: string): boolean {
  return PROTECTED_PORTAL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function destinationForRole(
  role: string | null | undefined,
  wantedNext?: string | null
): string {
  const normalizedRole: AppUserRole =
    role && role in ROLE_HOME ? (role as AppUserRole) : "DONOR";
  const area = ROLE_AREA[normalizedRole];

  if (
    wantedNext &&
    wantedNext.startsWith("/") &&
    !wantedNext.startsWith("//") &&
    (wantedNext === area || wantedNext.startsWith(`${area}/`))
  ) {
    return wantedNext;
  }

  return ROLE_HOME[normalizedRole];
}

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  InvalidCredentials: "Email or password is incorrect.",
  EmailNotConfirmed: "Please confirm your email address before signing in.",
  USER_DISABLED: "This account is turned off. Contact your organization's Project Manager.",
  ORG_PENDING:
    "Your organization is still waiting for approval. We will email you when it is approved.",
  ORG_SUSPENDED: "Your organization's access is suspended. Contact Sakshya support.",
  ORG_REJECTED: "Your organization's registration was rejected. Contact Sakshya support.",
  OAuthCallbackError: "Supabase OAuth verification failed. Please try signing in again.",
  OAuthSignin: "Could not start Supabase OAuth sign-in. Check your provider settings.",
  AccessDenied: "Sign-in was cancelled or denied.",
  access_denied: "Sign-in was cancelled or denied.",
  Configuration:
    "Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.",
  Default: "Unable to sign in right now. Please try again.",
};

export function getAuthErrorMessage(code: string | null | undefined): string {
  if (!code) return "";
  return AUTH_ERROR_MESSAGES[code] ?? AUTH_ERROR_MESSAGES.Default;
}
