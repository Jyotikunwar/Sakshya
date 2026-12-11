import { Suspense, type ReactNode } from "react";
import DonorSidebar from "@/components/Donor/DonorSidebar";
import RoleGuard from "@/components/auth/RoleGuard";

// TODO: read from the API. Same number as the Waiting for My Confirmation card on the dashboard.
const PENDING_CONFIRMATIONS = 1;

export default function DonorLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <RoleGuard allowedRoles={["DONOR"]}>
        <div className="flex min-h-screen bg-slate-50">
          <DonorSidebar pendingCount={PENDING_CONFIRMATIONS} />
          <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        </div>
      </RoleGuard>
    </Suspense>
  );
}
