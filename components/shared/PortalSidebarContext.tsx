"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

type PortalSidebarContextValue = {
  mobileOpen: boolean;
  openMobile: () => void;
  closeMobile: () => void;
};

const PortalSidebarContext = createContext<PortalSidebarContextValue | null>(
  null
);

export function PortalSidebarProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [openAtPath, setOpenAtPath] = useState<string | null>(null);
  const mobileOpen = openAtPath === pathname;

  const openMobile = useCallback(() => setOpenAtPath(pathname), [pathname]);
  const closeMobile = useCallback(() => setOpenAtPath(null), []);

  // Allow closing drawer with Escape and lock background scroll while open.
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenAtPath(null);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  return (
    <PortalSidebarContext.Provider
      value={{ mobileOpen, openMobile, closeMobile }}
    >
      {children}
    </PortalSidebarContext.Provider>
  );
}

export function usePortalSidebar() {
  return useContext(PortalSidebarContext);
}

export function MobileMenuButton({
  className = "",
}: {
  className?: string;
}) {
  const ctx = usePortalSidebar();
  if (!ctx) return null;

  return (
    <button
      type="button"
      onClick={ctx.openMobile}
      aria-label="Open navigation menu"
      aria-expanded={ctx.mobileOpen}
      className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 lg:hidden ${className}`}
    >
      <Menu className="h-4.5 w-4.5" />
    </button>
  );
}

export function ResponsiveSidebarAside({
  children,
  className = "border-r border-slate-800/80 bg-slate-900 p-6",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ctx = usePortalSidebar();
  const mobileOpen = ctx?.mobileOpen ?? false;

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen w-72 shrink-0 flex-col self-start lg:flex ${className}`}
      >
        {children}
      </aside>

      {/* Mobile & tablet slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={ctx?.closeMobile}
            aria-hidden="true"
          />
          <aside
            className={`relative z-10 flex h-full w-72 max-w-[85vw] flex-col shadow-2xl ${className}`}
          >
            <button
              type="button"
              onClick={ctx?.closeMobile}
              aria-label="Close navigation menu"
              className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            {children}
          </aside>
        </div>
      )}
    </>
  );
}
