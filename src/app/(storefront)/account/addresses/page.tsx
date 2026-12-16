import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AddressManager } from "@/components/account/address-manager";

export const metadata: Metadata = {
  title: "Delivery addresses",
  robots: { index: false, follow: true },
};

export default async function AddressesPage() {
  const user = await requireUser("/account/addresses");
  const addresses = await db.orm.public.Address.where({ userId: user.id, deletedAt: null })
    .orderBy((a) => a.createdAt.desc())
    .all();
  addresses.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));

  return (
    <div>
      <div className="border-b border-border pb-5">
        <p className="eyebrow">Delivery details</p>
        <h1 className="mt-2 font-display text-[30px] leading-tight text-forest sm:text-[36px]">
          Your addresses
        </h1>
        <p className="mt-1.5 max-w-xl text-sm leading-7 text-muted-foreground">
          Save up to 10 addresses. The default address is pre-filled at checkout, and you can change it any
          time.
        </p>
      </div>
      <div className="mt-6">
        <AddressManager
          addresses={addresses.map((address) => ({
            id: address.id,
            label: address.label,
            fullName: address.fullName,
            phone: address.phone,
            line1: address.line1,
            line2: address.line2,
            city: address.city,
            region: address.region,
            digitalAddress: address.digitalAddress,
            landmark: address.landmark,
            deliveryInstructions: address.deliveryInstructions,
            isDefault: address.isDefault,
          }))}
        />
      </div>
    </div>
  );
}
