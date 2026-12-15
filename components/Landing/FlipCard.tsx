"use client";

import { useState, type ReactNode } from "react";
import { RotateCw } from "lucide-react";

type FlipCardProps = {
  front: ReactNode;
  back: ReactNode;
  flipLabel?: string;
  backButtonDark?: boolean;
  className?: string;
};

export function FlipCard({
  front,
  back,
  flipLabel = "See example",
  backButtonDark = false,
  className = "",
}: FlipCardProps) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div
      className={`sakshya-perspective sakshya-flip-group relative h-full ${className}`}
    >
      <div
        className={`sakshya-flip-inner grid h-full w-full ${
          flipped ? "is-flipped" : ""
        }`}
      >
        <div className="sakshya-flip-face relative col-start-1 row-start-1 h-full">
          {front}
          <button
            type="button"
            onClick={() => setFlipped(true)}
            aria-label={flipLabel}
            className={`absolute bottom-5 right-6 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23966B] ${
              backButtonDark
                ? "bg-white/10 text-[#B9F36A] hover:bg-white/20"
                : "bg-[#F6F8F5] text-[#23966B] hover:bg-[#23966B]/15"
            }`}
          >
            <RotateCw className="h-3.5 w-3.5" />
            {flipLabel}
          </button>
        </div>

        <div className="sakshya-flip-back relative col-start-1 row-start-1 h-full">
          {back}
          <button
            type="button"
            onClick={() => setFlipped(false)}
            aria-label="Flip back"
            className="absolute bottom-5 right-6 inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-[#B9F36A] transition-colors hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F36A]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Flip back
          </button>
        </div>
      </div>
    </div>
  );
}
