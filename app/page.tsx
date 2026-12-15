import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Inter, Space_Grotesk } from "next/font/google";
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Eye,
  FileCheck2,
  FolderKanban,
  HardHat,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import { FlipCard } from "@/components/Landing/FlipCard";
import { LandingNavbar } from "@/components/Landing/LandingNavbar";
import { HeroProofExplorer } from "@/components/Landing/HeroProofExplorer";
import { PlatformProfileSection } from "@/components/Landing/PlatformProfileSection";
import { RupeeJourneySection } from "@/components/Landing/RupeeJourneySection";
import { LandingFooter } from "@/components/Landing/LandingFooter";
import { Reveal } from "@/components/Landing/Reveal";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  weight: ["500", "600", "700"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SAKSHYA | Every Rupee, With Proof",
  description:
    "Donors confirm funding. Bills back every expense. Field evidence verifies every result.",
};

const features = [
  {
    num: "01",
    icon: FolderKanban,
    title: "Project Management",
    description:
      "Structure projects, allocate activity budgets, set measurable targets, and assign field staff.",
    tag: "Projects & Activities",
    featuredDark: false,
    highlights: [
      "Split project budgets cleanly across activities",
      "Assign field staff directly to project targets",
      "Track activity deadlines with status controls",
    ],
    exampleTitle: "Sample: Rural Digital Literacy",
    exampleSummary:
      "NPR 5,00,000 split across Computer Purchase (NPR 2,00,000), Training (NPR 2,00,000), and Materials (NPR 1,00,000).",
  },
  {
    num: "02",
    icon: Wallet,
    title: "Financial Transparency",
    description:
      "Enforce two-party donor funding confirmation, bill-backed expense approvals, and live NPR balances.",
    tag: "Two-Party Ledger",
    featuredDark: true,
    highlights: [
      "Funding counts only after Donor confirmation",
      "Approved expenses cannot be edited; reversals are logged",
      "Only approved bills count toward project spending",
    ],
    exampleTitle: "Sample: Two-Party Lock",
    exampleSummary:
      "Manager logs NPR 5,00,000 as Waiting. It only becomes available budget once the Donor clicks Confirm.",
  },
  {
    num: "03",
    icon: Target,
    title: "Impact Monitoring",
    description:
      "Compare manager-set targets against verified field progress without counting unverified claims.",
    tag: "Target vs Actual",
    featuredDark: false,
    highlights: [
      "Multiple staff progress entries per target",
      "Only PM-verified updates count toward Actual",
      "Automatic Target vs Actual & remaining counts",
    ],
    exampleTitle: "Sample: 100 Students Target",
    exampleSummary:
      "Staff submits 30 + 20 students. Target vs Actual stays 0 until the Manager reviews the evidence and approves 50.",
  },
  {
    num: "04",
    icon: FileCheck2,
    title: "Reports & Evidence",
    description:
      "Attach supporting bills, receipts, and site photos to unlock donor-ready impact summaries.",
    tag: "Proof & Audit Trail",
    featuredDark: false,
    highlights: [
      "Inline receipt previews & document vault",
      "Donor-visible field evidence filtering",
      "Every action is logged with user & timestamp",
    ],
    exampleTitle: "Sample: Evidence Traceability",
    exampleSummary:
      "Every approved NPR 1,80,000 expense links directly to its invoice file, activity budget, and approval audit entry.",
  },
];

const roles = [
  {
    icon: BriefcaseBusiness,
    title: "Project Manager",
    badge: "Approve & Assign",
    description:
      "Creates projects, allocates budgets, assigns field staff, and approves expenses and verified results.",
    accent: "from-[#23966B] to-[#B9F36A]",
    permissions: [
      "Create projects & allocate activity budgets",
      "Approve or reject submitted expense bills",
      "Verify staff targets & field photos",
    ],
    exampleNote:
      "Cannot approve an expense they created themselves — Finance Officers record expenses.",
  },
  {
    icon: ClipboardCheck,
    title: "Finance Officer",
    badge: "Record & Claim",
    description:
      "Records project expenses and shared costs with supporting bills and manages correction entries.",
    accent: "from-[#101F32] to-[#23966B]",
    permissions: [
      "Submit activity & shared-cost expenses",
      "Upload bills, receipts & invoice numbers",
      "Resubmit rejected entries with corrections",
    ],
    exampleNote:
      "Can edit or withdraw Pending bills, while Approved expenses stay protected.",
  },
  {
    icon: HardHat,
    title: "Field Staff",
    badge: "Submit Evidence",
    description:
      "Delivers assigned activities, submits actual target counts, and uploads field photos and documents.",
    accent: "from-[#23966B] to-[#101F32]",
    permissions: [
      "Add progress updates on assigned targets",
      "Upload site photos & attendance records",
      "Correct & resubmit rejected updates",
    ],
    exampleNote:
      "Evidence stays editable while Pending review and locks once Manager approves.",
  },
  {
    icon: Eye,
    title: "Donor",
    badge: "Confirm & Monitor",
    description:
      "Confirms grant funding tranches and tracks verified spending, achieved targets, and cleared photos.",
    accent: "from-[#B9F36A] to-[#23966B]",
    permissions: [
      "Confirm or dispute funding entries",
      "View real-time approved fund utilization",
      "Inspect verified targets & cleared photos",
    ],
    exampleNote:
      "Never sees pending or rejected drafts — only Manager-verified outcomes.",
  },
];

