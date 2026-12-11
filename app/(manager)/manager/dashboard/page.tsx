import { Suspense } from "react";
import { connection } from "next/server";
import { getDashboardData } from "@/app/actions/manager/dashboard";
import ManagerDashboardClient from "@/components/Manager/ManagerDashboardClient";

async function ManagerDashboardLoader() {
  await connection();
  const data = await getDashboardData();
  return <ManagerDashboardClient data={data} />;
}

export default function ManagerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 sm:p-8">
          <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        </div>
      }
    >
      <ManagerDashboardLoader />
    </Suspense>
  );
}
