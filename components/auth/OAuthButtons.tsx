"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { signInWithSupabaseOAuth, type OAuthProviderId } from "@/lib/auth-actions";

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.22 1.15-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.14 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.01c-.25-.72-.39-1.49-.39-2.29s.14-1.57.39-2.29V6.29H1.03A11.97 11.97 0 0 0 0 11.72c0 1.93.46 3.76 1.03 5.43l4-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.86 1.03 7.01l4 3.14c.98-2.94 3.73-5.4 6.97-5.4Z"
      />
    </svg>
  );
}

export default function OAuthButtons({
  wantedNext,
  mode = "login",
  providers = ["google"],
  googleLabel,
  onStart,
}: {
  wantedNext?: string | null;
  mode?: "login" | "register";
  providers?: OAuthProviderId[];
  googleLabel?: string;
  onStart?: () => void;
}) {
  const [isPending, startTransition] = useTransition();

  const verb = mode === "register" ? "Sign up with" : "Continue with";

  function handleGoogleOAuth() {
    if (isPending) return;
    onStart?.();
    startTransition(async () => {
      await signInWithSupabaseOAuth("google", wantedNext);
    });
  }

  if (!providers.includes("google")) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={isPending}
        onClick={handleGoogleOAuth}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
        ) : (
          <GoogleIcon />
        )}
        <span>{googleLabel ?? `${verb} Google`}</span>
      </button>
    </div>
  );
}
