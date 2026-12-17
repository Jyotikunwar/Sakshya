"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ensureAdminUser, syncAndGetAppUser } from "@/lib/auth";
import { destinationForRole, getAuthErrorMessage } from "@/lib/auth-routes";
import { prisma } from "@/lib/prisma";
import type { OrganizationType } from "@/app/generated/prisma/client";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  verifyAdminCredentials,
} from "@/lib/admin-session";

export type OAuthProviderId = "google" | "github";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(?:\+?977)?9[78]\d{8}$/;
const DONOR_PHONE_RE = /^\+?[\d\s-]{7,18}$/;

function mapDonorType(value?: string): "INDIVIDUAL" | "ORGANIZATION" | "CORPORATE" {
  const normalized = value?.trim().toUpperCase();
  if (normalized === "ORGANIZATION") return "ORGANIZATION";
  if (normalized === "CORPORATE") return "CORPORATE";
  return "INDIVIDUAL";
}

function mapOrganizationType(orgType: string): OrganizationType {
  if (orgType.startsWith("INGO")) return "INGO";
  if (orgType.startsWith("NGO")) return "NGO";
  if (orgType.toLowerCase().includes("foundation")) return "FOUNDATION";
  if (orgType.toLowerCase().includes("government")) return "GOVERNMENT";
  return "OTHER";
}

function formatSupabaseSignUpError(message: string | undefined): string {
  const raw = message ?? "";
  if (raw.toLowerCase().includes("rate limit")) {
    return (
      "Supabase Auth email rate limit exceeded (default free tier allows ~2 emails/hour). " +
      "Add SUPABASE_SERVICE_ROLE_KEY in .env or disable 'Confirm email' in Supabase Dashboard -> Authentication -> Providers -> Email."
    );
  }
  return raw || "Could not create account.";
}

async function createSupabaseAuthUser(input: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  emailRedirectTo: string;
}): Promise<
  | { ok: true; userId: string | null; autoConfirmed: boolean; hasSession: boolean }
  | { ok: false; error: string }
> {
  // Prefer Admin API when SUPABASE_SERVICE_ROLE_KEY is configured:
  // it sends zero confirmation emails and completely bypasses email rate limits.
  const adminClient = createAdminClient();
  if (adminClient) {
    const { data, error } = await adminClient.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: input.fullName,
        ...(input.phone ? { phone: input.phone } : {}),
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
        return { ok: false, error: "An account with this email already exists. Try signing in." };
      }
      return { ok: false, error: error.message || "Could not create account." };
    }

    return {
      ok: true,
      userId: data.user?.id ?? null,
      autoConfirmed: true,
      hasSession: false,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: {
        full_name: input.fullName,
        ...(input.phone ? { phone: input.phone } : {}),
      },
      emailRedirectTo: input.emailRedirectTo,
    },
  });

  if (error) {
    return { ok: false, error: formatSupabaseSignUpError(error.message) };
  }

  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { ok: false, error: "An account with this email already exists. Try signing in." };
  }

  return {
    ok: true,
    userId: data.user?.id ?? null,
    autoConfirmed: Boolean(data.session),
    hasSession: Boolean(data.session),
  };
}

async function getRequestOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "localhost:3000";
  const proto = hdrs.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signInWithPasswordAction(input: {
  email: string;
  password: string;
  wantedNext?: string | null;
}): Promise<{ error: string }> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email || !password) {
    return { error: "Enter both email and password." };
  }

  // Direct admin login using ADMIN_EMAIL / ADMIN_PASSWORD in .env
  const isDirectAdmin = await verifyAdminCredentials(email, password);
  if (isDirectAdmin) {
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { error: adminSignInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (adminSignInError) {
        const adminClient = createAdminClient();
        if (adminClient) {
          await adminClient.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: "Platform Admin" },
          });
        }
      }
    }

    try {
      await ensureAdminUser(email);
    } catch (err) {
      console.error("Admin login DB sync failed:", err);
      return { error: "Unable to reach the database right now. Please try again." };
    }
    const token = await createAdminSessionToken(email);
    const cookieStore = await cookies();
    cookieStore.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 24 * 60 * 60,
    });

    redirect(destinationForRole("SUPER_ADMIN", input.wantedNext));
  }

  if (!isSupabaseConfigured()) {
    return { error: getAuthErrorMessage("Configuration") };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    if (signInError.message.toLowerCase().includes("email not confirmed")) {
      return { error: getAuthErrorMessage("EmailNotConfirmed") };
    }
    return { error: getAuthErrorMessage("InvalidCredentials") };
  }

  let syncResult: Awaited<ReturnType<typeof syncAndGetAppUser>>;
  try {
    syncResult = await syncAndGetAppUser();
  } catch (err) {
    console.error("User sign-in DB sync failed:", err);
    return { error: "Unable to reach the database right now. Please try again." };
  }

  const { user, accessError } = syncResult;

  if (accessError) {
    if (accessError !== "Configuration") {
      await supabase.auth.signOut();
    }
    return { error: getAuthErrorMessage(accessError) };
  }

  if (!user) {
    return { error: getAuthErrorMessage("Default") };
  }

  redirect(destinationForRole(user.role, input.wantedNext));
}

