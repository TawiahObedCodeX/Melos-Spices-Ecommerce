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
          <div className="mb-4 rounded-[1.5rem] border border-border bg-surface p-5 shadow-soft">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Signed in as</p>
            <p className="mt-2 truncate font-display text-[28px] leading-tight text-forest">{user.name}</p>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            {!user.emailVerifiedAt ? (
              <Link
                href={`/verify-email?email=${encodeURIComponent(user.email)}`}
                className="mt-4 inline-block rounded-full bg-accent/20 px-3 py-1.5 text-[11px] font-semibold text-forest"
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
