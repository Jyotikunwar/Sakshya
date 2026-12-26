import { Suspense } from "react";
import FinanceSidebar from "@/components/Finance/Financesidebar";
import RoleGuard from "@/components/auth/RoleGuard";
import { getPortalSidebarState } from "@/app/actions/topbar";
import { PortalSidebarProvider } from "@/components/shared/PortalSidebarContext";

async function FinanceSidebarLoader() {
  const initialState = await getPortalSidebarState();
  return <FinanceSidebar initialState={initialState} />;
}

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
            <Suspense fallback={<aside className="hidden w-72 shrink-0 bg-slate-900 lg:block" />}>
              <FinanceSidebarLoader />
            </Suspense>
            <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">{children}</div>
          </div>
        </PortalSidebarProvider>
      </RoleGuard>
    </Suspense>
  );
}
