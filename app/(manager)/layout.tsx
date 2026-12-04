import { Suspense } from "react";
import Sidebar from "@/components/Manager/sidebar";

export default function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 antialiased">
      <Suspense fallback={<aside className="hidden w-72 shrink-0 bg-slate-900 md:block" />}>
        <Sidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}