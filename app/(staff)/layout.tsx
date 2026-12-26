import { Suspense } from "react";
import StaffSidebar from "@/components/Staff/StaffSidebar";
import RoleGuard from "@/components/auth/RoleGuard";
import { getPortalSidebarState } from "@/app/actions/topbar";
import { PortalSidebarProvider } from "@/components/shared/PortalSidebarContext";

async function StaffSidebarLoader() {
  const initialState = await getPortalSidebarState();
  return <StaffSidebar initialState={initialState} />;
}

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <RoleGuard allowedRoles={["STAFF"]}>
        <PortalSidebarProvider>
          <div className="sakshya-portal flex min-h-screen bg-slate-50 text-slate-900 antialiased">
            <Suspense
              fallback={
                <aside className="hidden w-72 shrink-0 bg-slate-900 lg:block" />
              }
            >
              <StaffSidebarLoader />
            </Suspense>
            <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
              {children}
            </div>
          </div>
        </PortalSidebarProvider>
      </RoleGuard>
    </Suspense>
  );
}
