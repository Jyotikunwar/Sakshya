import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileText,
  HandCoins,
  Landmark,
  MapPin,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";

export const metadata: Metadata = {
  title: "SAKSHYA | NGO/INGO Project Accountability",
  description:
    "Track project funding, approved expenses and verified field impact with SAKSHYA.",
};

const stats = [
  { label: "Registered NGOs & INGOs", value: "108+" },
  { label: "Two-Party Verified Funds", value: "100%" },
  { label: "Tracked & Bill-Backed", value: "NPR 4.2Cr+" },
  { label: "Covered Across Nepal", value: "7 Provinces" },
];

const verificationSteps = [
  {
    step: "STEP 01",
    icon: HandCoins,
    title: "Two-Party Funding",
    description:
      "Donors log grant disbursements and implementing NGOs independently confirm receipt. Funds cannot be counted as project budget until both parties sign off.",
    footer: "DUAL ENTRY • FINANCE LOCK",
    color: "bg-emerald-50 text-emerald-800",
  },
  {
    step: "STEP 02",
    icon: FileCheck2,
    title: "Bill-Backed Expenses",
    description:
      "Every expense report requires an attached VAT/PAN bill, voucher number, and budget-line mapping. Finance Managers review and approve or flag discrepancies in real time.",
    footer: "MANDATORY DOCUMENT MATCH",
    color: "bg-orange-50 text-orange-800",
  },
  {
    step: "STEP 03",
    icon: MapPin,
    title: "Verified Field Evidence",
    description:
      "Field staff upload geo-tagged site photos, beneficiary attendance logs, and milestone completion reports directly linked to the approved financial expenditure.",
    footer: "GPS & TIMESTAMPED PROOF",
    color: "bg-sky-50 text-sky-800",
  },
];

const roles = [
  {
    icon: ShieldCheck,
    title: "Super Admin",
    description:
      "Oversees organization KYC, SWC renewal status, user role provisioning, and immutable system-wide audit logs.",
    tag: "Governance & KYC",
  },
  {
    icon: ClipboardCheck,
    title: "Project Manager",
    description:
      "Structures multi-year project milestones, assigns field staff teams, and validates activity deliverables against timelines.",
    tag: "Milestones & Delivery",
  },
  {
    icon: Wallet,
    title: "Finance Manager",
    description:
      "Confirms incoming donor tranches, audits VAT/PAN bills, enforces budget ceilings, and generates bill-to-activity financial statements.",
    tag: "Ledger & Approvals",
  },
  {
    icon: Users,
    title: "Field Staff",
    description:
      "Captures on-site expense receipts, beneficiary counts, and geo-tagged photographic evidence directly from mobile devices.",
    tag: "Ground Evidence",
  },
  {
    icon: Banknote,
    title: "Donor & Institutional Partner",
    description:
      "Real-time read-only visibility into fund utilization, burn rates, verified bills, and provincial impact dashboards—without waiting for quarterly PDFs.",
    tag: "Donor Transparency",
    wide: true,
  },
];

function SectionEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-emerald-800">
      {children}
    </p>
  );
}

