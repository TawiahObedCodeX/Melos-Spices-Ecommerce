import { getCurrentUser } from "@/lib/auth/session";
import { getCartCount } from "@/lib/cart";
import { getCategories } from "@/lib/catalogue";
import { getStoreSettings } from "@/lib/store-settings";
import { SiteHeader, type HeaderCategory } from "@/components/storefront/site-header";
import { SiteFooter } from "@/components/storefront/site-footer";
import { ChatWidgetLazy } from "@/components/storefront/chat-widget-lazy";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const [cartCount, settings, categories] = await Promise.all([
    getCartCount(user),
    getStoreSettings(),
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
        cartCount={cartCount}
        announcement={settings?.announcement ?? null}
        categories={navCategories}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} categories={navCategories} />
      {settings?.aiEnabled === false ? null : <ChatWidgetLazy authed={Boolean(user)} />}
    </>
  );
}