export async function signUpWithPasswordAction(input: {
  name: string;
  email: string;
  phone: string;
  donorType?: string;
  organizationName?: string;
  address?: string;
  password: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.replace(/[\s-]/g, "");
  const donorType = mapDonorType(input.donorType);
  const organizationName = input.organizationName?.trim() || null;
  const address = input.address?.trim() || null;
  const password = input.password;

  if (!name) {
    return { ok: false, error: "Enter your full name." };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (!phone || !DONOR_PHONE_RE.test(phone)) {
    return { ok: false, error: "Enter a valid phone number." };
  }
  if (donorType !== "INDIVIDUAL" && !organizationName) {
    return { ok: false, error: "Enter your organization or institution name." };
  }
  if (password.length < 6) {
    return { ok: false, error: "Password must be at least 6 characters." };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: getAuthErrorMessage("Configuration") };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existingUser) {
    return { ok: false, error: "An account with this email already exists. Try signing in." };
  }

  const origin = await getRequestOrigin();
  const callbackUrl = new URL("/auth/callback", origin);

  const created = await createSupabaseAuthUser({
    email,
    password,
    fullName: name,
    phone,
    emailRedirectTo: callbackUrl.toString(),
  });

  if (!created.ok) {
    return { ok: false, error: created.error };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const dbUser = await tx.user.create({
        data: {
          supabaseId: created.userId,
          name,
          email,
          phone,
          location: address,
          role: "DONOR",
          isActive: true,
          mustChangePassword: false,
          emailVerified: created.autoConfirmed ? new Date() : null,
        },
        select: { id: true },
      });

      const unlinkedDonor = await tx.donor.findFirst({
        where: {
          email: { equals: email, mode: "insensitive" },
          users: { none: {} },
        },
        select: { id: true, phone: true, address: true, organizationName: true },
      });

      if (unlinkedDonor) {
        await tx.donor.update({
          where: { id: unlinkedDonor.id },
          data: {
            phone: unlinkedDonor.phone ?? phone,
            address: unlinkedDonor.address ?? address,
            organizationName: unlinkedDonor.organizationName ?? organizationName,
          },
        });
        await tx.donorUser.create({
          data: { donorId: unlinkedDonor.id, userId: dbUser.id },
        });
      } else {
        const donor = await tx.donor.create({
          data: {
            type: donorType,
            name: organizationName ?? name,
            email,
            phone,
            address,
            organizationName,
            contactPerson: name,
          },
          select: { id: true },
        });
        await tx.donorUser.create({
          data: { donorId: donor.id, userId: dbUser.id },
        });
      }
    });
  } catch (err) {
    if (created.userId) {
      const adminClient = createAdminClient();
      if (adminClient) {
        await adminClient.auth.admin.deleteUser(created.userId);
      }
    }
    throw err;
  }

  const supabase = await createClient();
  if (created.autoConfirmed && !created.hasSession) {
    await supabase.auth.signInWithPassword({ email, password });
  }

  if (created.autoConfirmed) {
    const { user, accessError } = await syncAndGetAppUser();
    if (accessError) {
      if (accessError !== "Configuration") {
        await supabase.auth.signOut();
      }
      return { ok: false, error: getAuthErrorMessage(accessError) };
    }
    if (user) {
      redirect(destinationForRole(user.role));
    }
  }

  return {
    ok: true,
    message: "Account created. Check your email to confirm your address, then sign in.",
  };
}

