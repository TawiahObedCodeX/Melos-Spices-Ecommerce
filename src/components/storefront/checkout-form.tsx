"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Tag } from "lucide-react";
import { toast } from "sonner";
import { GHANA_REGIONS } from "@/lib/constants";
import { formatMoney, cn } from "@/lib/utils";
import { Input, Label, Textarea, Select, Checkbox } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";

interface ShippingOption {
  id: string;
  name: string;
  description: string | null;
  price: string;
  minDays: number;
  maxDays: number;
  isPickup: boolean;
}

interface Quote {
  subtotal: string;
  discount: string;
  shipping: string;
  tax: string;
  taxRate: string;
  total: string;
  coupon: { code: string; description: string | null; discount: string } | null;
  shippingMethod: { id: string; name: string; price: string; minDays: number; maxDays: number; isPickup: boolean };
  freeShippingApplied: boolean;
  freeShippingRemaining: string | null;
}

interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string;
  digitalAddress: string | null;
  landmark: string | null;
  deliveryInstructions: string | null;
  isDefault: boolean;
}

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  digitalAddress: string;
  landmark: string;
  deliveryInstructions: string;
  shippingMethodId: string;
  couponCode: string;
  paymentProvider: "PAYSTACK" | "CASH_ON_DELIVERY";
  notes: string;
  saveAddress: boolean;
  acceptTerms: boolean;
}

