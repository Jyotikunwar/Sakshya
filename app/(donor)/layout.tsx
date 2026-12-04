// Put this file at app/(donor)/donor/layout.tsx.
// Every page under /donor/... is shown next to the donor sidebar.

import type { ReactNode } from "react";
import DonorSidebar from "@/components/Donor/DonorSidebar";

// TODO: protect this area. If the logged-in user is not a donor, redirect away.
// The backend must also check the role and the project access on every request.

// TODO: read from the API. Same number as the Waiting for My Confirmation card on the dashboard.
const PENDING_CONFIRMATIONS = 1;

export default function DonorLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <DonorSidebar pendingCount={PENDING_CONFIRMATIONS} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}