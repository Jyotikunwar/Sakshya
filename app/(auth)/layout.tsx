// Put this file at app/(auth)/layout.tsx.
// The folder name (auth) is a route group, so it is NOT part of the URL:
//   app/(auth)/login/page.tsx                 -> /login
//   app/(auth)/register/page.tsx              -> /register
//   app/(auth)/register/submitted/page.tsx    -> /register/submitted
// These pages have no sidebar. Each page sets its own card width.

import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-slate-50 px-4 py-10 sm:py-14">
      {/* Brand */}
      <div className="mb-8 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white shadow-xs"
        >
          S
        </span>
        <div className="leading-tight">
          <p className="text-lg font-bold tracking-tight text-slate-900">SAKSHYA</p>
          <p className="text-[11px] font-medium text-slate-500">Projects, spending and results in one place</p>
        </div>
      </div>

      <main className="flex w-full flex-1 flex-col items-center">{children}</main>

      <p className="mt-10 text-center text-xs text-slate-400">
        Sakshya is a working name. Need help? Contact your organization&apos;s Project Manager.
      </p>
    </div>
  );
}
