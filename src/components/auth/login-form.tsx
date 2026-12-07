"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface ApiError {
  error?: string;
  code?: string;
  details?: Record<string, string[]> | null;
}

const DEMO_LOGINS = [
  {
    label: "Super Admin",
    email: "admin@melosspices.com",
    password: "Admin123!",
    description: "Full access to admin, staff, and settings.",
  },
  {
    label: "Order Manager",
    email: "orders@melosspices.com",
    password: "Admin123!",
    description: "Orders, payments, refunds, and delivery.",
  },
  {
    label: "Inventory Manager",
    email: "inventory@melosspices.com",
    password: "Admin123!",
    description: "Products, stock, and inventory reporting.",
  },
  {
    label: "Customer Support",
    email: "support@melosspices.com",
    password: "Admin123!",
    description: "Support inbox, customers, and reviews.",
  },
  {
    label: "Customer",
    email: "customer@example.com",
    password: "Customer123!",
    description: "Storefront account with orders and wishlist.",
  },
] as const;

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState<string | null>(null);

  async function signInWith(credentials: { email: string; password: string }) {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
    const payload = (await response.json().catch(() => null)) as
      | (ApiError & { redirect?: string })
      | null;
    if (!response.ok) {
      setError(payload ?? { error: "Could not sign in." });
      return false;
    }
    const destination = next && next.startsWith("/") ? next : (payload?.redirect ?? "/account");
    router.push(destination);
    router.refresh();
    return true;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await signInWith({ email, password });
    } catch {
      setError({ error: "Network error — check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demo: (typeof DEMO_LOGINS)[number]) {
    setError(null);
    setLoadingDemo(demo.email);
    setEmail(demo.email);
    setPassword(demo.password);
    try {
      await signInWith({ email: demo.email, password: demo.password });
    } catch {
      setError({ error: "Network error — check your connection and try again." });
    } finally {
      setLoadingDemo(null);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error ? (
        <Alert tone="error" title={error.error}>
          {error.code === "EMAIL_UNVERIFIED" ? (
            <p>
              Need a new link?{" "}
              <Link href={`/verify-email?email=${encodeURIComponent(email)}`} className="underline">
                Resend verification
              </Link>
              .
            </p>
          ) : null}
        </Alert>
      ) : null}

      <div className="rounded-2xl border border-border bg-cream/60 p-4">
        <div className="mb-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-clay">Demo logins</p>
          <p className="mt-1 text-sm text-muted">
            Use a demo account to preview each role. These work in local/dev seeded environments.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {DEMO_LOGINS.map((demo) => {
            const busy = loadingDemo === demo.email;
            const disabled = loading || loadingDemo !== null;
            return (
              <button
                key={demo.email}
                type="button"
                disabled={disabled}
                onClick={() => void handleDemoLogin(demo)}
                className="rounded-xl border border-border bg-white px-3 py-2 text-left transition hover:border-clay/40 hover:bg-cream disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-charcoal">{demo.label}</span>
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin text-clay" /> : null}
                </div>
                <p className="mt-0.5 text-xs text-muted">{demo.description}</p>
                <p className="mt-1 font-mono text-[11px] text-muted/90">{demo.email}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
        />
        <FieldError>{error?.details?.email?.[0]}</FieldError>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="mb-1.5 text-xs font-medium text-clay hover:underline">
            Forgot password?
          </Link>
        </div>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Your password"
        />
        <FieldError>{error?.details?.password?.[0]}</FieldError>
      </div>

      <Button type="submit" disabled={loading || loadingDemo !== null} className="w-full" size="lg">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {loading ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
