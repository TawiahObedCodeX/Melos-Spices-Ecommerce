"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Input, Label, FieldError, Checkbox } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface ApiError {
  error?: string;
  code?: string;
  details?: Record<string, string[]> | null;
}

export function RegisterForm() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    marketingOptIn: true,
  });
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<{ message: string; verificationUrl?: string } | null>(null);

  function update(key: keyof typeof form, value: string | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (form.password !== form.confirmPassword) {
      setError({ details: { confirmPassword: ["Passwords do not match."] } });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          password: form.password,
          marketingOptIn: form.marketingOptIn,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | (ApiError & { message?: string; verificationUrl?: string })
        | null;
      if (!response.ok) {
        setError(payload ?? { error: "Could not create your account." });
        return;
      }
      setSuccess({
        message: payload?.message ?? "Check your inbox to verify your email address.",
        verificationUrl: payload?.verificationUrl,
      });
    } catch {
      setError({ error: "Network error — check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Account created">
          {success.message}
        </Alert>
        {success.verificationUrl ? (
          <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-[13px] text-warning">
            <p className="font-semibold">Development email is not configured</p>
            <p className="mt-1 leading-relaxed">
              SMTP is unavailable on this environment, so the verification link is shown here instead of
              being emailed.
            </p>
            <Link
              href={success.verificationUrl}
              className="mt-2 inline-block break-all font-medium underline underline-offset-2"
            >
              {success.verificationUrl}
            </Link>
          </div>
        ) : null}
        <Link href="/login" className="inline-flex text-sm font-semibold text-primary hover:underline">
          Continue to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error ? <Alert tone="error" title={error.error ?? "Please check the form."} /> : null}

      <div>
        <Label htmlFor="name">Full name</Label>
        <Input
          id="name"
          autoComplete="name"
          required
          value={form.name}
          onChange={(event) => update("name", event.target.value)}
          placeholder="Ama Mensah"
        />
        <FieldError>{error?.details?.name?.[0]}</FieldError>
      </div>

      <div>
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(event) => update("email", event.target.value)}
          placeholder="you@example.com"
        />
        <FieldError>{error?.details?.email?.[0]}</FieldError>
      </div>

      <div>
        <Label htmlFor="phone">
          Phone <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="phone"
          type="tel"
          autoComplete="tel"
          value={form.phone}
          onChange={(event) => update("phone", event.target.value)}
          placeholder="+233 20 000 0000"
        />
        <FieldError>{error?.details?.phone?.[0]}</FieldError>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            value={form.password}
            onChange={(event) => update("password", event.target.value)}
            placeholder="At least 8 characters"
          />
          <FieldError>{error?.details?.password?.[0]}</FieldError>
        </div>
        <div>
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            value={form.confirmPassword}
            onChange={(event) => update("confirmPassword", event.target.value)}
            placeholder="Repeat password"
          />
          <FieldError>{error?.details?.confirmPassword?.[0]}</FieldError>
        </div>
      </div>

      <Checkbox
        checked={form.marketingOptIn}
        onChange={(event) => update("marketingOptIn", event.target.checked)}
        label="Send me occasional notes on new harvests, recipes and early access. Unsubscribe any time."
      />

      <Button type="submit" disabled={loading} className="w-full" size="lg">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {loading ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
