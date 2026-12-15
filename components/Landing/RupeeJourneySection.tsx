"use client";

import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  HandCoins,
  Receipt,
  ShieldCheck,
} from "lucide-react";

type JourneyStep = {
  stage: number;
  stepCode: string;
  title: string;
  actor: string;
  description: string;
  stampLabel: string;
  ledgerLine: string;
  statusPill: string;
  icon: typeof HandCoins;
};

const JOURNEY_STEPS: JourneyStep[] = [
  {
    stage: 1,
    stepCode: "STEP 01",
    title: "Funding",
    actor: "Manager logs · Donor confirms",
    description:
      "Project Manager records NPR 5,00,000 as Waiting. Only after the Donor confirms receipt does it unlock for budgeting.",
    stampLabel: "CONFIRMED",
    ledgerLine: "NPR 5,00,000 · Waiting → Confirmed",
    statusPill: "Confirmed",
    icon: HandCoins,
  },
  {
    stage: 2,
    stepCode: "STEP 02",
    title: "Expense Management",
    actor: "Finance Officer submits",
    description:
      "Finance Officer submits NPR 1,80,000 for lab computers with supporting bill attached. Pending spend does not reduce confirmed balance.",
    stampLabel: "BILL ATTACHED",
    ledgerLine: "NPR 1,80,000 · Pending PM Review",
    statusPill: "Pending",
    icon: Receipt,
  },
  {
    stage: 3,
    stepCode: "STEP 03",
    title: "Verification",
    actor: "Staff reports · PM verifies",
    description:
      "Project Manager approves the bill (NPR 3,20,000 remaining) and verifies Field Staff's 45-student update with site photos.",
    stampLabel: "BILL APPROVED",
    ledgerLine: "NPR 1,80,000 approved · 45 verified",
    statusPill: "Bill approved",
    icon: ShieldCheck,
  },
  {
    stage: 4,
    stepCode: "STEP 04",
    title: "Impact Reporting",
    actor: "Donor & Team view live",
    description:
      "Approved spend divided by verified results calculates NPR 4,000 per student alongside donor-cleared photos.",
    stampLabel: "VERIFIED",
    ledgerLine: "NPR 4,000 / student · 100% proof-backed",
    statusPill: "Verified",
    icon: BarChart3,
  },
];

const PIPELINE_STATES = [
  { stage: 1, label: "Waiting → Confirmed" },
  { stage: 2, label: "Bill Attached" },
  { stage: 3, label: "Bill Approved" },
  { stage: 4, label: "Verified Impact" },
];

export function RupeeJourneySection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeStage, setActiveStage] = useState<number>(1);
  const [manualOverride, setManualOverride] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    let rafId = 0;

    const updateFromScroll = () => {
      if (manualOverride) return;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 800;

      // Progress from when section enters lower viewport (0) to when its middle reaches upper viewport (1)
      const start = viewportH * 0.78;
      const end = viewportH * 0.18 - rect.height * 0.35;
      const rawProgress = (start - rect.top) / Math.max(1, start - end);
      const clamped = Math.min(1, Math.max(0, rawProgress));

      const nextStage =
        clamped < 0.28
          ? 1
          : clamped < 0.54
            ? 2
            : clamped < 0.8
              ? 3
              : 4;

      setActiveStage((prev) => (prev === nextStage ? prev : nextStage));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, [manualOverride]);

  const progressWidth = `${(activeStage / 4) * 100}%`;

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      className="scroll-mt-24 border-y border-slate-200/80 bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#23966B]">
              How It Works
            </p>
            <h2 className="font-display mt-2.5 text-3xl font-bold tracking-tight text-[#101F32] sm:text-4xl">
              Follow NPR 5,00,000 from grant entry to verified proof
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-slate-600">
            Scroll or click any stage below to see how one sample grant moves
            through separation-of-duties verification.
          </p>
        </div>

        {/* Live Animated Journey Status Rail */}
        <div className="mt-10 rounded-2xl border border-slate-200/90 bg-[#101F32] p-4 text-white shadow-lg sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-[#B9F36A] px-3 py-1 font-display text-xs font-bold text-[#101F32]">
                Sample Grant: NPR 5,00,000
              </span>
              <span className="text-xs text-slate-300">
                Rural Digital Literacy · Stage {activeStage} of 4
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PIPELINE_STATES.map((item) => {
                const reached = activeStage >= item.stage;
                const current = activeStage === item.stage;
                return (
                  <button
                    key={item.stage}
                    type="button"
                    onClick={() => {
                      setManualOverride(true);
                      setActiveStage(item.stage);
                    }}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      current
                        ? "bg-[#B9F36A] text-[#101F32] shadow-xs"
                        : reached
                          ? "bg-[#23966B]/30 text-[#B9F36A]"
                          : "bg-white/10 text-slate-400 hover:bg-white/15 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#23966B] to-[#B9F36A] transition-all duration-700 ease-out"
              style={{ width: progressWidth }}
            />
          </div>
        </div>

        {/* 4 Step Cards with Animated Stamps */}
        <div className="relative mt-8 grid gap-5 md:grid-cols-4">
          <div
            aria-hidden="true"
            className="sakshya-flow-line pointer-events-none absolute left-[12%] right-[12%] top-11 hidden h-0.5 md:block"
          />

          {JOURNEY_STEPS.map((item) => {
            const stamped = activeStage >= item.stage;
            const current = activeStage === item.stage;

            return (
              <button
                key={item.title}
                type="button"
                onClick={() => {
                  setManualOverride(true);
                  setActiveStage(item.stage);
                }}
                className={`group relative flex h-full flex-col justify-between rounded-2xl border p-6 text-left transition-all duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23966B] ${
                  current
                    ? "-translate-y-1 border-[#23966B] bg-white shadow-[0_20px_44px_-22px_rgba(35,150,107,0.45)] ring-1 ring-[#23966B]/25"
                    : stamped
                      ? "border-slate-200 bg-[#F6F8F5] shadow-xs"
                      : "border-slate-200/75 bg-slate-50/60 opacity-75 hover:opacity-100"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-xl border transition-all duration-500 ${
                        stamped
                          ? "border-[#23966B] bg-[#101F32] text-[#B9F36A]"
                          : "border-slate-200 bg-white text-slate-500"
                      }`}
                    >
                      <item.icon className="h-5 w-5" />
                    </span>

                    {/* Animated Verification Stamp */}
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-display text-[10px] font-bold tracking-wider uppercase transition-all duration-500 ${
                        stamped
                          ? "scale-100 rotate-[-4deg] border-[#23966B] bg-[#23966B]/12 text-[#197250] opacity-100"
                          : "scale-90 rotate-0 border-slate-200 bg-white text-slate-400 opacity-60"
                      }`}
                    >
                      {stamped && <CheckCircle2 className="h-3 w-3" />}
                      {item.stampLabel}
                    </span>
                  </div>

                  <p className="font-display mt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#23966B]">
                    {item.stepCode} · {item.actor}
                  </p>
                  <h3 className="font-display mt-1 text-lg font-bold text-[#101F32]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>

                <div
                  className={`mt-5 rounded-xl border px-3 py-2 font-display text-xs font-semibold transition-colors duration-300 ${
                    stamped
                      ? "border-[#23966B]/25 bg-white text-[#101F32]"
                      : "border-slate-200/70 bg-white/70 text-slate-500"
                  }`}
                >
                  {item.ledgerLine}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
