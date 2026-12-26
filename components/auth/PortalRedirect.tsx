"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

export default function PortalRedirect({ to }: { to: string }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);

  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-3 p-6 text-center text-slate-600">
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      <p className="text-sm font-medium text-slate-700">Redirecting to your portal...</p>
      <Link href={to} className="text-xs font-semibold text-blue-600 hover:underline">
        Continue manually
      </Link>
    </div>
  );
}
