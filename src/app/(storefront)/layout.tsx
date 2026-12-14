import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getCartSummary } from "@/lib/cart";
import { getCategories } from "@/lib/catalogue";
import { SiteHeader, type HeaderCategory } from "@/components/storefront/site-header";
import { SiteFooter } from "@/components/storefront/site-footer";
import { ChatWidget } from "@/components/storefront/chat-widget";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [user, cart] = await Promise.all([getCurrentUser(), getCartSummary()]);
  const [settings, categories] = await Promise.all([
    db.orm.public.StoreSettings.where({ id: "default" })
      .first()
      .catch(() => null),
    getCategories().catch(() => []),
  ]);

  const navCategories: HeaderCategory[] = categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    _count: category._count,
  }));

  return (
    <>
      <SiteHeader
        user={user ? { name: user.name, email: user.email, isStaff: user.isStaff } : null}
        cartCount={cart.count}
        announcement={settings?.announcement ?? null}
        categories={navCategories}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} categories={navCategories} />
      {settings?.aiEnabled === false ? null : <ChatWidget authed={Boolean(user)} />}
    </>
  );
}
