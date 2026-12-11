import type { ReactNode } from "react";
import { connection } from "next/server";
import { requirePortalRole } from "@/lib/auth";
import type { AppUserRole } from "@/lib/auth-routes";

export default async function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: readonly AppUserRole[];
  children: ReactNode;
}) {
  await connection();
  await requirePortalRole(allowedRoles);
  return <>{children}</>;
}
