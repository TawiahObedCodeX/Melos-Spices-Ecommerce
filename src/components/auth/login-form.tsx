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

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await response.json().catch(() => null)) as
        | (ApiError & { redirect?: string })
        | null;
      if (!response.ok) {
        setError(payload ?? { error: "Could not sign in." });
        return;
      }
      const destination = next && next.startsWith("/") ? next : (payload?.redirect ?? "/account");
      router.push(destination);
      router.refresh();
    } catch {
      setError({ error: "Network error — check your connection and try again." });
    } finally {
      setLoading(false);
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
          <Link href="/forgot-password" className="mb-1.5 text-xs font-medium text-primary hover:underline">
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

      <Button type="submit" disabled={loading} className="w-full" size="lg">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {loading ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
