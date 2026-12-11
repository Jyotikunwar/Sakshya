// Shown after the registration form is sent (/register/submitted).
// It is static on purpose: it does not read anything from the address bar.

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export default function RegisterSubmittedPage() {
  return (
    <div className="w-full max-w-md">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-xs sm:p-8">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </span>

        <h1 className="mt-4 text-xl font-bold text-slate-900">Application received</h1>
        <p className="mt-2 text-sm text-slate-600">
          Thank you. Your organization registration is pending approval from a Platform Admin.
        </p>

        <ol className="mt-5 flex flex-col gap-2 rounded-xl bg-slate-50 p-4 text-left text-xs text-slate-600">
          <li>
            <strong className="text-slate-800">1. Review.</strong> A Platform Admin verifies your
            organization details and registration document.
          </li>
          <li>
            <strong className="text-slate-800">2. Approval.</strong> Your account stays pending until
            the admin approves your organization (rejected applications cannot sign in).
          </li>
          <li>
            <strong className="text-slate-800">3. Sign in.</strong> Once approved, sign in on the
            login page using the manager email and password you created.
          </li>
        </ol>

        <p className="mt-4 text-xs text-slate-500">
          Did not get an email? Check your spam folder, or contact Sakshya support.
        </p>

        <Link
          href="/login"
          className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  );
}