async function CachedFooterYear() {
  "use cache";
  const year = new Date().getFullYear();
  return <LandingFooter year={year} />;
}

export default function Home() {
  return (
    <div
      className={`${spaceGrotesk.variable} ${inter.variable} font-body min-h-screen bg-[#F6F8F5] text-[#101F32] antialiased selection:bg-[#B9F36A] selection:text-[#101F32]`}
    >
      {/* 1. NAVBAR */}
      <LandingNavbar />

      <main>
        {/* 2. HERO SECTION */}
        <section className="relative overflow-hidden bg-[#101F32] text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(185,243,106,0.12),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(35,150,107,0.22),transparent_55%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_88%)]"
          />

          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-10 sm:px-6 sm:pb-24 sm:pt-14 lg:grid-cols-[1fr_1.06fr] lg:gap-14 lg:px-8 lg:pb-28 lg:pt-16">
            {/* Left Copy */}
            <div>
              <Reveal>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#B9F36A]/30 bg-white/[0.05] px-3.5 py-1.5 text-xs font-semibold text-[#B9F36A] backdrop-blur-xs">
                  <Sparkles className="h-3.5 w-3.5" />
                  NGO &amp; INGO Project Transparency
                </div>
              </Reveal>

              <Reveal delayMs={80}>
                <h1 className="font-display mt-6 text-4xl font-bold leading-[1.07] tracking-tight text-white sm:text-5xl lg:text-[54px]">
                  Every rupee,{" "}
                  <span className="relative inline-block text-[#B9F36A]">
                    with proof.
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 left-0 h-1 w-full rounded-full bg-gradient-to-r from-[#23966B] to-[#B9F36A]"
                    />
                  </span>
                </h1>
              </Reveal>

              <Reveal delayMs={160}>
                <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                  Donors confirm funding. Bills back every expense. Field
                  evidence verifies every result.
                </p>
              </Reveal>

              <Reveal delayMs={240}>
                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    href="/register"
                    className="sakshya-btn-shine group inline-flex items-center gap-2 rounded-xl bg-[#B9F36A] px-6 py-3.5 text-sm font-bold text-[#101F32] shadow-[0_14px_32px_-10px_rgba(185,243,106,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#c8fa82]"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                  <a
                    href="#how-it-works"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[0.05] px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B9F36A]/50 hover:bg-white/10"
                  >
                    <Compass className="h-4 w-4 text-[#B9F36A]" />
                    Explore Platform
                  </a>
                </div>

                <p className="mt-4 text-xs text-slate-300">
                  Funding an existing project?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-[#B9F36A] underline decoration-[#B9F36A]/45 underline-offset-4 transition-colors hover:text-white"
                  >
                    Donor? Sign in
                  </Link>
                </p>
              </Reveal>

              <Reveal delayMs={320}>
                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-white/10 pt-6 text-xs font-medium text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[#B9F36A]" />
                    Two-Party Funding Confirmation
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[#B9F36A]" />
                    Supporting Bill Approvals
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[#B9F36A]" />
                    Verified Field Evidence
                  </span>
                </div>
              </Reveal>
            </div>

            {/* Right Interactive SAKSHYA Proof Explorer */}
            <Reveal delayMs={180}>
              <HeroProofExplorer />
            </Reveal>
          </div>
        </section>

        {/* PLATFORM PROFILE */}
        <PlatformProfileSection />

        {/* 3. FEATURES — 2x2 Editorial Bento with Visible Bullets + Accessible Example Flip */}
        <section
          id="features"
          className="scroll-mt-24 bg-[#F6F8F5] py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#23966B]">
                    Core Capabilities
                  </p>
                  <h2 className="font-display mt-2.5 text-3xl font-bold tracking-tight text-[#101F32] sm:text-4xl">
                    Built for clarity from grant receipt to field proof
                  </h2>
                </div>
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#23966B]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#101F32] shadow-2xs">
                  <span className="h-2 w-2 rounded-full bg-[#23966B]" />4
                  Integrated Modules
                </span>
              </div>
            </Reveal>

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {features.map((feature, idx) => (
                <Reveal key={feature.title} delayMs={idx * 90}>
                  <FlipCard
                    flipLabel="See example"
                    backButtonDark={feature.featuredDark}
                    front={
                      <article
                        className={`relative flex h-full min-h-[300px] flex-col justify-between overflow-hidden rounded-3xl border p-7 pb-14 ${
                          feature.featuredDark
                            ? "border-[#101F32] bg-[#101F32] text-white shadow-[0_24px_60px_-24px_rgba(16,31,50,0.6)]"
                            : "border-slate-200/90 bg-white text-[#101F32] shadow-xs"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`font-display pointer-events-none absolute right-6 top-5 text-5xl font-bold tracking-tighter ${
                            feature.featuredDark
                              ? "text-white/[0.06]"
                              : "text-[#101F32]/[0.05]"
                          }`}
                        >
                          {feature.num}
                        </span>

                        <div>
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                                feature.featuredDark
                                  ? "bg-[#B9F36A] text-[#101F32]"
                                  : "bg-[#101F32] text-[#B9F36A]"
                              }`}
                            >
                              <feature.icon className="h-5 w-5" />
                            </span>
                            <span
                              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                                feature.featuredDark
                                  ? "border border-[#B9F36A]/30 bg-[#B9F36A]/10 text-[#B9F36A]"
                                  : "bg-[#F6F8F5] text-[#23966B]"
                              }`}
                            >
                              {feature.tag}
                            </span>
                          </div>

                          <h3
                            className={`font-display mt-5 text-xl font-bold ${
                              feature.featuredDark
                                ? "text-white"
                                : "text-[#101F32]"
                            }`}
                          >
                            {feature.title}
                          </h3>
                          <p
                            className={`mt-2 max-w-md text-sm leading-relaxed ${
                              feature.featuredDark
                                ? "text-slate-300"
                                : "text-slate-600"
                            }`}
                          >
                            {feature.description}
                          </p>

                          <ul
                            className={`mt-4 space-y-2 text-xs leading-relaxed ${
                              feature.featuredDark
                                ? "text-slate-200"
                                : "text-slate-700"
                            }`}
                          >
                            {feature.highlights.map((point) => (
                              <li
                                key={point}
                                className="flex items-start gap-2"
                              >
                                <CheckCircle2
                                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                    feature.featuredDark
                                      ? "text-[#B9F36A]"
                                      : "text-[#23966B]"
                                  }`}
                                />
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </article>
                    }
                    back={
                      <article className="relative flex h-full min-h-[300px] flex-col justify-between overflow-hidden rounded-3xl border border-[#101F32] bg-[#101F32] p-7 pb-14 text-white shadow-[0_24px_60px_-24px_rgba(16,31,50,0.65)]">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="rounded-full border border-[#B9F36A]/35 bg-[#B9F36A]/10 px-3 py-1 text-[11px] font-semibold text-[#B9F36A]">
                              Example Scenario · {feature.num}
                            </span>
                            <feature.icon className="h-5 w-5 text-[#B9F36A]" />
                          </div>

                          <h3 className="font-display mt-6 text-xl font-bold text-white">
                            {feature.exampleTitle}
                          </h3>
                          <p className="mt-3 text-sm leading-relaxed text-slate-300">
                            {feature.exampleSummary}
                          </p>
                        </div>

                        <p className="border-t border-white/10 pt-4 text-xs text-slate-400">
                          Every action is logged with user attribution and timestamps.
                        </p>
                      </article>
                    }
                  />
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 4. HOW IT WORKS — Scroll-Driven NPR 5,00,000 Journey */}
        <RupeeJourneySection />

        {/* 5. ROLES — Visible Permissions + Single Unified Sign In CTA */}
        <section id="roles" className="scroll-mt-24 bg-[#F6F8F5] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="max-w-2xl">
                  <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#23966B]">
                    Role Ecosystem
                  </p>
                  <h2 className="font-display mt-2.5 text-3xl font-bold tracking-tight text-[#101F32] sm:text-4xl">
                    Dedicated workspaces for every accountability role
                  </h2>
                </div>

                <Link
                  href="/login"
                  className="inline-flex w-fit items-center gap-2 rounded-xl border border-[#101F32]/15 bg-white px-4 py-2.5 text-xs font-bold text-[#101F32] shadow-2xs transition-all hover:border-[#23966B] hover:text-[#23966B]"
                >
                  Sign in to workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Reveal>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {roles.map((role, idx) => (
                <Reveal key={role.title} delayMs={idx * 90}>
                  <FlipCard
                    flipLabel="Guardrail"
                    front={
                      <article className="relative flex h-full min-h-[296px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-6 pb-14 shadow-xs">
                        <div
                          aria-hidden="true"
                          className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${role.accent}`}
                        />

                        <div>
                          <div className="flex items-center justify-between">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F6F8F5] text-[#101F32]">
                              <role.icon className="h-5 w-5" />
                            </span>
                            <span className="rounded-full bg-[#101F32]/[0.05] px-2.5 py-1 text-[11px] font-semibold text-[#101F32]">
                              {role.badge}
                            </span>
                          </div>

                          <h3 className="font-display mt-4 text-lg font-bold text-[#101F32]">
                            {role.title}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                            {role.description}
                          </p>

                          <ul className="mt-4 space-y-2 text-xs text-slate-700">
                            {role.permissions.map((perm) => (
                              <li key={perm} className="flex items-start gap-2">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#23966B]" />
                                <span>{perm}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </article>
                    }
                    back={
                      <article className="relative flex h-full min-h-[296px] flex-col justify-between overflow-hidden rounded-2xl border border-[#101F32] bg-[#101F32] p-6 pb-14 text-white shadow-[0_22px_40px_-24px_rgba(16,31,50,0.65)]">
                        <div
                          aria-hidden="true"
                          className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${role.accent}`}
                        />

                        <div>
                          <div className="flex items-center justify-between">
                            <span className="rounded-full border border-[#B9F36A]/35 bg-[#B9F36A]/10 px-2.5 py-1 text-[11px] font-semibold text-[#B9F36A]">
                              Role Guardrail
                            </span>
                            <role.icon className="h-4 w-4 text-[#B9F36A]" />
                          </div>

                          <h3 className="font-display mt-5 text-lg font-bold text-white">
                            {role.title}
                          </h3>
                          <p className="mt-3 text-sm leading-relaxed text-slate-300">
                            {role.exampleNote}
                          </p>
                        </div>

                        <p className="border-t border-white/10 pt-3 text-[11px] text-slate-400">
                          Organization-isolated access control
                        </p>
                      </article>
                    }
                  />
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 6. CTA */}
        <section className="bg-[#F6F8F5] pb-20 sm:pb-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div className="relative overflow-hidden rounded-3xl bg-[#101F32] px-6 py-12 text-white shadow-[0_32px_72px_-28px_rgba(16,31,50,0.7)] sm:px-12 sm:py-16">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-[#B9F36A]/15"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-52 w-52 rounded-full border border-[#23966B]/25"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#B9F36A]/18 blur-[95px]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-16 left-1/3 h-56 w-56 rounded-full bg-[#23966B]/25 blur-[95px]"
                />

                <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
                  <div className="max-w-xl">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B9F36A]/30 bg-[#B9F36A]/10 px-3 py-1 text-xs font-semibold text-[#B9F36A]">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Ready for verifiable transparency
                    </span>
                    <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                      Make every impact visible.
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                      Register your organization to onboard managers, finance
                      officers, field staff, and donors with logged approvals.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href="/register?type=organization"
                      className="sakshya-btn-shine group inline-flex items-center gap-2 rounded-xl bg-[#B9F36A] px-6 py-3.5 text-sm font-bold text-[#101F32] shadow-[0_12px_30px_-8px_rgba(185,243,106,0.55)] transition-all hover:-translate-y-0.5 hover:bg-[#c8fa82]"
                    >
                      Register Organization
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <Suspense fallback={<LandingFooter year={2026} />}>
        <CachedFooterYear />
      </Suspense>
    </div>
  );
}
