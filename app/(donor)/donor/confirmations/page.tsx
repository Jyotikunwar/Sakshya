import { Suspense } from "react";
import { connection } from "next/server";
import { getMyFundings } from "@/app/actions/donor/confirmations";
import DonorConfirmationsClient from "@/components/Donor/DonorConfirmationsClient";

async function DonorConfirmationsLoader() {
  await connection();
  const initialFunding = await getMyFundings();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });

  return <DonorConfirmationsClient initialFunding={initialFunding} today={today} />;
}

export default function FundingConfirmationsPage() {
  return (
    <Suspense
      fallback={
        <>
          <header className="border-b border-slate-200/80 bg-white px-6 py-5 sm:px-8">
            <h1 className="text-xl font-bold text-slate-900">Funding Confirmations</h1>
          </header>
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
