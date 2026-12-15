"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  Coins,
  FileCheck2,
  Receipt,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";
import { npr, nprCompact, pct } from "@/lib/format";

type ExplorerTab = "chain" | "formula" | "matrix";

const CHAIN_NODES = [
  {
    id: "kyc",
    code: "01",
    label: "Organization Verification",
    actor: "Platform Admin",
    rule: "Organizations submit registration & SWC details and registration certificates. Managers cannot sign in until an Admin approves the organization.",
    badge: "KYC Gate",
    icon: Building2,
  },
  {
    id: "funding",
    code: "02",
    label: "Two-Party Funding",
    actor: "Manager → Donor",
    rule: "Managers record incoming grant entries as Waiting. Funds count toward Confirmed Funding only after the Donor confirms receipt.",
    badge: "Donor Confirmed",
    icon: Coins,
  },
  {
    id: "expense",
    code: "03",
    label: "Bill-Backed Expenses",
    actor: "Finance Officer → Manager",
    rule: "Finance Officers submit activity or shared-cost expenses with supporting bills. Pending or rejected bills never count as approved spending.",
    badge: "Bill Required",
    icon: Receipt,
  },
  {
    id: "impact",
    code: "04",
    label: "Target vs Actual Proof",
    actor: "Field Staff → Manager",
    rule: "Field Staff submit multiple progress updates and photos against a target. Official Actual updates only after Manager verification.",
    badge: "Verified Result",
    icon: FileCheck2,
  },
] as const;

const SECTOR_TEMPLATES = [
  {
    id: "education",
    sector: "Education",
    unit: "students",
    confirmed: 500000,
    approvedSpend: 180000,
    pendingSpend: 45000,
    targetTotal: 100,
    verifiedActual: 45,
    pendingActual: 15,
  },
  {
    id: "wash",
    sector: "WASH",
    unit: "households",
    confirmed: 700000,
    approvedSpend: 420000,
    pendingSpend: 60000,
    targetTotal: 250,
    verifiedActual: 175,
    pendingActual: 25,
  },
  {
    id: "health",
    sector: "Health",
    unit: "checkups",
    confirmed: 400000,
    approvedSpend: 240000,
    pendingSpend: 35000,
    targetTotal: 500,
    verifiedActual: 400,
    pendingActual: 40,
  },
] as const;

const ROLE_MATRIX = [
  {
    role: "Platform Admin",
    initiates: "Reviews org applications",
    verifies: "Approves or rejects NGOs",
  },
  {
    role: "Project Manager",
    initiates: "Projects, budgets, funding",
    verifies: "Approves bills & field results",
  },
  {
    role: "Finance Officer",
    initiates: "Activity & shared expenses",
    verifies: "Uploads bills, handles fixes",
  },
  {
    role: "Field Staff",
    initiates: "Target progress & photos",
    verifies: "Revises rejected updates",
  },
  {
    role: "Donor",
    initiates: "Confirms / disputes funding",
    verifies: "Views verified spend & results",
  },
];

