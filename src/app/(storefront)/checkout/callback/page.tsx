import type { Metadata } from "next";
import { PaymentCallback } from "@/components/storefront/payment-callback";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";

export const metadata: Metadata = {
  title: "Confirming payment",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function CheckoutCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const query = await searchParams;
  const reference = query.reference ?? query.trxref;

  return (
    <div className="container max-w-2xl py-12 lg:py-16">
      <Breadcrumbs items={[{ label: "Checkout", href: "/checkout" }, { label: "Payment" }]} />
      <div className="mt-6 rounded-[2rem] border border-line bg-surface p-6 shadow-soft sm:p-10">
        <p className="label-caps">Paystack</p>
        <h1 className="mt-2 font-display text-3xl text-forest">Confirming your payment</h1>
        <div className="mt-6">
          <PaymentCallback reference={reference} />
        </div>
      </div>
    </div>
  );
}
