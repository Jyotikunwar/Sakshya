import { Suspense } from "react";
import FinanceSidebar from "@/components/Finance/Financesidebar";
import RoleGuard from "@/components/auth/RoleGuard";
import { PortalSidebarProvider } from "@/components/shared/PortalSidebarContext";

export default function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <RoleGuard allowedRoles={["FINANCE_MANAGER", "FINANCE_OFFICER"]}>
        <PortalSidebarProvider>
          <div className="sakshya-portal flex min-h-screen bg-slate-50 text-slate-900 antialiased">
            <FinanceSidebar />
            <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">{children}</div>
          </div>
        </PortalSidebarProvider>
      </RoleGuard>
    </Suspense>
  );
}