export function CheckoutForm({
  user,
  addresses,
  codEnabled,
  paystackEnabled,
}: {
  user: { name: string; email: string; phone: string | null };
  addresses: SavedAddress[];
  codEnabled: boolean;
  paystackEnabled: boolean;
}) {
  const router = useRouter();
  const defaultAddress = addresses.find((address) => address.isDefault) ?? addresses[0] ?? null;

  const [form, setForm] = useState<FormState>({
    fullName: defaultAddress?.fullName ?? user.name,
    email: user.email,
    phone: defaultAddress?.phone ?? user.phone ?? "",
    line1: defaultAddress?.line1 ?? "",
    line2: defaultAddress?.line2 ?? "",
    city: defaultAddress?.city ?? "",
    region: defaultAddress?.region ?? "Greater Accra",
    digitalAddress: defaultAddress?.digitalAddress ?? "",
    landmark: defaultAddress?.landmark ?? "",
    deliveryInstructions: defaultAddress?.deliveryInstructions ?? "",
    shippingMethodId: "",
    couponCode: "",
    paymentProvider: paystackEnabled ? "PAYSTACK" : "CASH_ON_DELIVERY",
    notes: "",
    saveAddress: true,
    acceptTerms: false,
  });

  const [options, setOptions] = useState<ShippingOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const fetchQuote = useCallback(
    async (shippingMethodId: string, couponCode: string, region: string) => {
      if (!shippingMethodId) return;
      setQuoteLoading(true);
      setQuoteError(null);
      try {
        const response = await fetch("/api/checkout/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ region, shippingMethodId, couponCode }),
        });
        const payload = (await response.json().catch(() => null)) as
          | { quote?: Quote; error?: string }
          | null;
        if (!response.ok || !payload?.quote) {
          throw new Error(payload?.error ?? "Could not calculate your order total.");
        }
        setQuote(payload.quote);
      } catch (error) {
        setQuote(null);
        setQuoteError(error instanceof Error ? error.message : "Could not calculate your order total.");
      } finally {
        setQuoteLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    setOptionsLoading(true);
    fetch(`/api/shipping?region=${encodeURIComponent(form.region)}`)
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as
          | { options?: ShippingOption[]; error?: string }
          | null;
        if (!response.ok || !payload?.options) throw new Error(payload?.error ?? "Could not load delivery options.");
        if (cancelled) return;
        setOptions(payload.options);
        const preferred = payload.options.find((option) => !option.isPickup) ?? payload.options[0];
        update("shippingMethodId", preferred?.id ?? "");
        if (preferred) void fetchQuote(preferred.id, appliedCoupon, form.region);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setOptions([]);
          toast.error(error instanceof Error ? error.message : "Could not load delivery options.");
        }
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.region]);

  const selectedOption = useMemo(
    () => options.find((option) => option.id === form.shippingMethodId) ?? null,
    [options, form.shippingMethodId],
  );

  function applyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setAppliedCoupon(code);
    update("couponCode", code);
    void fetchQuote(form.shippingMethodId, code, form.region);
  }

  function removeCoupon() {
    setAppliedCoupon("");
    setCouponInput("");
    update("couponCode", "");
    void fetchQuote(form.shippingMethodId, "", form.region);
  }

  function applyAddress(address: SavedAddress) {
    setForm((current) => ({
      ...current,
      fullName: address.fullName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2 ?? "",
      city: address.city,
      region: address.region,
      digitalAddress: address.digitalAddress ?? "",
      landmark: address.landmark ?? "",
      deliveryInstructions: address.deliveryInstructions ?? "",
    }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    if (!form.acceptTerms) {
      setSubmitError("Please accept the terms and privacy policy to place your order.");
      return;
    }
    if (!form.shippingMethodId) {
      setSubmitError("Choose a delivery method.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          couponCode: appliedCoupon,
          saveAddress: form.saveAddress,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { redirect?: string; error?: string; details?: Record<string, string[]> }
        | null;
      if (!response.ok) {
        setSubmitError(payload?.error ?? "Could not place your order.");
        return;
      }
      if (!payload?.redirect) {
        setSubmitError("The order was created but no redirect was returned. Check your account before retrying.");
        return;
      }
      if (/^https?:\/\//.test(payload.redirect)) {
        window.location.href = payload.redirect;
      } else {
        router.push(payload.redirect);
        router.refresh();
      }
    } catch {
      setSubmitError("Network error — your order was not placed. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto grid w-full max-w-6xl gap-8 lg:grid-cols-[1.45fr_1fr]">
      <div className="space-y-6">
        {submitError ? <Alert tone="error" title={submitError} /> : null}

        {addresses.length > 0 ? (
          <section className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
            <p className="text-[13px] font-semibold text-forest">Saved addresses</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {addresses.map((address) => (
                <button
                  key={address.id}
                  type="button"
                  onClick={() => applyAddress(address)}
                  className="rounded-xl border border-border bg-background px-3.5 py-3 text-left hover:border-primary/30"
                >
                  <span className="text-xs font-semibold text-forest">
                    {address.label}
                    {address.isDefault ? " · Default" : ""}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                    {address.fullName}, {address.line1}, {address.city}, {address.region}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <section className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
          <h2 className="font-display text-xl text-forest">Contact & delivery</h2>
          <p className="mt-1 text-xs text-muted-foreground">We use these details for delivery updates and receipts.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" required value={form.fullName} onChange={(e) => update("fullName", e.target.value)} autoComplete="name" />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={form.email} onChange={(e) => update("email", e.target.value)} autoComplete="email" />
            </div>
            <div>
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" type="tel" required value={form.phone} onChange={(e) => update("phone", e.target.value)} autoComplete="tel" placeholder="+233…" />
            </div>
            <div>
              <Label htmlFor="region">Region</Label>
              <Select id="region" value={form.region} onChange={(e) => update("region", e.target.value)}>
                {GHANA_REGIONS.map((region) => (
                  <option key={region} value={region}>
                    {region}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="line1">Address line 1</Label>
              <Input id="line1" required value={form.line1} onChange={(e) => update("line1", e.target.value)} autoComplete="address-line1" placeholder="Street, house number" />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="line2">
                Address line 2 <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input id="line2" value={form.line2} onChange={(e) => update("line2", e.target.value)} autoComplete="address-line2" placeholder="Apartment, floor, area" />
            </div>
            <div>
              <Label htmlFor="city">City / town</Label>
              <Input id="city" required value={form.city} onChange={(e) => update("city", e.target.value)} autoComplete="address-level2" />
            </div>
            <div>
              <Label htmlFor="digitalAddress">
                GhanaPost GPS <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input id="digitalAddress" value={form.digitalAddress} onChange={(e) => update("digitalAddress", e.target.value)} placeholder="GA-000-0000" />
            </div>
            <div>
              <Label htmlFor="landmark">
                Landmark <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input id="landmark" value={form.landmark} onChange={(e) => update("landmark", e.target.value)} placeholder="Near…" />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="deliveryInstructions">
                Delivery instructions <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea id="deliveryInstructions" value={form.deliveryInstructions} onChange={(e) => update("deliveryInstructions", e.target.value)} rows={2} />
            </div>
          </div>
          <div className="mt-4">
            <Checkbox
              checked={form.saveAddress}
              onChange={(e) => update("saveAddress", e.target.checked)}
              label="Save this address to my account"
            />
          </div>
        </section>

        <section className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
          <h2 className="font-display text-xl text-forest">Delivery method</h2>
          {optionsLoading ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading delivery options…
            </p>
          ) : options.length === 0 ? (
            <Alert tone="warning" title="No delivery methods for this region">
              We could not find a delivery method for {form.region}. Choose another region or contact us.
            </Alert>
          ) : (
            <div className="mt-3 space-y-2">
              {options.map((option) => (
                <label
                  key={option.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors",
                    form.shippingMethodId === option.id
                      ? "border-forest bg-forest/5"
                      : "border-border hover:border-forest/30",
                  )}
                >
                  <input
                    type="radio"
                    name="shippingMethod"
                    value={option.id}
                    checked={form.shippingMethodId === option.id}
                    onChange={() => {
                      update("shippingMethodId", option.id);
                      void fetchQuote(option.id, appliedCoupon, form.region);
                    }}
                    className="mt-1 h-4 w-4 accent-primary"
                  />
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span>
                      <span className="block text-[13px] font-semibold text-forest">{option.name}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {option.description ? `${option.description} · ` : ""}
                        {option.minDays === option.maxDays
                          ? `${option.minDays} day${option.minDays === 1 ? "" : "s"}`
                          : `${option.minDays}–${option.maxDays} days`}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] font-semibold text-forest">
                      {option.isPickup ? "Free" : formatMoney(Number(option.price))}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
          <h2 className="font-display text-xl text-forest">Payment</h2>
          <div className="mt-3 space-y-2">
            <label
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3",
                form.paymentProvider === "PAYSTACK" ? "border-forest bg-forest/5" : "border-border",
                !paystackEnabled && "cursor-not-allowed opacity-50",
              )}
            >
              <input
                type="radio"
                name="paymentProvider"
                value="PAYSTACK"
                checked={form.paymentProvider === "PAYSTACK"}
                disabled={!paystackEnabled}
                onChange={() => update("paymentProvider", "PAYSTACK")}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <span>
                <span className="block text-[13px] font-semibold text-forest">Pay now with Paystack</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Card, mobile money or bank transfer. Payment is verified on our server.
                </span>
              </span>
            </label>
            <label
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3",
                form.paymentProvider === "CASH_ON_DELIVERY" ? "border-forest bg-forest/5" : "border-border",
                !codEnabled && "cursor-not-allowed opacity-50",
              )}
            >
              <input
                type="radio"
                name="paymentProvider"
                value="CASH_ON_DELIVERY"
                checked={form.paymentProvider === "CASH_ON_DELIVERY"}
                disabled={!codEnabled}
                onChange={() => update("paymentProvider", "CASH_ON_DELIVERY")}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <span>
                <span className="block text-[13px] font-semibold text-forest">Cash on delivery</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {codEnabled
                    ? "Pay the courier when your parcel arrives."
                    : "Cash on delivery is currently disabled."}
                </span>
              </span>
            </label>
          </div>

          <div className="mt-4">
            <Label htmlFor="notes">
              Order notes <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea id="notes" value={form.notes} onChange={(e) => update("notes", e.target.value)} rows={2} placeholder="Anything we should know?" />
          </div>
        </section>
      </div>

      <aside className="h-fit space-y-4 lg:sticky lg:top-28">
        <div className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
          <h2 className="font-display text-xl text-forest">Order summary</h2>

          <div className="mt-4">
            {quote?.coupon ? (
              <div className="flex items-center justify-between rounded-xl bg-success/5 px-3 py-2.5 text-[13px] text-success">
                <span className="flex items-center gap-1.5 font-medium">
                  <Tag className="h-3.5 w-3.5" /> {quote.coupon.code} applied
                </span>
                <button type="button" onClick={removeCoupon} className="text-xs underline">
                  Remove
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon code"
                  className="h-10"
                  aria-label="Coupon code"
                />
                <button
                  type="button"
                  onClick={applyCoupon}
                  disabled={!couponInput.trim() || quoteLoading}
                  className="h-10 shrink-0 rounded-xl border border-forest/25 px-4 text-[13px] font-semibold text-forest hover:bg-primary/5 disabled:opacity-50"
                >
                  Apply
                </button>
              </div>
            )}
          </div>

          {quoteError ? <p className="mt-3 text-xs text-error">{quoteError}</p> : null}
          {quoteLoading ? (
            <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Recalculating…
            </p>
          ) : null}

          {quote ? (
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="font-medium text-forest">{formatMoney(Number(quote.subtotal))}</dd>
              </div>
              {Number(quote.discount) > 0 ? (
                <div className="flex justify-between text-success">
                  <dt>Discount</dt>
                  <dd>−{formatMoney(Number(quote.discount))}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Delivery · {quote.shippingMethod.name}</dt>
                <dd className="font-medium text-forest">
                  {Number(quote.shipping) === 0 ? "Free" : formatMoney(Number(quote.shipping))}
                </dd>
              </div>
              {Number(quote.tax) > 0 ? (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Tax ({Number(quote.taxRate)}%)</dt>
                  <dd className="font-medium text-forest">{formatMoney(Number(quote.tax))}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-border pt-3 text-base">
                <dt className="font-semibold text-forest">Total</dt>
                <dd className="font-semibold text-forest">{formatMoney(Number(quote.total))}</dd>
              </div>
            </dl>
          ) : null}

          {quote?.freeShippingRemaining ? (
            <p className="mt-3 rounded-xl bg-background px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              Add {formatMoney(Number(quote.freeShippingRemaining))} more for free domestic standard delivery.
            </p>
          ) : null}

          <div className="mt-4 border-t border-border pt-4">
            <Checkbox
              checked={form.acceptTerms}
              onChange={(e) => update("acceptTerms", e.target.checked)}
              label={
                <>
                  I agree to the{" "}
                  <Link href="/policies/terms" className="text-primary underline" target="_blank">
                    terms
                  </Link>{" "}
                  and{" "}
                  <Link href="/policies/privacy" className="text-primary underline" target="_blank">
                    privacy policy
                  </Link>
                  .
                </>
              }
            />
          </div>

          <button
            type="submit"
            disabled={submitting || quoteLoading || !quote || !selectedOption}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-cream shadow-soft hover:bg-primary-700 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {submitting
              ? "Placing order…"
              : form.paymentProvider === "PAYSTACK"
                ? "Pay with Paystack"
                : "Place cash-on-delivery order"}
          </button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
            Stock is reserved when you place the order. Online payments are verified server-side before an
            order is marked paid.
          </p>
        </div>
      </aside>
    </form>
  );
}
