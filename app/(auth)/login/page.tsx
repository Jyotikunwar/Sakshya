"use client";

import { Suspense, useId, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import OAuthButtons from "@/components/auth/OAuthButtons";
import { signInWithPasswordAction } from "@/lib/auth-actions";
import { getAuthErrorMessage } from "@/lib/auth-routes";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputCls =
  "mt-1 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2";
const okBorder = "border-slate-200 focus:border-blue-500 focus:ring-blue-100";
const badBorder = "border-rose-400 focus:border-rose-500 focus:ring-rose-100";

const isSupabaseReady = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
);

function LoginCard() {
  const formId = useId();
  const searchParams = useSearchParams();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState("");
  const [dismissedQueryError, setDismissedQueryError] = useState(false);
  const [isPending, startTransition] = useTransition();

  const queryErrorCode = dismissedQueryError ? null : searchParams.get("error");
  const displayError = submitError || getAuthErrorMessage(queryErrorCode);
  const wantedNext = searchParams.get("next");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isPending) return;

    setSubmitError("");
    setDismissedQueryError(true);

    const next: { email?: string; password?: string } = {};
    if (!email.trim()) next.email = "Enter your email.";
    else if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address.";
    if (!password) next.password = "Enter your password.";

    setErrors(next);
    if (next.email) return emailRef.current?.focus();
    if (next.password) return passwordRef.current?.focus();

    startTransition(async () => {
      const result = await signInWithPasswordAction({
        email,
        password,
        wantedNext,
      });

      if (result?.error) {
        setSubmitError(result.error);
        setPassword("");
        passwordRef.current?.focus();
      }
    });
  }

  return (
    <div className="w-full max-w-md">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">Sign in</h1>
        <p className="mt-1 text-sm text-slate-500">
          Use your email and password, or continue with OAuth.
        </p>

        {displayError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{displayError}</p>
          </div>
        )}

        {!isSupabaseReady && !displayError && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Set <code className="font-semibold">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
              <code className="font-semibold">.env</code> to enable authentication.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-4">
          <div>
            <label
              htmlFor={`${formId}-email`}
              className="text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Email
            </label>
            <input
              id={`${formId}-email`}
              ref={emailRef}
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              placeholder="you@organization.org"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? `${formId}-email-error` : undefined}
              className={`${inputCls} ${errors.email ? badBorder : okBorder}`}
            />
            {errors.email && (
              <p id={`${formId}-email-error`} className="mt-1 text-xs font-medium text-rose-600">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${formId}-password`}
              className="text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id={`${formId}-password`}
                ref={passwordRef}
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? `${formId}-password-error` : undefined}
                className={`${inputCls} pr-11 ${errors.password ? badBorder : okBorder}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 mt-1 flex items-center px-3 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p id={`${formId}-password-error`} className="mt-1 text-xs font-medium text-rose-600">
                {errors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isPending ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="relative my-5 flex items-center justify-center">
          <span className="h-px w-full bg-slate-200" />
          <span className="absolute bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Or continue with
          </span>
        </div>

        <OAuthButtons
          wantedNext={wantedNext}
          mode="login"
          onStart={() => {
            setSubmitError("");
            setDismissedQueryError(true);
          }}
        />

        <div className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-3 text-xs text-slate-500">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p>
            After signing in, you will be routed automatically to your assigned workspace (Admin,
            Project Manager, Finance, Field Staff, or Donor).
          </p>
        </div>

        <p className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
          New here?{" "}
          <Link href="/register" className="font-semibold text-blue-600 hover:text-blue-700">
            Create an account or register your organization
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
          <div className="h-6 w-24 animate-pulse rounded bg-slate-200" />
          <div className="mt-2 h-4 w-64 animate-pulse rounded bg-slate-100" />
          <div className="mt-6 h-10 w-full animate-pulse rounded-xl bg-slate-100" />
          <div className="mt-3 h-10 w-full animate-pulse rounded-xl bg-slate-100" />
        </div>
      }
    >
      <LoginCard />
    </Suspense>
  );
}
