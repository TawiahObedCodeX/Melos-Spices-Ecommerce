import Link from "next/link";
import Image from "next/image";

export function NotFoundContent() {
  return (
    <div className="container flex max-w-2xl flex-col items-center py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-forest/8 text-forest">
        <Image src="/images/melos/ginger-garlic-mix.png" alt="" width={96} height={96} className="h-24 w-24 rounded-2xl object-cover" />
      </span>
      <p className="mt-6 eyebrow">404 — page not found</p>
      <h1 className="mt-2 font-display text-[36px] leading-tight text-forest sm:text-[44px]">
        This shelf is empty.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
        The page you were looking for may have moved, sold out, or never existed. Try the shop, or search the
        collection from the header.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/shop" className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-cream transition-colors hover:bg-primary-700">
          Shop all spices
        </Link>
        <Link
          href="/"
          className="rounded-full border border-border px-6 py-3 text-sm font-semibold text-forest transition-colors hover:border-primary hover:text-primary"
        >
          Back home
        </Link>
      </div>
    </div>
  );
}
