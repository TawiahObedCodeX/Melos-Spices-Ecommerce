import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { AccountNav } from "@/components/account/account-nav";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");

  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: "Account" }]} />
      <div className="mt-5 grid gap-8 lg:grid-cols-[250px_1fr]">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="mb-4 rounded-2xl bg-forest px-5 py-5 text-cream">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">Signed in as</p>
            <p className="mt-1.5 truncate font-display text-lg leading-tight">{user.name}</p>
            <p className="truncate text-xs text-cream/60">{user.email}</p>
            {!user.emailVerifiedAt ? (
              <Link
                href={`/verify-email?email=${encodeURIComponent(user.email)}`}
                className="mt-3 inline-block rounded-full bg-gold px-3 py-1 text-[11px] font-semibold text-ink"
              >
                Verify email
              </Link>
            ) : null}
          </div>
          <AccountNav />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
