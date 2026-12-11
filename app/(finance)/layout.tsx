import { Suspense } from "react";
import FinanceSidebar from "@/components/Finance/Financesidebar";
import RoleGuard from "@/components/auth/RoleGuard";

export default function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <RoleGuard allowedRoles={["FINANCE_MANAGER", "FINANCE_OFFICER"]}>
        <div className="flex min-h-screen bg-slate-50">
          <FinanceSidebar />
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </RoleGuard>
    </Suspense>
  );
}
