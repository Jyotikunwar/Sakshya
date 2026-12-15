"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import OAuthButtons from "@/components/auth/OAuthButtons";
import { signUpWithPasswordAction } from "@/lib/auth-actions";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d\s-]{7,18}$/;

type DonorTypeChoice = "INDIVIDUAL" | "ORGANIZATION" | "CORPORATE";

const inputCls =
  "mt-1 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2";
const okBorder = "border-slate-200 focus:border-blue-500 focus:ring-blue-100";
const badBorder = "border-rose-400 focus:border-rose-500 focus:ring-rose-100";

export default function DonorSignUpBox() {
  const formId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const orgRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [donorType, setDonorType] = useState<DonorTypeChoice>("INDIVIDUAL");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    organizationName?: string;
    email?: string;
    phone?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isPending) return;

    setFormError("");
    setSuccessMessage("");

    const next: {
      name?: string;
      organizationName?: string;
      email?: string;
      phone?: string;
      password?: string;
    } = {};

    if (!name.trim()) next.name = "Enter your full name.";
    if (donorType !== "INDIVIDUAL" && !organizationName.trim()) {
      next.organizationName = "Enter your organization or institution name.";
    }
    if (!email.trim()) next.email = "Enter your email.";
    else if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address.";
    if (!phone.trim()) next.phone = "Enter your phone number.";
    else if (!PHONE_RE.test(phone.trim())) next.phone = "Enter a valid phone number.";
    if (!password) next.password = "Enter a password.";
    else if (password.length < 6) next.password = "Password must be at least 6 characters.";

    setErrors(next);
    if (next.name) return nameRef.current?.focus();
    if (next.organizationName) return orgRef.current?.focus();
    if (next.email) return emailRef.current?.focus();
    if (next.phone) return phoneRef.current?.focus();
    if (next.password) return passwordRef.current?.focus();

    startTransition(async () => {
      const result = await signUpWithPasswordAction({
        name,
        email,
        phone,
        donorType,
        organizationName,
        address,
        password,
      });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setSuccessMessage(result.message);
      setPassword("");
    });
  }

  return (
    <div>
      <h1 className="text-xl font-bold text-slate-900">Sign up as a Donor</h1>
      <p className="mt-1 text-sm text-slate-500">
        Sign in with Google for instant Donor access, or fill in your details below.
      </p>

      <div className="mt-5">
        <OAuthButtons
          mode="login"
          providers={["google"]}
          googleLabel="Sign in with Google"
          onStart={() => {
            setFormError("");
            setSuccessMessage("");
          }}
        />
      </div>

      <div className="relative my-6 flex items-center justify-center">
        <span className="h-px w-full bg-slate-200" />
        <span className="bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Or register with details
        </span>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{formError}</p>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{successMessage}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${formId}-name`}
              className="text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Full name <span className="text-rose-500">*</span>
            </label>
            <input
              id={`${formId}-name`}
              ref={nameRef}
              type="text"
              autoComplete="name"
              placeholder="Your full name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              aria-invalid={errors.name ? true : undefined}
              className={`${inputCls} ${errors.name ? badBorder : okBorder}`}
            />
            {errors.name && (
              <p className="mt-1 text-xs font-medium text-rose-600">{errors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${formId}-donorType`}
              className="text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Donor type <span className="text-rose-500">*</span>
            </label>
            <select
              id={`${formId}-donorType`}
              value={donorType}
              onChange={(e) => {
                const nextType = e.target.value as DonorTypeChoice;
                setDonorType(nextType);
                if (nextType === "INDIVIDUAL" && errors.organizationName) {
                  setErrors((prev) => ({ ...prev, organizationName: undefined }));
                }
              }}
              className={`${inputCls} cursor-pointer ${okBorder}`}
            >
              <option value="INDIVIDUAL">Individual Donor</option>
              <option value="ORGANIZATION">Organization / Foundation</option>
              <option value="CORPORATE">Corporate Partner</option>
            </select>
          </div>
        </div>

        {donorType !== "INDIVIDUAL" && (
          <div>
            <label
              htmlFor={`${formId}-orgName`}
              className="text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Organization / Institution name <span className="text-rose-500">*</span>
            </label>
            <input
              id={`${formId}-orgName`}
              ref={orgRef}
              type="text"
              autoComplete="organization"
              placeholder="e.g. Himalayan Relief Foundation"
              value={organizationName}
              onChange={(e) => {
                setOrganizationName(e.target.value);
                if (errors.organizationName) {
                  setErrors((prev) => ({ ...prev, organizationName: undefined }));
                }
              }}
              aria-invalid={errors.organizationName ? true : undefined}
              className={`${inputCls} ${errors.organizationName ? badBorder : okBorder}`}
            />
            {errors.organizationName && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.organizationName}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${formId}-email`}
              className="text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Email <span className="text-rose-500">*</span>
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
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              aria-invalid={errors.email ? true : undefined}
              className={`${inputCls} ${errors.email ? badBorder : okBorder}`}
            />
            {errors.email && (
              <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${formId}-phone`}
              className="text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Phone number <span className="text-rose-500">*</span>
            </label>
            <input
              id={`${formId}-phone`}
              ref={phoneRef}
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="98XXXXXXXX"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              aria-invalid={errors.phone ? true : undefined}
              className={`${inputCls} ${errors.phone ? badBorder : okBorder}`}
            />
            {errors.phone && (
              <p className="mt-1 text-xs font-medium text-rose-600">{errors.phone}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${formId}-address`}
              className="text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Address{" "}
              <span className="font-normal normal-case text-slate-400">(optional)</span>
            </label>
            <input
              id={`${formId}-address`}
              type="text"
              autoComplete="street-address"
              placeholder="City, Country"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={`${inputCls} ${okBorder}`}
            />
          </div>

          <div>
            <label
              htmlFor={`${formId}-password`}
              className="text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id={`${formId}-password`}
                ref={passwordRef}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Min. 6 characters"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                }}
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
          {isPending ? "Creating account..." : "Create Donor account"}
        </button>
      </form>
    </div>
  );
}
