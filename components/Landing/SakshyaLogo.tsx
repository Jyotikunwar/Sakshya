export function SakshyaLogo({
  theme = "light",
  subtitle = "Proof Ledger",
}: {
  theme?: "light" | "dark";
  subtitle?: string;
}) {
  const isDark = theme === "dark";

  return (
    <span className="inline-flex items-center gap-3 select-none">
      {/* Unique SAKSHYA Emblem: Chamfered prism + witness eye + dual-verified S-check */}
      <span
        className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-300 group-hover:scale-105 ${
          isDark
            ? "bg-gradient-to-br from-[#B9F36A] via-[#9ce456] to-[#23966B] text-[#101F32] shadow-[0_6px_22px_-6px_rgba(185,243,106,0.55)] ring-1 ring-white/25"
            : "bg-gradient-to-br from-[#101F32] via-[#172e49] to-[#23966B] text-[#B9F36A] shadow-[0_8px_20px_-8px_rgba(16,31,50,0.45)] ring-1 ring-[#101F32]/15"
        }`}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
        >
          {/* Witness eye outer contour */}
          <path
            d="M3.5 14C5.9 9.1 9.7 6.75 14 6.75C18.3 6.75 22.1 9.1 24.5 14C22.1 18.9 18.3 21.25 14 21.25C9.7 21.25 5.9 18.9 3.5 14Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Ledger aperture / S-bridge inside */}
          <circle
            cx="14"
            cy="14"
            r="4.2"
            stroke={isDark ? "#101F32" : "#B9F36A"}
            strokeWidth="1.8"
          />
          {/* Dual verification spark dot */}
          <circle
            cx="14"
            cy="14"
            r="1.75"
            fill={isDark ? "#101F32" : "#B9F36A"}
          />
          {/* Two-party ledger corners */}
          <path
            d="M6.2 6.2L8.3 4.5M21.8 21.8L19.7 23.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      </span>

      <span className="flex flex-col leading-none">
        <span className="flex items-center gap-1.5">
          <span
            className={`font-display text-base font-bold tracking-tight sm:text-[17px] ${
              isDark ? "text-white" : "text-[#101F32]"
            }`}
          >
            SAKSHYA
          </span>
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isDark ? "bg-[#B9F36A]" : "bg-[#23966B]"
            }`}
          />
        </span>
        <span
          className={`mt-1 text-[9.5px] font-semibold tracking-[0.18em] uppercase ${
            isDark ? "text-[#B9F36A]/85" : "text-[#23966B]"
          }`}
        >
          {subtitle}
        </span>
      </span>
    </span>
  );
}
