// Put this file at app/(auth)/layout.tsx.
// The folder name (auth) is a route group, so it is NOT part of the URL:
//   app/(auth)/login/page.tsx                 -> /login
//   app/(auth)/register/page.tsx              -> /register
//   app/(auth)/register/submitted/page.tsx    -> /register/submitted
// These pages have no sidebar. Each page sets its own card width.

import type { ReactNode } from "react";
import Link from "next/link";
import { SakshyaLogo } from "@/components/Landing/SakshyaLogo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-slate-50 px-4 py-10 sm:py-14">
      {/* Brand */}
      <Link href="/" className="group mb-8 focus:outline-none">
        <SakshyaLogo theme="light" subtitle="NGO Transparency" />
      </Link>

      <main className="flex w-full flex-1 flex-col items-center">{children}</main>

      <p className="mt-10 text-center text-xs text-slate-400">
        Sakshya is a working name. Need help? Contact your organization&apos;s Project Manager.
      </p>
    </div>
  );
}
