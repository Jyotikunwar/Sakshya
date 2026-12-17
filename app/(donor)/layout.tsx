import { Suspense, type ReactNode } from "react";
import DonorSidebar from "@/components/Donor/DonorSidebar";
import RoleGuard from "@/components/auth/RoleGuard";
import { getMyPendingFundingCount } from "@/app/actions/donor/confirmations";
import { PortalSidebarProvider } from "@/components/shared/PortalSidebarContext";

async function DonorSidebarWithCount() {
  const pendingCount = await getMyPendingFundingCount();
  return <DonorSidebar pendingCount={pendingCount} />;
}

export default function DonorLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <RoleGuard allowedRoles={["DONOR"]}>
        <PortalSidebarProvider>
          <div className="sakshya-portal flex min-h-screen bg-slate-50 text-slate-900 antialiased">
            <Suspense
              fallback={<aside className="hidden w-72 shrink-0 bg-slate-900 lg:block" />}
            >
              <DonorSidebarWithCount />
            </Suspense>
            <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">{children}</div>
          </div>
        </PortalSidebarProvider>
      </RoleGuard>
    </Suspense>
  );
}
