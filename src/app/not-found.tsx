import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getCartSummary } from "@/lib/cart";
import { SiteHeader } from "@/components/storefront/site-header";
import { SiteFooter } from "@/components/storefront/site-footer";
import { NotFoundContent } from "@/components/storefront/not-found-content";

export const dynamic = "force-dynamic";

export default async function NotFound() {
  const [user, cart, settings] = await Promise.all([
    getCurrentUser().catch(() => null),
    getCartSummary().catch(() => ({ count: 0 })),
    db.orm.public.StoreSettings.where({ id: "default" }).first().catch(() => null),
  ]);

  return (
    <>
      <SiteHeader
        user={user ? { name: user.name, email: user.email, isStaff: user.isStaff } : null}
        cartCount={cart.count}
        announcement={settings?.announcement ?? null}
      />
      <main id="main" className="flex-1">
        <NotFoundContent />
      </main>
      <SiteFooter settings={settings} />
    </>
  );
}
