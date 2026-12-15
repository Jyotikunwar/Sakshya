"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { SakshyaLogo } from "./SakshyaLogo";

const navItems = [
  { id: "platform-profile", label: "Profile", href: "#platform-profile" },
  { id: "features", label: "Features", href: "#features" },
  { id: "how-it-works", label: "How it works", href: "#how-it-works" },
  { id: "roles", label: "Roles", href: "#roles" },
  { id: "contact", label: "Contact", href: "#contact" },
];

export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);

      const offsets = navItems
        .map((item) => {
          const el = document.getElementById(item.id);
          if (!el) return null;
          return { id: item.id, top: el.getBoundingClientRect().top };
        })
        .filter((x): x is { id: string; top: number } => x !== null);

      const current = offsets
        .filter((x) => x.top <= 180)
        .sort((a, b) => b.top - a.top)[0];

      setActiveSection(current ? current.id : "");
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "border-b border-white/10 bg-[#0D1A2B]/92 shadow-[0_14px_34px_-18px_rgba(0,0,0,0.65)] backdrop-blur-xl"
          : "border-b border-white/10 bg-[#101F32]/95 backdrop-blur-md"
      }`}
    >
      <div className="flex h-[74px] w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Unique Brand Logo */}
        <Link href="/" className="group shrink-0 focus:outline-none">
          <SakshyaLogo theme="dark" />
        </Link>

        {/* Sleek Editorial Nav Links */}
        <nav
          className="hidden items-center justify-center gap-7 lg:flex lg:flex-1"
          aria-label="Primary Navigation"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className={`group relative py-2 text-[13px] font-medium tracking-wide transition-colors ${
                  isActive
                    ? "text-[#B9F36A]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-gradient-to-r from-[#23966B] to-[#B9F36A] transition-all duration-300 ${
                    isActive
                      ? "scale-x-100 opacity-100"
                      : "scale-x-0 opacity-0 group-hover:scale-x-100 group-hover:opacity-75"
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Action Buttons */}
        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2 text-[13px] font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            Sign In
          </Link>
          <span aria-hidden="true" className="h-5 w-px bg-white/15" />
          <Link
            href="/register?type=organization"
            className="sakshya-btn-shine group inline-flex items-center gap-2 rounded-xl bg-[#B9F36A] px-4 py-2.5 text-[13px] font-bold text-[#101F32] shadow-[0_10px_24px_-8px_rgba(185,243,106,0.6)] transition-all hover:-translate-y-0.5 hover:bg-[#c8fa82]"
          >
            Register Organization
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white transition-colors hover:bg-white/10 lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#0D1A2B]/98 px-4 pb-5 pt-3 backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#B9F36A]/15 text-[#B9F36A]"
                      : "text-slate-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-white/10 pt-4 sm:grid-cols-2">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/5"
            >
              Sign In
            </Link>
            <Link
              href="/register?type=organization"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#B9F36A] px-4 py-2.5 text-sm font-bold text-[#101F32] transition-colors hover:bg-[#c8fa82]"
            >
              Register Organization
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
