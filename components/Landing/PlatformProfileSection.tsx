import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Coins,
  FileCheck2,
  Layers,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Reveal } from "./Reveal";
import { SakshyaLogo } from "./SakshyaLogo";

const projectPillars = [
  {
    icon: Building2,
    title: "Verified Organization Onboarding",
    detail:
      "NGOs and INGOs register with legal document numbers, SWC details, province/district, and certificate review before portal access opens.",
  },
  {
    icon: Coins,
    title: "Confirmed Funding & Budget Chain",
    detail:
      "Donors confirm funding tranches first; Project Managers split budgets across activities while Finance Officers submit bill-backed or shared expenses.",
  },
  {
    icon: FileCheck2,
    title: "Evidence-Backed Impact Tracking",
    detail:
      "Field Staff report actual target progress with supporting photos and documents, updating official Target vs Actual only after Manager verification.",
  },
];

const portalChips = [
  "Platform Admin",
  "Project Manager",
  "Finance Officer",
  "Field Staff",
  "Donor",
];

const platformSpecs = [
  { label: "Coverage", value: "7 Provinces · 77 Districts", icon: MapPin },
  { label: "Currency Ledger", value: "NPR Budget & Spend", icon: Layers },
  { label: "Role Isolation", value: "5 Dedicated Workspaces", icon: Users },
  { label: "Accountability", value: "Logged Approval Trail", icon: ShieldCheck },
];

export function PlatformProfileSection() {
  return (
    <section
      id="platform-profile"
      className="scroll-mt-24 border-b border-slate-200/80 bg-white py-20 sm:py-24"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:px-8">
        {/* Left Editorial Project Profile */}
        <div>
          <Reveal>
            <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#23966B]">
              Platform Profile
            </p>
            <h2 className="font-display mt-2.5 text-3xl font-bold tracking-tight text-[#101F32] sm:text-4xl">
              Built in Nepal for transparent NGO &amp; INGO accountability
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              <strong className="font-semibold text-[#101F32]">SAKSHYA</strong>{" "}
              (meaning <em>proof</em>) connects donors, project managers,
              finance officers, and field teams in one structured workspace—so
              every grant tranche, bill, and field deliverable stays connected.
            </p>
          </Reveal>

          <div className="mt-8 space-y-4">
            {projectPillars.map((pillar, idx) => (
              <Reveal key={pillar.title} delayMs={idx * 90}>
                <div className="flex items-start gap-4 rounded-2xl border border-slate-200/85 bg-[#F6F8F5]/75 p-4 transition-colors hover:border-[#23966B]/35 hover:bg-white">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#101F32] text-[#B9F36A]">
                    <pillar.icon className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#101F32]">
                      {pillar.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      {pillar.detail}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        {/* Right Project Architecture Profile Dossier Card */}
        <Reveal delayMs={150}>
          <div className="relative overflow-hidden rounded-3xl border border-[#101F32] bg-[#101F32] p-6 text-white shadow-[0_32px_72px_-28px_rgba(16,31,50,0.65)] sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#B9F36A]/15 blur-[80px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -left-12 h-56 w-56 rounded-full bg-[#23966B]/25 blur-[80px]"
            />

            <div className="relative">
              {/* Header with Unique SAKSHYA Logo */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
                <SakshyaLogo theme="dark" subtitle="Platform Profile" />
                <span className="rounded-full border border-[#B9F36A]/35 bg-[#B9F36A]/10 px-3 py-1 text-[11px] font-semibold text-[#B9F36A]">
                  NGO · INGO · Donor
                </span>
              </div>

              {/* Project Specs Grid */}
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {platformSpecs.map((spec) => (
                  <div
                    key={spec.label}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5"
                  >
                    <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
                      <spec.icon className="h-3.5 w-3.5 text-[#B9F36A]" />
                      <span>{spec.label}</span>
                    </div>
                    <p className="font-display mt-1.5 text-sm font-bold text-white">
                      {spec.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Integrated Portals Inside Project */}
              <div className="mt-6 rounded-2xl border border-white/10 bg-[#0D1A2B]/80 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Connected Portals Included
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {portalChips.map((role) => (
                    <span
                      key={role}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-medium text-slate-200"
                    >
                      <CheckCircle2 className="h-3 w-3 text-[#B9F36A]" />
                      {role}
                    </span>
                  ))}
                </div>
              </div>

              {/* Card Action Bar */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B9F36A] transition-colors hover:text-white"
                >
                  See NPR 5,00,000 workflow
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
                <Link
                  href="/register?type=organization"
                  className="rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B9F36A] hover:text-[#101F32]"
                >
                  Apply as Organization
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
