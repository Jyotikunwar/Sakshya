"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { AlertCircle, ArrowDown, Building2, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import OAuthButtons from "@/components/auth/OAuthButtons";
import { signUpWithPasswordAction } from "@/lib/auth-actions";
import type { SignupRole } from "@/lib/auth-routes";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputCls =
  "mt-1 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2";
const okBorder = "border-slate-200 focus:border-blue-500 focus:ring-blue-100";
const badBorder = "border-rose-400 focus:border-rose-500 focus:ring-rose-100";

export default function DonorSignUpBox() {
  const formId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [role, setRole] = useState<SignupRole>("DONOR");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleRoleChange(nextRole: SignupRole) {
    setRole(nextRole);
    setFormError("");
    setSuccessMessage("");
    setErrors({});
  }

  function scrollToOrgForm() {
    const form = document.getElementById("org-register-form");
    form?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      document.getElementById("reg-orgName")?.focus();
    }, 250);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isPending) return;

    setFormError("");
    setSuccessMessage("");

    const next: {
      name?: string;
      email?: string;
      password?: string;
    } = {};
    if (!name.trim()) next.name = "Enter your full name.";
    if (!email.trim()) next.email = "Enter your email.";
    else if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address.";
    if (!password) next.password = "Enter a password.";
    else if (password.length < 6) next.password = "Password must be at least 6 characters.";

    setErrors(next);
    if (next.name) return nameRef.current?.focus();
    if (next.email) return emailRef.current?.focus();
    if (next.password) return passwordRef.current?.focus();

    startTransition(async () => {
      const result = await signUpWithPasswordAction({ name, email, password });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setSuccessMessage(result.message);
      setPassword("");
    });
  }

  const isManager = role === "PROJECT_MANAGER";

  return (
    <div className="mb-6 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {isManager ? "Sign up as a Project Manager" : "Sign up as a Donor"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isManager
              ? "Managers must register full organization details below before signing in."
              : "Create your Donor account with email & password or OAuth."}
          </p>
        </div>

        <div
          role="group"
          aria-label="Account role"
          className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-white p-1"
        >
          <button
            type="button"
            onClick={() => handleRoleChange("DONOR")}
            aria-pressed={!isManager}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              !isManager
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Donor
          </button>
          <button
            type="button"
            onClick={() => handleRoleChange("PROJECT_MANAGER")}
            aria-pressed={isManager}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              isManager
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Manager
          </button>
        </div>
      </div>

      {isManager ? (
        <div className="mt-4 rounded-xl border border-blue-200/80 bg-blue-50/70 p-4 text-xs text-slate-700">
          <div className="flex items-start gap-2.5">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <p className="font-semibold text-slate-900">
                Organization information is required for Manager accounts
              </p>
              <p className="mt-1 text-slate-600">
                To register and sign in as a Project Manager, fill out your organization name,
                type, registration/document number, location, mobile number, registration
                certificate, and password in the form below.
              </p>
              <button
                type="button"
                onClick={scrollToOrgForm}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <span>Complete organization registration below</span>
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {formError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{formError}</p>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{successMessage}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-3">
            <div>
              <label
                htmlFor={`${formId}-name`}
                className="text-xs font-bold uppercase tracking-wide text-slate-700"
              >
                Full name
              </label>
              <input
                id={`${formId}-name`}
                ref={nameRef}
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={errors.name ? true : undefined}
                className={`${inputCls} ${errors.name ? badBorder : okBorder}`}
              />
              {errors.name && (
                <p className="mt-1 text-xs font-medium text-rose-600">{errors.name}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  autoComplete="email"
                  inputMode="email"
                  spellCheck={false}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={errors.email ? true : undefined}
                  className={`${inputCls} ${errors.email ? badBorder : okBorder}`}
                />
                {errors.email && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p>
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
                    autoComplete="new-password"
                    placeholder="Min. 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={errors.password ? true : undefined}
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
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.password}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPending ? "Creating account..." : "Create Donor account with Email"}
            </button>
          </form>

          <div className="relative my-4 flex items-center justify-center">
            <span className="h-px w-full bg-slate-200" />
            <span className="bg-slate-50 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Or
            </span>
            <span className="h-px w-full bg-slate-200" />
          </div>

          <OAuthButtons mode="register" />
        </>
      )}
    </div>
  );
}
