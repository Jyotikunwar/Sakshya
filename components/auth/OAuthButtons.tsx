"use client";

import { useState, useTransition } from "react";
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

function GitHubIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-current">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
    </svg>
  );
}

export default function OAuthButtons({
  wantedNext,
  mode = "login",
  onStart,
}: {
  wantedNext?: string | null;
  mode?: "login" | "register";
  onStart?: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [activeProvider, setActiveProvider] = useState<OAuthProviderId | null>(null);

  const verb = mode === "register" ? "Sign up with" : "Continue with";

  function handleOAuth(provider: OAuthProviderId) {
    if (isPending) return;
    onStart?.();
    setActiveProvider(provider);
    startTransition(async () => {
      await signInWithSupabaseOAuth(provider, wantedNext);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={isPending}
        onClick={() => handleOAuth("google")}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isPending && activeProvider === "google" ? (
          <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
        ) : (
          <GoogleIcon />
        )}
        <span>{verb} Google</span>
      </button>

      <button
        type="button"
        disabled={isPending}
        onClick={() => handleOAuth("github")}
        className="flex w-full items-center justify-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isPending && activeProvider === "github" ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <GitHubIcon />
        )}
        <span>{verb} GitHub</span>
      </button>
    </div>
  );
}
