"use client";

// Organization registration page (/register). One self-contained file. The submit is a MOCK for now.
//
// What this page does (BRD §9, TRD §9.3):
// - An organization applies here. There is NO password on this form.
// - The application is saved with status "pending". A Platform Admin approves or rejects it.
// - When approved, the first Project Manager account is created and an invitation email is sent.
//   The Project Manager sets the password from that email link.
//
// TODO for the real version:
// - send the form to your API and save the file in private storage (signed upload)
// - add bot protection (for example a CAPTCHA) and rate limiting on this endpoint
// - if the email is already registered, do not say so on screen; send that person an email instead

import { Suspense, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Building2, Eye, EyeOff, Loader2, UserCheck } from "lucide-react";
import DonorSignUpBox from "@/components/auth/DonorSignUpBox";
import { registerOrganizationManagerAction } from "@/lib/auth-actions";
import {
  getDistrictsForProvince,
  NEPAL_PROVINCES,
} from "@/lib/nepal-locations";

/* ------------------------------------------------------------------ */
/* Options and rules                                                   */
/* ------------------------------------------------------------------ */

const ORG_TYPES = [
  "NGO (Nepali)",
  "INGO (International NGO)",
  "Community-based organization",
  "Club / association",
  "Other",
];

const PROVINCES = NEPAL_PROVINCES;

const MAX_UPLOAD_MB = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Nepali mobile number: 98XXXXXXXX or 97XXXXXXXX, with or without +977. Spaces and dashes are ignored.
const PHONE_RE = /^(?:\+?977)?9[78]\d{8}$/;

type FieldName =
  | "orgName"
  | "orgType"
  | "registrationNo"
  | "swcNo"
  | "province"
  | "district"
  | "contactName"
  | "email"
  | "phone"
  | "password"
  | "document"
  | "agree";

type Values = {
  orgName: string;
  orgType: string;
  registrationNo: string;
  swcNo: string;
  province: string;
  district: string;
  contactName: string;
  email: string;
  phone: string;
  password: string;
  agree: boolean;
};

type Errors = Partial<Record<FieldName, string>>;

// The order the fields appear on the page, so the first wrong one gets the focus.
const FIELD_ORDER: FieldName[] = [
  "orgName", "orgType", "registrationNo", "swcNo", "province", "district",
  "contactName", "email", "phone", "password", "document", "agree",
];