export async function registerOrganizationManagerAction(input: {
  orgName: string;
  orgType: string;
  registrationNo: string;
  swcNo?: string;
  province: string;
  district: string;
  contactName: string;
  email: string;
  phone: string;
  password: string;
  documentName: string;
  documentMime: string;
  documentSize: number;
  agree: boolean;
}): Promise<
  | { ok: true; needsEmailConfirmation: boolean; redirectTo?: string }
  | { ok: false; error: string }
> {
  const orgName = input.orgName.trim();
  const orgType = input.orgType.trim();
  const registrationNo = input.registrationNo.trim();
  const swcNo = input.swcNo?.trim() ?? "";
  const province = input.province.trim();
  const district = input.district.trim();
  const contactName = input.contactName.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.replace(/[\s-]/g, "");
  const password = input.password;
  const documentName = input.documentName.trim();

  if (!orgName || !orgType || !registrationNo || !province || !district) {
    return {
      ok: false,
      error: "Complete all required organization name, type, registration number, and location fields.",
    };
  }
  if (!contactName || !EMAIL_RE.test(email) || !PHONE_RE.test(phone)) {
    return {
      ok: false,
      error: "Enter valid manager contact name, email, and Nepali mobile number.",
    };
  }
  if (password.length < 6) {
    return { ok: false, error: "Password must be at least 6 characters." };
  }
  if (!documentName || input.documentSize <= 0) {
    return { ok: false, error: "Upload the organization registration document." };
  }
  if (input.documentSize > 10 * 1024 * 1024) {
    return { ok: false, error: "Registration document must be 10 MB or smaller." };
  }
  const okMime =
    input.documentMime === "application/pdf" || input.documentMime.startsWith("image/");
  if (!okMime) {
    return { ok: false, error: "Registration document must be a PDF or an image." };
  }
  if (!input.agree) {
    return { ok: false, error: "You must confirm the details and accept the terms." };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: getAuthErrorMessage("Configuration") };
  }

  const [existingOrg, existingUser] = await Promise.all([
    prisma.organization.findUnique({
      where: { registrationNo },
      select: { id: true },
    }),
    prisma.user.findUnique({
      where: { email },
      select: { id: true },
    }),
  ]);

  if (existingOrg) {
    return {
      ok: false,
      error: "An organization with this registration number is already registered.",
    };
  }
  if (existingUser) {
    return {
      ok: false,
      error: "An account with this email already exists. Sign in instead.",
    };
  }

  const origin = await getRequestOrigin();
  const callbackUrl = new URL("/auth/callback", origin);

  const created = await createSupabaseAuthUser({
    email,
    password,
    fullName: contactName,
    emailRedirectTo: callbackUrl.toString(),
  });

  if (!created.ok) {
    return { ok: false, error: created.error };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: orgName,
          type: mapOrganizationType(orgType),
          registrationNo,
          province,
          district,
          email,
          phone,
          description: swcNo ? `SWC Affiliation No: ${swcNo}` : null,
          status: "PENDING",
        },
        select: { id: true },
      });

      await tx.organizationDocument.create({
        data: {
          organizationId: org.id,
          name: documentName,
          type: "REGISTRATION",
          fileUrl: `pending-upload://${encodeURIComponent(documentName)}`,
          verification: "PENDING",
        },
      });

      await tx.user.create({
        data: {
          supabaseId: created.userId,
          name: contactName,
          email,
          phone,
          role: "PROJECT_MANAGER",
          isActive: true,
          organizationId: org.id,
          mustChangePassword: false,
          emailVerified: created.autoConfirmed ? new Date() : null,
        },
      });
    });
  } catch (err) {
    if (created.userId) {
      const adminClient = createAdminClient();
      if (adminClient) {
        await adminClient.auth.admin.deleteUser(created.userId);
      }
    }
    throw err;
  }

  // Never leave a manager signed in while their organization is still PENDING admin approval.
  if (created.hasSession) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }

  return { ok: true, needsEmailConfirmation: !created.autoConfirmed };
}

export async function signInWithSupabaseOAuth(
  provider: OAuthProviderId,
  wantedNext?: string | null
) {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=Configuration");
  }

  const supabase = await createClient();
  const origin = await getRequestOrigin();

  const callbackUrl = new URL("/auth/callback", origin);
  if (wantedNext && wantedNext.startsWith("/") && !wantedNext.startsWith("//")) {
    callbackUrl.searchParams.set("next", wantedNext);
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: callbackUrl.toString(),
    },
  });

  if (error || !data.url) {
    redirect("/login?error=OAuthSignin");
  }

  redirect(data.url);
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
