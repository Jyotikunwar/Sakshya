"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, MapPin, ShieldCheck, X } from "lucide-react";
import { SakshyaLogo } from "./SakshyaLogo";

type LegalDoc = "privacy" | "terms" | null;

export function LandingFooter({ year }: { year: number }) {
  const [openDoc, setOpenDoc] = useState<LegalDoc>(null);

  return (
    <>
      <footer id="contact" className="scroll-mt-20 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            {/* Brand & Description */}
            <div className="md:col-span-5">
              <Link href="/" className="group inline-flex focus:outline-none">
                <SakshyaLogo theme="light" />
              </Link>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
                Accountability infrastructure for NGOs, INGOs, and institutional
                donors — linking confirmed funding, bill-backed spending, and
                verified field impact.
              </p>
            </div>

            {/* Navigation */}
            <div className="md:col-span-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#101F32]">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                <li>
                  <a href="#platform-profile" className="transition-colors hover:text-[#23966B]">
                    Platform Profile
                  </a>
                </li>
                <li>
                  <a href="#features" className="transition-colors hover:text-[#23966B]">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="transition-colors hover:text-[#23966B]">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="#roles" className="transition-colors hover:text-[#23966B]">
                    Roles
                  </a>
                </li>
                <li>
                  <Link href="/login" className="transition-colors hover:text-[#23966B]">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/register?type=organization" className="transition-colors hover:text-[#23966B]">
                    Register Organization
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div className="md:col-span-4">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#101F32]">
                Contact
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-[#23966B]" />
                  <a
                    href="mailto:hello@sakshya.org.np"
                    className="transition-colors hover:text-[#101F32]"
                  >
                    hello@sakshya.org.np
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-[#23966B]" />
                  <span>Kathmandu, Nepal</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#23966B]" />
                  <span>Organization KYC &amp; Audit-Ready Ledger</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Legal Row */}
          <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-200/80 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
            <p>© {year} SAKSHYA. Built for transparent NGO/INGO governance.</p>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setOpenDoc("privacy")}
                className="font-medium text-slate-600 transition-colors hover:text-[#101F32]"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setOpenDoc("terms")}
                className="font-medium text-slate-600 transition-colors hover:text-[#101F32]"
              >
                Terms of Service
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Privacy & Terms Modal */}
      {openDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101F32]/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          onClick={() => setOpenDoc(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2
                id="legal-modal-title"
                className="font-display text-lg font-bold text-[#101F32]"
              >
                {openDoc === "privacy" ? "Privacy Policy" : "Terms of Service"}
              </h2>
              <button
                type="button"
                onClick={() => setOpenDoc(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {openDoc === "privacy" ? (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
                <p>
                  SAKSHYA enforces strict organization-level data isolation.
                  Uploaded bills, supporting field evidence, and project financial
                  records are scoped strictly to authorized members within their
                  approved organization.
                </p>
                <p>
                  Donors only view verified target results, confirmed funding
                  summaries, and evidence explicitly cleared for donor visibility.
                  Pending submissions and private beneficiary identities are never
                  exposed publicly.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
                <p>
                  Organizations registering on SAKSHYA must provide valid
                  registration details for verification prior to onboarding team
                  members, recording funding entries, or submitting project
                  expenditures.
                </p>
                <p>
                  All financial confirmations, expense approvals, and target
                  verifications follow strict separation of duties and every
                  action is logged with timestamps and user attribution.
                </p>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setOpenDoc(null)}
                className="rounded-xl bg-[#101F32] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#19304d]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
