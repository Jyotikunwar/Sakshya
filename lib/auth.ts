import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  destinationForRole,
  type AppUserRole,
} from "@/lib/auth-routes";
import {
  ADMIN_COOKIE_NAME,
  getConfiguredAdminCredentials,
  verifyAdminSessionToken,
} from "@/lib/admin-session";

export type AppSessionUser = {
  id: string;
  supabaseId: string | null;
  name: string | null;
  email: string;
  role: AppUserRole;
  isActive: boolean;
  organizationId: string | null;
  image: string | null;
};

export type AuthAccessError =
  | "Configuration"
  | "USER_DISABLED"
  | "ORG_PENDING"
  | "ORG_SUSPENDED"
  | "ORG_REJECTED";

export async function ensureAdminUser(email: string): Promise<AppSessionUser> {
  const normalized = email.trim().toLowerCase();
  const dbUser = await prisma.user.upsert({
    where: { email: normalized },
    create: {
      email: normalized,
      name: "Platform Admin",
      role: "SUPER_ADMIN",
      isActive: true,
      emailVerified: new Date(),
    },
    update: {
      role: "SUPER_ADMIN",
      isActive: true,
    },
    select: {
      id: true,
      supabaseId: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      organizationId: true,
      image: true,
      avatar: true,
    },
  });

  return {
    id: dbUser.id,
    supabaseId: dbUser.supabaseId,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role as AppUserRole,
    isActive: dbUser.isActive,
    organizationId: dbUser.organizationId,
    image: dbUser.image ?? dbUser.avatar,
  };
}

// Cached per request: the manager layout (RoleGuard) and the page's server action
// both ask for the same user, so this runs once instead of twice.
export const syncAndGetAppUser = cache(async (): Promise<{
  user: AppSessionUser | null;
  accessError: AuthAccessError | null;
}> => {
  const cookieStore = await cookies();
  const adminSession = await verifyAdminSessionToken(
    cookieStore.get(ADMIN_COOKIE_NAME)?.value
  );
  if (adminSession) {
    const adminUser = await ensureAdminUser(adminSession.email);
    return { user: adminUser, accessError: null };
  }

  if (!isSupabaseConfigured()) {
    return { user: null, accessError: "Configuration" };
  }

  const supabase = await createClient();
  const {
    data: { user: authUser },
    error,
  } = await supabase.auth.getUser();

  if (error || !authUser?.email) {
    return { user: null, accessError: null };
  }

  const email = authUser.email.toLowerCase();
  const configuredAdmin = getConfiguredAdminCredentials();
  if (configuredAdmin && email === configuredAdmin.email) {
    const adminUser = await ensureAdminUser(email);
    return { user: adminUser, accessError: null };
  }
  const metaName =
    (authUser.user_metadata?.full_name as string | undefined) ??
    (authUser.user_metadata?.name as string | undefined) ??
    email.split("@")[0];
  const metaAvatar =
    (authUser.user_metadata?.avatar_url as string | undefined) ??
    (authUser.user_metadata?.picture as string | undefined) ??
    null;
  const emailVerifiedAt = authUser.email_confirmed_at
    ? new Date(authUser.email_confirmed_at)
    : new Date();

  let dbUser = await prisma.user.findFirst({
    where: {
      OR: [{ supabaseId: authUser.id }, { email }],
    },
    select: {
      id: true,
      supabaseId: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      organizationId: true,
      image: true,
      avatar: true,
      organization: {
        select: { status: true },
      },
    },
  });

  if (!dbUser) {
    dbUser = await prisma.user.create({
      data: {
        supabaseId: authUser.id,
        email,
        name: metaName,
        image: metaAvatar,
        avatar: metaAvatar,
        emailVerified: emailVerifiedAt,
        role: "DONOR",
      },
      select: {
        id: true,
        supabaseId: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        organizationId: true,
        image: true,
        avatar: true,
        organization: {
          select: { status: true },
        },
      },
    });
  } else if (dbUser.supabaseId !== authUser.id) {
    dbUser = await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        supabaseId: authUser.id,
        name: dbUser.name ?? metaName,
        image: dbUser.image ?? metaAvatar,
        avatar: dbUser.avatar ?? metaAvatar,
        emailVerified: emailVerifiedAt,
      },
      select: {
        id: true,
        supabaseId: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        organizationId: true,
        image: true,
        avatar: true,
        organization: {
          select: { status: true },
        },
      },
    });
  }

  if (!dbUser.isActive) {
    return { user: null, accessError: "USER_DISABLED" };
  }

  const orgStatus = dbUser.organization?.status;
  if (orgStatus === "PENDING") {
    return { user: null, accessError: "ORG_PENDING" };
  }
  if (orgStatus === "SUSPENDED") {
    return { user: null, accessError: "ORG_SUSPENDED" };
  }
  if (orgStatus === "REJECTED") {
    return { user: null, accessError: "ORG_REJECTED" };
  }

  return {
    user: {
      id: dbUser.id,
      supabaseId: dbUser.supabaseId,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role as AppUserRole,
      isActive: dbUser.isActive,
      organizationId: dbUser.organizationId,
      image: dbUser.image ?? dbUser.avatar,
    },
    accessError: null,
  };
});

