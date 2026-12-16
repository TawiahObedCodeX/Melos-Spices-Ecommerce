"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { GHANA_REGIONS } from "@/lib/constants";
import { Input, Label, Select, Textarea, Checkbox } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface AccountAddress {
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

type FormState = {
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  digitalAddress: string;
  landmark: string;
  deliveryInstructions: string;
  isDefault: boolean;
};

const emptyForm: FormState = {
  label: "Home",
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  region: "Greater Accra",
  digitalAddress: "",
  landmark: "",
  deliveryInstructions: "",
  isDefault: false,
};

export function AddressManager({ addresses }: { addresses: AccountAddress[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(addresses.length === 0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function startAdd() {
    setEditingId(null);
    setForm({ ...emptyForm, isDefault: addresses.length === 0 });
    setError(null);
    setFormOpen(true);
  }

  function startEdit(address: AccountAddress) {
    setEditingId(address.id);
    setForm({
      label: address.label,
      fullName: address.fullName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2 ?? "",
      city: address.city,
      region: address.region,
      digitalAddress: address.digitalAddress ?? "",
      landmark: address.landmark ?? "",
      deliveryInstructions: address.deliveryInstructions ?? "",
      isDefault: address.isDefault,
    });
    setError(null);
    setFormOpen(true);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/account/addresses", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...form, id: editingId } : form),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string; error?: string; details?: Record<string, string[]> }
        | null;
      if (!response.ok) {
        const detail = payload?.details ? Object.values(payload.details)[0]?.[0] : undefined;
        throw new Error(detail ?? payload?.error ?? "Could not save this address.");
      }
      toast.success(payload?.message ?? "Address saved.");
      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not save this address.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Could not remove this address.");
      toast.success("Address removed");
      router.refresh();
    } catch (removeError) {
      toast.error(removeError instanceof Error ? removeError.message : "Could not remove this address.");
    } finally {
      setBusyId(null);
    }
  }

  async function makeDefault(id: string) {
    setBusyId(id);
    try {
      const response = await fetch("/api/account/addresses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isDefault: true }),
      });
      if (!response.ok) throw new Error("Could not update the default address.");
      toast.success("Default delivery address updated");
      router.refresh();
    } catch (defaultError) {
      toast.error(defaultError instanceof Error ? defaultError.message : "Could not update the default address.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {addresses.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {addresses.map((address) => {
            const busy = busyId === address.id;
            return (
              <div
                key={address.id}
                className={cn(
                  "rounded-2xl border bg-surface p-4",
                  address.isDefault ? "border-forest/40" : "border-border",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-forest">
                      {address.label}
                      {address.isDefault ? (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-semibold text-primary-700">
                          <Star className="h-2.5 w-2.5 fill-current" /> Default
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{address.fullName}</p>
                  </div>
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="mt-2 text-[13px] leading-6 text-muted-foreground">
                  <p>{address.line1}</p>
                  {address.line2 ? <p>{address.line2}</p> : null}
                  <p>
                    {address.city}, {address.region}
                  </p>
                  <p>{address.phone}</p>
                  {address.digitalAddress ? <p className="text-xs">GPS: {address.digitalAddress}</p> : null}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(address)}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-[11px] font-medium text-forest hover:bg-background"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                  {!address.isDefault ? (
                    <button
                      type="button"
                      onClick={() => makeDefault(address.id)}
                      disabled={busy}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-[11px] font-medium text-forest hover:bg-background disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Star className="h-3 w-3" />} Make default
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => remove(address.id)}
                    disabled={busy}
                    className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-[11px] font-medium text-muted-foreground hover:text-error disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" /> Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {!formOpen ? (
        <button
          type="button"
          onClick={startAdd}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-forest px-5 text-[13px] font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Add a delivery address
        </button>
      ) : (
        <form onSubmit={submit} className="rounded-2xl border border-border bg-surface p-5">
          <p className="font-display text-lg text-forest">
            {editingId ? "Edit address" : "Add a delivery address"}
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="label">Label</Label>
              <Input id="label" value={form.label} onChange={(e) => update("label", e.target.value)} placeholder="Home, Office…" />
            </div>
            <div>
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" required value={form.fullName} onChange={(e) => update("fullName", e.target.value)} autoComplete="name" />
            </div>
            <div>
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" required value={form.phone} onChange={(e) => update("phone", e.target.value)} autoComplete="tel" placeholder="+233…" />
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
              <Input id="line1" required value={form.line1} onChange={(e) => update("line1", e.target.value)} autoComplete="address-line1" />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="line2">
                Address line 2 <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input id="line2" value={form.line2} onChange={(e) => update("line2", e.target.value)} autoComplete="address-line2" />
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
              <Input id="landmark" value={form.landmark} onChange={(e) => update("landmark", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="deliveryInstructions">
                Delivery instructions <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea id="deliveryInstructions" rows={2} value={form.deliveryInstructions} onChange={(e) => update("deliveryInstructions", e.target.value)} />
            </div>
          </div>
          <div className="mt-4">
            <Checkbox
              checked={form.isDefault}
              onChange={(e) => update("isDefault", e.target.checked)}
              label="Use this as my default delivery address"
            />
          </div>
          {error ? <p className="mt-3 text-xs text-error">{error}</p> : null}
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-forest px-5 text-[13px] font-semibold text-cream disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingId ? "Save changes" : "Save address"}
            </button>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
                setError(null);
              }}
              className="inline-flex h-10 items-center rounded-full border border-border px-5 text-[13px] font-medium text-muted-foreground"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
