import { Suspense } from "react";
import { connection } from "next/server";
import { getPortalGuardState } from "@/lib/auth";
import { getAdminDashboardData } from "@/app/actions/admin/dashboard";
import AdminDashboardView from "./AdminDashboardView";
import PortalRedirect from "@/components/auth/PortalRedirect";

async function AdminDashboardLoader({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await connection();
  const guard = await getPortalGuardState(["SUPER_ADMIN"]);
  if (!guard.ok) {
    return guard.redirectTo ? <PortalRedirect to={guard.redirectTo} /> : null;
  }
  const { q = "" } = await searchParams;
  const query = q.trim().slice(0, 100);
  const data = await getAdminDashboardData();

  return <AdminDashboardView initialData={data} initialQuery={query} />;
}

export default function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-6 sm:p-8">
          <div className="h-8 w-52 animate-pulse rounded bg-slate-200" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        </div>
      }
    >
      <AdminDashboardLoader searchParams={searchParams} />
    </Suspense>
  );
}
