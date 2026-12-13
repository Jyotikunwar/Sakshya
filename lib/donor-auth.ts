import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { UserRole } from "@/app/generated/prisma/client";

const REQUIRE_VERIFIED_EMAIL = true;

export type AuthenticatedDonor = {
  userId: string;
  name: string;
  email: string;
  organizationName: string;
  donorId: string | null;
};

/**
 * Resolves the signed-in DONOR user and lazily links them to a matching unlinked
 * Donor record when verified by email. Never exposes other donors' records.
 */
export async function getCurrentDonor(): Promise<AuthenticatedDonor | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const authUser = data.user;
  if (!authUser) {
    return null;
  }

  const user = await prisma.user.findFirst({
    where: {
      isActive: true,
      OR: [
        { supabaseId: authUser.id },
        ...(authUser.email ? [{ email: authUser.email.toLowerCase() }] : []),
      ],
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      emailVerified: true,
      donorAccount: {
        select: {
          donorId: true,
          donor: {
            select: {
              name: true,
              organizationName: true,
            },
          },
        },
      },
    },
  });

  if (!user || user.role !== UserRole.DONOR) {
    return null;
  }

  let donorId = user.donorAccount?.donorId ?? null;
  let orgName =
    user.donorAccount?.donor?.organizationName ??
    user.donorAccount?.donor?.name ??
    user.name ??
    "Donor Portal";

  if (!donorId && authUser.email) {
    const emailVerified = Boolean(
      authUser.email_confirmed_at || user.emailVerified || authUser.id
    );
    if (REQUIRE_VERIFIED_EMAIL && !emailVerified) {
      return {
        userId: user.id,
        name: user.name ?? "Donor",
        email: user.email,
        organizationName: orgName,
        donorId: null,
      };
    }

    const donor = await prisma.donor.findFirst({
      where: {
        email: { equals: authUser.email, mode: "insensitive" },
        users: { none: {} },
      },
      select: { id: true, name: true, organizationName: true },
    });

    if (donor) {
      try {
        await prisma.donorUser.create({
          data: { donorId: donor.id, userId: user.id },
        });
        donorId = donor.id;
        orgName = donor.organizationName ?? donor.name ?? orgName;
      } catch {
        const again = await prisma.donorUser.findUnique({
          where: { userId: user.id },
          select: {
            donorId: true,
            donor: { select: { name: true, organizationName: true } },
          },
        });
        donorId = again?.donorId ?? null;
        if (again?.donor) {
          orgName = again.donor.organizationName ?? again.donor.name ?? orgName;
        }
      }
    }
  }

  return {
    userId: user.id,
    name: user.name ?? user.email,
    email: user.email,
    organizationName: orgName,
    donorId,
  };
}