function validate(v: Values, file: File | null): Errors {
  const e: Errors = {};
  if (!v.orgName.trim()) e.orgName = "Enter the organization's name.";
  if (!v.orgType) e.orgType = "Choose the type of organization.";
  if (!v.registrationNo.trim()) e.registrationNo = "Enter the registration/document number.";
  if (!v.province) e.province = "Choose the province.";
  if (!v.district.trim()) e.district = "Enter the district.";
  if (!v.contactName.trim()) e.contactName = "Enter the manager's full name.";
  if (!v.email.trim()) e.email = "Enter an email address.";
  else if (!EMAIL_RE.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (!v.phone.trim()) e.phone = "Enter a mobile number.";
  else if (!PHONE_RE.test(v.phone.replace(/[\s-]/g, ""))) e.phone = "Enter a Nepali mobile number, for example 98XXXXXXXX.";
  if (!v.password) e.password = "Create a password for manager sign-in.";
  else if (v.password.length < 6) e.password = "Password must be at least 6 characters.";
  if (!file) e.document = "Upload the organization registration document.";
  else {
    const fileError = checkFile(file);
    if (fileError) e.document = fileError;
  }
  if (!v.agree) e.agree = "You must agree to continue.";
  return e;
}

function checkFile(file: File) {
  const okType = file.type === "application/pdf" || file.type.startsWith("image/");
  if (!okType) return "Upload a PDF or an image.";
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `The file is larger than ${MAX_UPLOAD_MB} MB.`;
  return "";
}

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

const inputCls =
  "mt-1 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2";
const okBorder = "border-slate-200 focus:border-blue-500 focus:ring-blue-100";
const badBorder = "border-rose-400 focus:border-rose-500 focus:ring-rose-100";

function Field({
  name,
  label,
  required,
  hint,
  error,
  children,
}: {
  name: FieldName;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={`reg-${name}`} className="text-xs font-bold uppercase tracking-wide text-slate-700">
        {label} {required ? <span className="text-rose-500" aria-hidden="true">*</span> : <span className="font-normal normal-case text-slate-400">(optional)</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`reg-${name}-hint`} className="mt-1 text-[11px] text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={`reg-${name}-error`} className="mt-1 text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-1 border-b border-slate-100 pb-2 text-sm font-bold text-slate-900 w-full">{title}</legend>
      {children}
    </fieldset>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type RegisterMode = "donor" | "organization";

function RegisterCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("type");
  const initialMode: RegisterMode =
    initialParam === "organization" || initialParam === "org" ? "organization" : "donor";

  const [mode, setMode] = useState<RegisterMode>(initialMode);
  const formRef = useRef<HTMLFormElement>(null);

  const [values, setValues] = useState<Values>({
    orgName: "", orgType: "", registrationNo: "", swcNo: "", province: "", district: "",
    contactName: "", email: "", phone: "", password: "", agree: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState("");
  const [loading, setLoading] = useState(false);

  const errorCount = Object.keys(errors).length;

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    // Clear the message of a field as soon as the person edits it.
    if (errors[key as FieldName]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  // Props every input gets: id, name and the links a screen reader needs.
  function fp(name: FieldName) {
    const describedBy = errors[name] ? `reg-${name}-error` : `reg-${name}-hint`;
    return {
      id: `reg-${name}`,
      name,
      "aria-invalid": errors[name] ? true : undefined,
      "aria-describedby": describedBy,
    } as const;
  }
  const border = (name: FieldName) => (errors[name] ? badBorder : okBorder);

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    setFile(picked);
    const problem = picked ? checkFile(picked) : "Upload the organization registration document.";
    setErrors((prev) => ({ ...prev, document: problem || undefined }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setSubmitError("");

    // 1) Check the fields on the page first (the server checks again).
    const found = validate(values, file);
    setErrors(found);
    const firstBad = FIELD_ORDER.find((name) => found[name]);
    if (firstBad) {
      const el = formRef.current?.elements.namedItem(firstBad);
      if (el instanceof HTMLElement) el.focus();
      return;
    }

    // 2) Register the organization & manager account on the backend.
    if (!file) return;
    setLoading(true);
    try {
      const result = await registerOrganizationManagerAction({
        orgName: values.orgName.trim(),
        orgType: values.orgType,
        registrationNo: values.registrationNo.trim(),
        swcNo: values.swcNo.trim(),
        province: values.province,
        district: values.district.trim(),
        contactName: values.contactName.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.replace(/[\s-]/g, ""),
        password: values.password,
        documentName: file.name,
        documentMime: file.type || "application/octet-stream",
        documentSize: file.size,
        agree: values.agree,
      });
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }
      if (result.redirectTo) {
        router.push(result.redirectTo);
        router.refresh();
      } else {
        router.push("/register/submitted");
      }
    } catch {
      setSubmitError("We could not send your application. Check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-2xl">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
        {/* Account Type Switcher: Donor (Google OAuth + Email) vs Organization (Full Org Form, No Google) */}
        <div
          role="tablist"
          aria-label="Registration account type"
          className="mb-6 grid grid-cols-2 gap-2 rounded-xl border border-slate-200/90 bg-slate-50 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "donor"}
            onClick={() => setMode("donor")}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition cursor-pointer sm:text-sm ${
              mode === "donor"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-white hover:text-slate-900"
            }`}
          >
            <UserCheck className="h-4 w-4 shrink-0" />
            <span>Donor</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "organization"}
            onClick={() => setMode("organization")}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition cursor-pointer sm:text-sm ${
              mode === "organization"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-white hover:text-slate-900"
            }`}
          >
            <Building2 className="h-4 w-4 shrink-0" />
            <span>Organization</span>
          </button>
        </div>

        {mode === "donor" ? (
          <div>
            <DonorSignUpBox />

            <p className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">
                Sign in
              </Link>
            </p>
          </div>
        ) : (
          <div>
            <h1 id="org-register-form" className="text-xl font-bold text-slate-900 scroll-mt-6">
              Register your organization
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              All organization details, contact number, registration/document number, certificate, and
              manager password are required. Your organization will be reviewed by a Platform Admin
              before you can sign in.
            </p>

        {(errorCount > 0 || submitError) && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {submitError ||
                `Please fix ${errorCount} field${errorCount === 1 ? "" : "s"} below and try again.`}
            </p>
          </div>
        )}

        <form ref={formRef} onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-7">
          <Section title="Organization">
            <Field name="orgName" label="Organization name" required error={errors.orgName}>
              <input
                {...fp("orgName")}
                type="text"
                autoComplete="organization"
                value={values.orgName}
                onChange={(e) => set("orgName", e.target.value)}
                className={`${inputCls} ${border("orgName")}`}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field name="orgType" label="Type" required error={errors.orgType}>
                <select
                  {...fp("orgType")}
                  value={values.orgType}
                  onChange={(e) => set("orgType", e.target.value)}
                  className={`${inputCls} cursor-pointer ${border("orgType")}`}
                >
                  <option value="">Choose a type</option>
                  {ORG_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>

              <Field name="registrationNo" label="Registration number" required error={errors.registrationNo}>
                <input
                  {...fp("registrationNo")}
                  type="text"
                  value={values.registrationNo}
                  onChange={(e) => set("registrationNo", e.target.value)}
                  className={`${inputCls} ${border("registrationNo")}`}
                />
              </Field>
            </div>

            <Field
              name="swcNo"
              label="Social Welfare Council (SWC) affiliation number"
              hint="Leave empty if you do not have one."
              error={errors.swcNo}
            >
              <input
                {...fp("swcNo")}
                type="text"
                value={values.swcNo}
                onChange={(e) => set("swcNo", e.target.value)}
                className={`${inputCls} ${border("swcNo")}`}
              />
            </Field>
          </Section>

          <Section title="Location">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field name="province" label="Province" required error={errors.province}>
                <select
                  {...fp("province")}
                  value={values.province}
                  onChange={(e) => {
                    const nextProvince = e.target.value;
                    const validDistricts = getDistrictsForProvince(nextProvince);
                    setValues((prev) => ({
                      ...prev,
                      province: nextProvince,
                      district: validDistricts.includes(prev.district) ? prev.district : "",
                    }));
                    if (errors.province || errors.district) {
                      setErrors((prev) => ({
                        ...prev,
                        province: undefined,
                        district: undefined,
                      }));
                    }
                  }}
                  className={`${inputCls} cursor-pointer ${border("province")}`}
                >
                  <option value="">Choose a province</option>
                  {PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                name="district"
                label="District"
                required
                hint={!values.province ? "Select a province to load its districts." : undefined}
                error={errors.district}
              >
                <select
                  {...fp("district")}
                  value={values.district}
                  disabled={!values.province}
                  onChange={(e) => set("district", e.target.value)}
                  className={`${inputCls} ${
                    values.province
                      ? "cursor-pointer"
                      : "cursor-not-allowed bg-slate-50 text-slate-400"
                  } ${border("district")}`}
                >
                  <option value="">
                    {values.province ? "Choose a district" : "Select a province first"}
                  </option>
                  {getDistrictsForProvince(values.province).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Section>

          <Section title="Contact person &amp; Manager account">
            <p className="-mt-2 text-xs text-slate-500">
              This person becomes the Project Manager and signs in using the email and password below.
            </p>
            <Field name="contactName" label="Full name" required error={errors.contactName}>
              <input
                {...fp("contactName")}
                type="text"
                autoComplete="name"
                value={values.contactName}
                onChange={(e) => set("contactName", e.target.value)}
                className={`${inputCls} ${border("contactName")}`}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field name="email" label="Email" required error={errors.email}>
                <input
                  {...fp("email")}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  spellCheck={false}
                  value={values.email}
                  onChange={(e) => set("email", e.target.value)}
                  className={`${inputCls} ${border("email")}`}
                />
              </Field>

              <Field name="phone" label="Mobile number" required hint="For example 98XXXXXXXX" error={errors.phone}>
                <input
                  {...fp("phone")}
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  value={values.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  className={`${inputCls} ${border("phone")}`}
                />
              </Field>
            </div>

            <Field
              name="password"
              label="Manager password"
              required
              hint="Minimum 6 characters. Used to sign in to the Manager dashboard."
              error={errors.password}
            >
              <div className="relative">
                <input
                  {...fp("password")}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Min. 6 characters"
                  value={values.password}
                  onChange={(e) => set("password", e.target.value)}
                  className={`${inputCls} pr-11 ${border("password")}`}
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
            </Field>
          </Section>

          <Section title="Registration document">
            <Field
              name="document"
              label="Registration certificate"
              required
              hint={`PDF or image, up to ${MAX_UPLOAD_MB} MB.`}
              error={errors.document}
            >
              <input
                {...fp("document")}
                type="file"
                accept=".pdf,image/*"
                onChange={handleFile}
                className={`${inputCls} cursor-pointer text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 ${border("document")}`}
              />
            </Field>
            {file && !errors.document && (
              <p className="-mt-2 text-xs text-slate-500">
                Selected: {file.name} ({formatSize(file.size)})
              </p>
            )}
          </Section>

          <div>
            <label className="flex items-start gap-2.5 text-xs text-slate-700">
              <input
                {...fp("agree")}
                type="checkbox"
                checked={values.agree}
                onChange={(e) => set("agree", e.target.checked)}
                className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-200"
              />
              <span>
                I confirm that the details above are correct, and I agree to the platform Terms of Use and Privacy Policy.
              </span>
            </label>
            {errors.agree && (
              <p id="reg-agree-error" className="mt-1 text-xs font-medium text-rose-600">
                {errors.agree}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? "Sending application..." : "Submit application"}
          </button>
        </form>

        <p className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">
            Sign in
          </Link>
        </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-2xl rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
          <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
          <div className="mt-6 h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="mt-3 h-10 w-full animate-pulse rounded-xl bg-slate-100" />
        </div>
      }
    >
      <RegisterCard />
    </Suspense>
  );
}