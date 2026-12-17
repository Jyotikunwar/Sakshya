import { Suspense } from "react";
import Sidebar from "@/components/Manager/sidebar";
import RoleGuard from "@/components/auth/RoleGuard";
import { PortalSidebarProvider } from "@/components/shared/PortalSidebarContext";

export default function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <RoleGuard allowedRoles={["PROJECT_MANAGER"]}>
        <PortalSidebarProvider>
          <div className="sakshya-portal flex min-h-screen bg-slate-50 text-slate-900 antialiased">
            <Suspense fallback={<aside className="hidden w-72 shrink-0 bg-slate-900 lg:block" />}>
              <Sidebar />
            </Suspense>
            <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">{children}</div>
          </div>
        </PortalSidebarProvider>
      </RoleGuard>
    </Suspense>
  );
}
