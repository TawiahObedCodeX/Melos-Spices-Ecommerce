"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type State = { status: "loading" | "success" | "error" | "missing"; message?: string; email?: string | null };

export function VerifyEmailClient({ token }: { token?: string }) {
  const [state, setState] = useState<State>({ status: token ? "loading" : "missing" });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    async function verify() {
      try {
        const response = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const payload = (await response.json().catch(() => null)) as
          | { error?: string; email?: string | null }
          | null;
        if (cancelled) return;
        if (!response.ok) {
          setState({ status: "error", message: payload?.error ?? "That verification link is invalid." });
          return;
        }
        setState({ status: "success", email: payload?.email ?? null });
      } catch {
        if (!cancelled) setState({ status: "error", message: "Network error — please try again." });
      }
    }
    void verify();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (state.status === "loading") {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Verifying your email address…
      </p>
    );
  }

  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Email verified">
          {state.email ? `${state.email} is now verified.` : "Your email address is now verified."} You can
          sign in and check out.
        </Alert>
        <Link href="/login" className="inline-flex text-sm font-semibold text-primary hover:underline">
          Sign in to your account
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Alert tone="error" title={state.status === "missing" ? "Verification link missing" : "Verification failed"}>
        {state.message ??
          "Open the verification link from your email, or request a new one below."}
      </Alert>
      <ResendVerification />
    </div>
  );
}

export function ResendVerification() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [devUrl, setDevUrl] = useState<string | undefined>();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string; verificationUrl?: string; error?: string }
        | null;
      if (!response.ok) throw new Error(payload?.error ?? "Could not resend the link.");
      setMessage(payload?.message ?? "A new verification link is on its way.");
      setDevUrl(payload?.verificationUrl);
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : "Could not resend the link.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      <p className="text-sm font-medium text-forest">Resend verification email</p>
      {message ? <Alert tone="success">{message}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {devUrl ? (
        <Link href={devUrl} className="block break-all text-xs text-primary underline">
          {devUrl}
        </Link>
      ) : null}
      <div className="flex gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          className="h-10 flex-1 rounded-xl border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
          aria-label="Email address"
        />
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Resend
        </Button>
      </div>
    </form>
  );
}