export const getCurrentUser = cache(async (): Promise<AppSessionUser | null> => {
  const { user } = await syncAndGetAppUser();
  return user;
});

export type PortalGuardState =
  | { ok: true; user: AppSessionUser }
  | { ok: false; redirectTo: string; errorMessage?: never }
  | { ok: false; errorMessage: string; redirectTo?: never };

export async function getPortalGuardState(
  allowedRoles: readonly AppUserRole[]
): Promise<PortalGuardState> {
  let result: { user: AppSessionUser | null; accessError: AuthAccessError | null };
  try {
    result = await syncAndGetAppUser();
  } catch (err) {
    console.error("getPortalGuardState failed:", err);
    return {
      ok: false,
      errorMessage: "Unable to verify your session right now. Please refresh and try again.",
    };
  }

  const { user, accessError } = result;
  if (accessError) {
    if (accessError !== "Configuration") {
      return {
        ok: false,
        redirectTo: `/auth/signout?error=${encodeURIComponent(accessError)}`,
      };
    }
    return { ok: false, redirectTo: `/login?error=${accessError}` };
  }

  if (!user) {
    return { ok: false, redirectTo: "/login" };
  }

  if (!allowedRoles.includes(user.role)) {
    return { ok: false, redirectTo: destinationForRole(user.role) };
  }

  if (user.role === "PROJECT_MANAGER" && !user.organizationId) {
    return { ok: false, redirectTo: "/auth/signout?error=ORG_PENDING" };
  }

  return { ok: true, user };
}

export async function requirePortalRole(
  allowedRoles: readonly AppUserRole[]
): Promise<AppSessionUser> {
  const { user, accessError } = await syncAndGetAppUser();

  if (accessError) {
    if (accessError !== "Configuration") {
      redirect(`/auth/signout?error=${encodeURIComponent(accessError)}`);
    }
    redirect(`/login?error=${accessError}`);
  }

  if (!user) {
    redirect("/login");
  }

  if (!allowedRoles.includes(user.role)) {
    redirect(destinationForRole(user.role));
  }

  return user;
}

export async function requireManager() {
  const user = await requirePortalRole(["PROJECT_MANAGER"]);
  if (!user.organizationId) {
    redirect("/login?error=ORG_PENDING");
  }
  return {
    ...user,
    organizationId: user.organizationId,
  };
}

export async function requireAdmin(): Promise<AppSessionUser> {
  return requirePortalRole(["SUPER_ADMIN"]);
}

export async function requireFinanceUser(): Promise<
  (AppSessionUser & { organizationId: string }) | null
> {
  const user = await getCurrentUser();
  if (
    !user ||
    !user.isActive ||
    !user.organizationId ||
    (user.role !== "FINANCE_OFFICER" && user.role !== "FINANCE_MANAGER")
  ) {
    return null;
  }
  return {
    ...user,
    organizationId: user.organizationId,
  };
}
