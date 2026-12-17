import { Suspense } from "react";
import AdminSidebar from "@/components/Admin/adminsidebar";
import RoleGuard from "@/components/auth/RoleGuard";
import { PortalSidebarProvider } from "@/components/shared/PortalSidebarContext";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <RoleGuard allowedRoles={["SUPER_ADMIN"]}>
        <PortalSidebarProvider>
          <div className="sakshya-portal flex min-h-screen bg-slate-50 text-slate-900 antialiased">
            <AdminSidebar />
            <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
              {children}
            </div>
          </div>
        </PortalSidebarProvider>
      </RoleGuard>
    </Suspense>
  );
}