export function HeroProofExplorer() {
  const [activeTab, setActiveTab] = useState<ExplorerTab>("chain");
  const [selectedNodeId, setSelectedNodeId] = useState<string>("funding");
  const [sectorId, setSectorId] = useState<string>("education");
  const [simulateVerify, setSimulateVerify] = useState<boolean>(false);

  const activeNode =
    CHAIN_NODES.find((node) => node.id === selectedNodeId) ?? CHAIN_NODES[1];

  const sector =
    SECTOR_TEMPLATES.find((item) => item.id === sectorId) ?? SECTOR_TEMPLATES[0];

  const effectiveSpend = simulateVerify
    ? sector.approvedSpend + sector.pendingSpend
    : sector.approvedSpend;
  const effectiveActual = simulateVerify
    ? sector.verifiedActual + sector.pendingActual
    : sector.verifiedActual;

  const remainingConfirmed = Math.max(0, sector.confirmed - effectiveSpend);
  const achievementPct = Math.min(
    100,
    pct(effectiveActual, sector.targetTotal)
  );
  const costPerResult =
    effectiveActual > 0 ? Math.round(effectiveSpend / effectiveActual) : 0;

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-tr from-[#23966B]/30 via-[#B9F36A]/15 to-transparent blur-2xl"
      />

      <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#14253B]/95 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.75)] backdrop-blur-xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B9F36A]" />
            <span className="font-display text-xs font-semibold tracking-wide text-white">
              SAKSHYA Accountability Engine
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B9F36A]/35 bg-[#B9F36A]/10 px-2.5 py-1 text-[11px] font-semibold text-[#B9F36A]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Interactive Platform Explorer
          </span>
        </div>

        {/* Interactive Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1 border-b border-white/10 bg-[#101F32]/65 px-4 py-2 sm:px-5">
          {[
            { id: "chain" as const, label: "Proof Chain", icon: FileCheck2 },
            { id: "formula" as const, label: "Cost per Result", icon: Calculator },
            { id: "matrix" as const, label: "5-Role Access", icon: Users },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-[#B9F36A] text-[#101F32] shadow-xs"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5">
          {activeTab === "chain" && (
            <div className="space-y-3.5">
              <p className="text-xs text-slate-300">
                Click any gate below to inspect how SAKSHYA verifies records
                across roles:
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CHAIN_NODES.map((node) => {
                  const selected = node.id === activeNode.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        selected
                          ? "border-[#B9F36A] bg-[#B9F36A]/10 shadow-xs"
                          : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          selected
                            ? "bg-[#B9F36A] text-[#101F32]"
                            : "bg-white/10 text-[#B9F36A]"
                        }`}
                      >
                        <node.icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-[10px] font-bold uppercase tracking-wider text-[#B9F36A]">
                          {node.code} · {node.badge}
                        </p>
                        <p className="truncate text-xs font-semibold text-white">
                          {node.label}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          {node.actor}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Rule Detail Box */}
              <div className="rounded-xl border border-[#23966B]/40 bg-[#101F32]/85 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B9F36A]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {activeNode.label} Rule
                  </span>
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                    {activeNode.actor}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {activeNode.rule}
                </p>
              </div>
            </div>
          )}

          {activeTab === "formula" && (
            <div className="space-y-3.5">
              {/* Sector Preset Chips */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {SECTOR_TEMPLATES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSectorId(item.id)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        sector.id === item.id
                          ? "bg-[#23966B] text-white"
                          : "bg-white/10 text-slate-300 hover:bg-white/15"
                      }`}
                    >
                      {item.sector}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setSimulateVerify((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    simulateVerify
                      ? "border-[#B9F36A] bg-[#B9F36A] text-[#101F32]"
                      : "border-white/20 bg-white/5 text-[#B9F36A] hover:border-[#B9F36A]/60"
                  }`}
                >
                  {simulateVerify
                    ? "Verified Pending Batch ✓"
                    : "Simulate PM Approval"}
                </button>
              </div>

              {/* Formula Metrics */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <p className="text-[11px] text-slate-400">
                    Approved Spend
                  </p>
                  <p className="font-display mt-1 text-base font-bold text-white sm:text-lg">
                    {nprCompact(effectiveSpend)}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Remaining: {nprCompact(remainingConfirmed)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <p className="text-[11px] text-slate-400">
                    Cost per Result
                  </p>
                  <p className="font-display mt-1 text-base font-bold text-[#B9F36A] sm:text-lg">
                    {npr(costPerResult)}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    per verified {sector.unit.slice(0, -1) || sector.unit}
                  </p>
                </div>
              </div>

              {/* Verified vs Pending Comparison Bar */}
              <div className="rounded-xl border border-white/10 bg-[#101F32]/85 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                    <Target className="h-3.5 w-3.5 text-[#B9F36A]" />
                    Verified Target Progress
                  </span>
                  <span className="font-display font-bold text-[#B9F36A]">
                    {effectiveActual} / {sector.targetTotal} {sector.unit} (
                    {achievementPct}%)
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#23966B] to-[#B9F36A] transition-all duration-500"
                    style={{ width: `${achievementPct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  {simulateVerify
                    ? "Pending bill & progress approved by Manager — Cost per Result & Target updated automatically."
                    : `Unverified pending (${nprCompact(sector.pendingSpend)} & ${sector.pendingActual} ${sector.unit}) excluded until Manager approval.`}
                </p>
              </div>
            </div>
          )}

          {activeTab === "matrix" && (
            <div className="space-y-2">
              <p className="text-xs text-slate-300">
                Every portal in SAKSHYA enforces strict role separation:
              </p>

              <div className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-[#101F32]/75">
                {ROLE_MATRIX.map((row) => (
                  <div
                    key={row.role}
                    className="grid grid-cols-1 gap-1 px-3.5 py-2.5 text-xs sm:grid-cols-[135px_1fr_1fr] sm:items-center sm:gap-2"
                  >
                    <span className="font-display font-bold text-[#B9F36A]">
                      {row.role}
                    </span>
                    <span className="text-slate-300">{row.initiates}</span>
                    <span className="text-slate-400 sm:text-right">
                      {row.verifies}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-1 font-semibold text-[#B9F36A] transition-colors hover:text-white"
            >
              See NPR 5,00,000 walkthrough
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
            <Link
              href="/login"
              className="font-semibold text-slate-300 transition-colors hover:text-white"
            >
              Sign in to workspace →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