async function CurrentYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[62px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2 text-[#123F35]">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#164D40] text-[11px] font-extrabold">
              S
            </span>
            <span className="text-sm font-extrabold tracking-tight">Sakshya</span>
          </Link>

          <nav className="hidden items-center gap-6 text-[11px] font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-emerald-800">Features</a>
            <a href="#roles" className="hover:text-emerald-800">Roles</a>
            <a href="#impact" className="hover:text-emerald-800">Impact</a>
            <a href="#contact" className="hover:text-emerald-800">Contact</a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-md border border-slate-200 px-3 py-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sign In
            </Link>
            <Link
              href="/organization/register"
              className="rounded-md bg-[#10483B] px-3 py-2 text-[10px] font-semibold text-white hover:bg-[#0B382F]"
            >
              Register Organization
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-10 sm:px-8 md:py-14 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.12em] text-emerald-900">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              SWC-aligned public accountability
            </div>

            <h1 className="mt-4 max-w-lg text-[32px] font-extrabold leading-[1.12] tracking-tight text-[#123D33] sm:text-4xl">
              Every rupee, every result, in one place.
            </h1>

            <p className="mt-4 max-w-lg text-[12px] leading-[1.8] text-slate-600">
              Built for NGOs, INGOs, and institutional donors operating across
              Nepal. SAKSHYA enforces two-party funding confirmation,
              bill-backed expense approvals, and geo-tagged, auditable field
              impact from Kathmandu to all seven provinces.
            </p>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                href="/organization/register"
                className="inline-flex items-center gap-2 rounded-md bg-[#10483B] px-4 py-2.5 text-[10px] font-bold text-white hover:bg-[#0B382F]"
              >
                <Building2 className="h-3.5 w-3.5" />
                Register Organization
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-md border border-slate-200 px-4 py-2.5 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
              >
                <Users className="h-3.5 w-3.5" />
                View Donor Demo
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-[8px] font-medium text-slate-500">
              <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3 text-emerald-800" /> Two-Party Ledger Lock</span>
              <span className="inline-flex items-center gap-1"><FileCheck2 className="h-3 w-3 text-emerald-800" /> Mandatory Voucher Audit</span>
              <span className="inline-flex items-center gap-1"><Landmark className="h-3 w-3 text-emerald-800" /> SWC Compliance Ready</span>
            </div>
          </div>

          {/* Dashboard preview */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_12px_35px_-22px_rgba(15,50,40,0.45)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[8px] font-bold text-slate-700">
                <ShieldCheck className="h-3 w-3 text-emerald-800" />
                LIVE COMPLIANCE LEDGER · FY 2081/82
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-1 text-[7px] font-bold text-emerald-800">
                SWC COMPLIANCE VALID
              </span>
            </div>

            <div
              className="relative flex h-[142px] flex-col justify-end bg-cover bg-center p-3"
              style={{
                backgroundImage:
                  "linear-gradient(0deg, rgba(5,35,28,.88), rgba(5,35,28,.05) 75%), url('https://images.unsplash.com/photo-1529152796827-936b1e1e4d5b?auto=format&fit=crop&w=1200&q=85')",
              }}
            >
              <span className="absolute right-3 top-3 rounded bg-emerald-50 px-2 py-1 text-[7px] font-bold text-emerald-800">
                VERIFIED PROJECT
              </span>
              <p className="text-[7px] font-bold uppercase tracking-wider text-emerald-100">Active grant · rural infrastructure</p>
              <div className="mt-1 flex items-end justify-between gap-3 text-white">
                <div>
                  <h2 className="text-sm font-bold">Rural Wash & School Infrastructure</h2>
                  <p className="mt-0.5 text-[8px] text-white/75">Project ID: PRJ-2081-0042</p>
                </div>
                <div className="text-right">
                  <p className="text-[7px] text-white/70">Verified tranche</p>
                  <p className="text-sm font-extrabold">NPR 48,50,000</p>
                </div>
              </div>
            </div>

            <div className="space-y-0 divide-y divide-slate-100 px-3">
              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-start gap-2">
                  <HandCoins className="mt-0.5 h-3.5 w-3.5 text-emerald-800" />
                  <div>
                    <p className="text-[9px] font-bold text-slate-800">Two-Party Funding Confirmation</p>
                    <p className="mt-0.5 text-[8px] text-slate-500">Donor & project agent signed digital ledger entry</p>
                  </div>
                </div>
                <span className="rounded bg-emerald-50 px-2 py-1 text-[7px] font-bold text-emerald-800">CONFIRMED</span>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-start gap-2">
                  <FileText className="mt-0.5 h-3.5 w-3.5 text-orange-700" />
                  <div>
                    <p className="text-[9px] font-bold text-slate-800">Bill-Backed Expense Approval</p>
                    <p className="mt-0.5 text-[8px] text-slate-500">VAT/PAN voucher matched against approved budget</p>
                  </div>
                </div>
                <span className="rounded bg-orange-50 px-2 py-1 text-[7px] font-bold text-orange-800">AUDITED</span>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 text-sky-700" />
                  <div>
                    <p className="text-[9px] font-bold text-slate-800">Field Evidence & Beneficiary Log</p>
                    <p className="mt-0.5 text-[8px] text-slate-500">Geo-tagged site inspection · Jumla District</p>
                  </div>
                </div>
                <span className="text-[7px] font-bold text-emerald-800">100% VERIFIED</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics */}
      <section className="bg-[#103D32] text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-5 px-5 py-6 sm:px-8 md:grid-cols-4">
          {stats.map((item) => (
            <div key={item.label} className="border-l border-white/20 pl-3">
              <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-emerald-100/70">{item.label}</p>
              <p className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">{item.value}</p>
            </div>
          ))}
        </div>
        <p className="mx-auto max-w-7xl px-5 pb-3 text-[8px] text-emerald-100/50 sm:px-8">
          Illustrative figures only. Replace with verified platform statistics before public launch.
        </p>
      </section>

      {/* Verification architecture */}
      <section id="features" className="scroll-mt-20 bg-[#F7F9FC]">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 md:py-16">
          <div className="max-w-xl">
            <SectionEyebrow>Auditable architecture</SectionEyebrow>
            <h2 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-[#123D33] sm:text-3xl">
              Three-stage verification from disbursement to field impact
            </h2>
            <p className="mt-3 text-[11px] leading-6 text-slate-600">
              Every transaction and activity in SAKSHYA follows a strict,
              non-repudiable workflow designed to eliminate unverified
              spending and manual reporting gaps.
            </p>
          </div>

          <div className="mt-7 grid gap-3 md:grid-cols-3">
            {verificationSteps.map((item) => (
              <article key={item.title} className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-md ${item.color}`}>
                    <item.icon className="h-4 w-4" />
                  </span>
                  <span className="text-[8px] font-bold text-slate-400">{item.step}</span>
                </div>
                <h3 className="mt-4 text-[13px] font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 min-h-[92px] text-[10px] leading-[1.7] text-slate-600">{item.description}</p>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[7px] font-bold tracking-[0.1em] text-slate-500">{item.footer}</span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Role ecosystem */}
      <section id="roles" className="scroll-mt-20 border-y border-indigo-100 bg-[#EEF2FF]">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 md:py-16">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div className="max-w-xl">
              <SectionEyebrow>Role-based ecosystem</SectionEyebrow>
              <h2 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-[#123D33] sm:text-3xl">
                Clear separation of duties across every stakeholder
              </h2>
            </div>
            <p className="max-w-xs text-[10px] leading-5 text-slate-600">
              Granular permissions ensure no single user can both initiate and approve financial or compliance records.
            </p>
          </div>

          <div className="mt-7 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {roles.map((role) => (
              <article
                key={role.title}
                className={`rounded-md border border-slate-200 bg-white p-4 shadow-sm ${role.wide ? "md:col-span-2" : ""}`}
              >
                <div className="flex items-center gap-2">
                  <role.icon className="h-4 w-4 text-[#174E40]" />
                  <h3 className="text-[11px] font-bold text-slate-900">{role.title}</h3>
                </div>
                <p className="mt-2 text-[9px] leading-[1.7] text-slate-600">{role.description}</p>
                <span className="mt-3 inline-flex rounded-sm border border-slate-200 bg-slate-50 px-2 py-1 text-[7px] font-semibold text-slate-600">
                  {role.tag}
                </span>
                {role.wide && (
                  <Link href="/login" className="mt-3 inline-flex items-center gap-1 text-[9px] font-bold text-[#10483B] hover:underline">
                    Explore Donor Portal <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section id="impact" className="scroll-mt-20 bg-[#F7F9FC] px-5 py-10 sm:px-8 md:py-14">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 rounded-md bg-[#103D32] px-6 py-7 text-white sm:px-8 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100/20 bg-white/5 px-2.5 py-1 text-[7px] font-bold uppercase tracking-[0.12em] text-emerald-100">
              <BadgeCheck className="h-3 w-3" />
              SWC compliance & accountability
            </div>
            <h2 className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">
              Built for Social Welfare Council (SWC) statutory rigor
            </h2>
            <p className="mt-2 max-w-xl text-[9px] leading-5 text-emerald-50/75">
              Every action is logged with immutable timestamps, user attribution,
              and document hashes. Export audit-ready compliance packages in one click.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              href="/organization/register"
              className="inline-flex items-center justify-center rounded-md bg-white px-4 py-2.5 text-[9px] font-bold text-[#103D32] hover:bg-emerald-50"
            >
              Register Organization
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center rounded-md border border-white/30 px-4 py-2.5 text-[9px] font-bold text-white hover:bg-white/10"
            >
              Request Institutional Demo
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="border-t border-slate-200 bg-[#EEF2FF]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-5 py-5 sm:px-8 md:flex-row md:items-center">
          <div>
            <p className="text-[10px] font-extrabold text-[#123D33]">Sakshya</p>
            <p className="mt-1 text-[8px] text-slate-500">
              © <CurrentYear /> Sakshya. NGO/INGO Project Transparency Platform.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-4 gap-y-2 text-[8px] font-medium text-slate-600" aria-label="Footer">
            <a href="#features" className="hover:text-emerald-800">Features</a>
            <a href="#roles" className="hover:text-emerald-800">Roles</a>
            <a href="#impact" className="hover:text-emerald-800">Impact</a>
            <a href="#contact" className="hover:text-emerald-800">Contact</a>
            <Link href="/privacy" className="hover:text-emerald-800">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-emerald-800">Terms of Service</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
