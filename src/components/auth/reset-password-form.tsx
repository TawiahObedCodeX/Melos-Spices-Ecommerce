"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message?: string; details?: Record<string, string[]> } | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError({ details: { confirmPassword: ["Passwords do not match."] } });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string; details?: Record<string, string[]> }
        | null;
      if (!response.ok) {
        setError({ message: payload?.error ?? "Could not reset your password.", details: payload?.details ?? undefined });
        return;
      }
      setDone(true);
    } catch {
      setError({ message: "Network error — check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <Alert tone="error" title="Reset link is missing">
        This page needs a valid reset token. Request a new link from the{" "}
        <Link href="/forgot-password" className="underline">
          forgot password page
        </Link>
        .
      </Alert>
    );
  }

  if (done) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Password updated">
          Sign in with your new password. All other sessions have been signed out.
        </Alert>
        <Link href="/login" className="inline-flex text-sm font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error?.message ? <Alert tone="error">{error.message}</Alert> : null}
      <div>
        <Label htmlFor="password">New password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="At least 8 characters"
        />
        <FieldError>{error?.details?.password?.[0]}</FieldError>
      </div>
      <div>
        <Label htmlFor="confirmPassword">Confirm new password</Label>
        <Input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder="Repeat password"
        />
        <FieldError>{error?.details?.confirmPassword?.[0]}</FieldError>
      </div>
      <Button type="submit" disabled={loading} className="w-full" size="lg">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Set new password
      </Button>
    </form>
  );
}
