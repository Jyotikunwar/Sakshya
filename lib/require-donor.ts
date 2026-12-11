import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server"; // tapai ko supabase server client ko path milaunus
import { prisma } from "@/lib/prisma";

// Donor page / action ko suruma call garne.
// - login chhaina              -> /login
// - role DONOR hoina           -> Error
// - Donor profile jodieko chhaina (DonorUser row chhaina) -> Error
export async function requireDonor() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) redirect("/login");

  const user = await prisma.user.findFirst({
    where: {
      isActive: true,
      OR: [
        { supabaseId: authUser.id },
        ...(authUser.email ? [{ email: authUser.email }] : []),
      ],
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      donorAccount: {
        select: { donor: { select: { id: true, name: true } } },
      },
    },
  });

  if (!user) redirect("/login");

  if (user.role !== "DONOR") {
    throw new Error("Yo page donor ko lagi matra ho.");
  }
  if (!user.donorAccount) {
    throw new Error("Tapai ko account kunai donor profile sanga jodiyeko chhaina.");
  }

  return { user, donor: user.donorAccount.donor };
}