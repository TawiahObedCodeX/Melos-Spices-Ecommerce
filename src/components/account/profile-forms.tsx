"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Input, Label, Checkbox, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";

interface ApiError {
  error?: string;
  message?: string;
  details?: Record<string, string[]> | null;
}

export function ProfileForm({
  initial,
}: {
  initial: { name: string; email: string; phone: string; marketingOptIn: boolean };
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [marketingOptIn, setMarketingOptIn] = useState(initial.marketingOptIn);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, marketingOptIn }),
      });
      const payload = (await response.json().catch(() => null)) as
        | (ApiError & { message?: string })
        | null;
      if (!response.ok) {
        setError(payload ?? { error: "Could not update your profile." });
        return;
      }
      setSuccess(payload?.message ?? "Profile updated.");
      toast.success("Profile updated");
      router.refresh();
    } catch {
      setError({ error: "Network error — check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="font-display text-lg text-forest">Personal details</h2>
      <p className="mt-1 text-xs text-muted-foreground">Used on orders, receipts and delivery updates.</p>

      {error ? <div className="mt-4"><Alert tone="error">{error.error ?? "Please check the form."}</Alert></div> : null}
      {success ? <div className="mt-4"><Alert tone="success">{success}</Alert></div> : null}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="name">Full name</Label>
          <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          <FieldError>{error?.details?.name?.[0]}</FieldError>
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="+233…" />
          <FieldError>{error?.details?.phone?.[0]}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="email">Email address</Label>
          <Input id="email" value={initial.email} disabled readOnly />
          <p className="mt-1 text-[11px] text-muted-foreground">
            Email changes require support verification. Contact us if you need to update it.
          </p>
        </div>
      </div>

      <div className="mt-4">
        <Checkbox
          checked={marketingOptIn}
          onChange={(e) => setMarketingOptIn(e.target.checked)}
          label="Send me harvest notes, recipes and early access. Unsubscribe any time."
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-forest px-5 text-[13px] font-semibold text-cream disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Save details
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (newPassword !== confirmPassword) {
      setError({ details: { confirmPassword: ["Passwords do not match."] } });
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const payload = (await response.json().catch(() => null)) as
        | (ApiError & { message?: string })
        | null;
      if (!response.ok) {
        setError(payload ?? { error: "Could not change your password." });
        return;
      }
      setSuccess(payload?.message ?? "Password updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    } catch {
      setError({ error: "Network error — check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="font-display text-lg text-forest">Password</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Use at least 8 characters with a letter and a number. Changing it signs out other sessions on your
        next visit.
      </p>

      {error ? <div className="mt-4"><Alert tone="error">{error.error ?? error.details?.confirmPassword?.[0] ?? "Please check the form."}</Alert></div> : null}
      {success ? <div className="mt-4"><Alert tone="success">{success}</Alert></div> : null}

      <div className="mt-4 space-y-4">
        <div>
          <Label htmlFor="currentPassword">Current password</Label>
          <Input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <FieldError>{error?.details?.currentPassword?.[0]}</FieldError>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="newPassword">New password</Label>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <FieldError>{error?.details?.newPassword?.[0]}</FieldError>
          </div>
          <div>
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <FieldError>{error?.details?.confirmPassword?.[0]}</FieldError>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-forest px-5 text-[13px] font-semibold text-cream disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Change password
      </button>
    </form>
  );
}
