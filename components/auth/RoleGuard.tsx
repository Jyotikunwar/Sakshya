import type { ReactNode } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { getPortalGuardState } from "@/lib/auth";
import type { AppUserRole } from "@/lib/auth-routes";
import PortalRedirect from "@/components/auth/PortalRedirect";

export default async function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: readonly AppUserRole[];
  children: ReactNode;
}) {
  await connection();
  const guard = await getPortalGuardState(allowedRoles);

  if (!guard.ok) {
    if (guard.redirectTo) {
      return <PortalRedirect to={guard.redirectTo} />;
    }
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Connection interrupted</h2>
          <p className="mt-1.5 text-xs text-slate-500">{guard.errorMessage}</p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Back to Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
