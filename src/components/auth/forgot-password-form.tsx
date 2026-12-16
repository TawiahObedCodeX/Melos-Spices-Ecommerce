"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; resetUrl?: string } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string; resetUrl?: string; error?: string }
        | null;
      if (!response.ok) throw new Error(payload?.error ?? "Could not send the reset link.");
      setResult({
        message: payload?.message ?? "If an account exists for that email, a reset link is on its way.",
        resetUrl: payload?.resetUrl,
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not send the reset link.");
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Check your email">
          {result.message}
        </Alert>
        {result.resetUrl ? (
          <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-[13px] text-warning">
            <p className="font-semibold">Development email is not configured</p>
            <p className="mt-1">Use this reset link directly:</p>
            <Link href={result.resetUrl} className="mt-2 block break-all font-medium underline">
              {result.resetUrl}
            </Link>
          </div>
        ) : null}
        <Link href="/login" className="inline-flex text-sm font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div>
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
        />
      </div>
      <Button type="submit" disabled={loading} className="w-full" size="lg">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Send reset link
      </Button>
    </form>
  );
}
