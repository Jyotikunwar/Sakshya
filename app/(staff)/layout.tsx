import { Suspense } from "react";
import StaffSidebar from "@/components/Staff/StaffSidebar";
import RoleGuard from "@/components/auth/RoleGuard";

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <RoleGuard allowedRoles={["STAFF"]}>
        <div className="sakshya-portal flex min-h-screen bg-slate-50 text-slate-900 antialiased">
          <Suspense
            fallback={
              <aside className="hidden w-72 shrink-0 bg-slate-900 md:block" />
            }
          >
            <StaffSidebar />
          </Suspense>
          <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        </div>
      </RoleGuard>
    </Suspense>
  );
}
