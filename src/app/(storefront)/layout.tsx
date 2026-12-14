import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getCartSummary } from "@/lib/cart";
import { SiteHeader } from "@/components/storefront/site-header";
import { SiteFooter } from "@/components/storefront/site-footer";
import { ChatWidget } from "@/components/storefront/chat-widget";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [user, cart] = await Promise.all([getCurrentUser(), getCartSummary()]);
  const settings = await db.orm.public.StoreSettings.where({ id: "default" })
    .first()
    .catch(() => null);

  return (
    <>
      <SiteHeader
        user={user ? { name: user.name, email: user.email, isStaff: user.isStaff } : null}
        cartCount={cart.count}
        announcement={settings?.announcement ?? null}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} />
      {settings?.aiEnabled === false ? null : <ChatWidget authed={Boolean(user)} />}
    </>
  );
}
