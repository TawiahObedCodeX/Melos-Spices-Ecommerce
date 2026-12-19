import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";

export type StoreSettingsSnapshot = {
  id: string;
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  currency: string;
  freeShippingThreshold: string | null;
  codEnabled: boolean;
  paystackEnabled: boolean;
  aiEnabled: boolean;
  announcement: string | null;
  address: string | null;
  socialLinks: unknown;
  updatedAt: string;
};

const loadStoreSettings = unstable_cache(
  async (): Promise<StoreSettingsSnapshot | null> => {
    const row = await db.orm.public.StoreSettings.where({ id: "default" }).first().catch(() => null);
    if (!row) return null;
    return {
      id: row.id,
      storeName: row.storeName,
      supportEmail: row.supportEmail,
      supportPhone: row.supportPhone,
      currency: row.currency,
      freeShippingThreshold: row.freeShippingThreshold ? row.freeShippingThreshold.toString() : null,
      codEnabled: row.codEnabled,
      paystackEnabled: row.paystackEnabled,
      aiEnabled: row.aiEnabled,
      announcement: row.announcement ?? null,
      address: row.address ?? null,
      socialLinks: row.socialLinks ?? null,
      updatedAt: row.updatedAt.toISOString(),
    };
  },
  ["store-settings-default"],
  { tags: ["store-settings"], revalidate: 300 },
);

export async function getStoreSettings(): Promise<StoreSettingsSnapshot | null> {
  return loadStoreSettings();
}
