import { Suspense } from "react";
import { connection } from "next/server";
import { getPortalGuardState } from "@/lib/auth";
import { getManagerProjectsData } from "@/app/actions/manager/project";
import ManagerProjectsClient from "@/components/Manager/ManagerProjectsClient";
import PortalRedirect from "@/components/auth/PortalRedirect";

async function ManagerProjectsLoader() {
  await connection();
  const guard = await getPortalGuardState(["PROJECT_MANAGER"]);
  if (!guard.ok) {
    return guard.redirectTo ? <PortalRedirect to={guard.redirectTo} /> : null;
  }
  const data = await getManagerProjectsData();
  return <ManagerProjectsClient initialData={data} />;
}

export default function ProjectsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 sm:p-8">
          <div className="h-8 w-44 animate-pulse rounded bg-slate-200" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        </div>
      }
    >
      <ManagerProjectsLoader />
    </Suspense>
  );
}
