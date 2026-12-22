"use client";

import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";

export function ErrorContent({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container flex max-w-2xl flex-col items-center py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-error/10 text-error">
        <Image src="/images/melos/ginger-garlic-mix.png" alt="" width={96} height={96} className="h-24 w-24 rounded-2xl object-cover" />
      </span>
      <p className="mt-6 eyebrow">Something went wrong</p>
      <h1 className="mt-2 font-display text-[34px] leading-tight text-forest sm:text-[42px]">
        We hit a snag loading this page.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
        No payment was taken by this error. Try again, or head back to the shop. If it keeps happening,
        contact support with the reference below.
      </p>
      {error.digest ? (
        <p className="mt-3 rounded-full bg-background px-3 py-1 font-mono text-[11px] text-muted-foreground">
          Reference: {error.digest}
        </p>
      ) : null}
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-full border border-forest/25 px-6 py-3 text-sm font-semibold text-forest hover:bg-primary/5"
        >
          Back home
        </Link>
      </div>
    </div>
  );
}
