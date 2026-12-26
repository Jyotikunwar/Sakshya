import { Suspense } from "react";
import { connection } from "next/server";
import { getPortalGuardState } from "@/lib/auth";
import { getCurrentDonor } from "@/lib/donor-auth";
import { getMyFundings } from "@/app/actions/donor/confirmations";
import DonorConfirmationsClient from "@/components/Donor/DonorConfirmationsClient";
import { PageHeader } from "@/components/Donor/ui";
import PortalRedirect from "@/components/auth/PortalRedirect";

async function DonorConfirmationsLoader() {
  await connection();
  const guard = await getPortalGuardState(["DONOR"]);
  if (!guard.ok) {
    return guard.redirectTo ? <PortalRedirect to={guard.redirectTo} /> : null;
  }
  const [donor, initialFunding] = await Promise.all([
    getCurrentDonor(),
    getMyFundings(),
  ]);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });

  return (
    <DonorConfirmationsClient
      initialFunding={initialFunding}
      today={today}
      donorName={donor?.name || guard.user.name || undefined}
      organizationName={donor?.organizationName || undefined}
    />
  );
}

export default function FundingConfirmationsPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader
            title="Funding Confirmations"
            subtitle="Confirm or review funding recorded for your organization."
            showSearch={false}
          />
          <main className="p-6 sm:p-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
              ))}
            </div>
          </main>
        </>
      }
    >
      <DonorConfirmationsLoader />
    </Suspense>
  );
}
