import Link from "next/link";
import { SearchX } from "lucide-react";

export default function AdminNotFound() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-line bg-surface px-6 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-forest/8 text-forest">
        <SearchX className="h-7 w-7" />
      </span>
      <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-stone">Not found</p>
      <h1 className="mt-2 font-display text-[28px] leading-tight text-forest">That record is missing</h1>
      <p className="mt-2 max-w-md text-[13px] leading-6 text-stone">
        It may have been removed, or the link is out of date. Head back to the dashboard and pick up where you
        left off.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/admin" className="rounded-full bg-forest px-5 py-2.5 text-[13px] font-semibold text-cream">
          Admin dashboard
        </Link>
        <Link
          href="/admin/orders"
          className="rounded-full border border-forest/25 px-5 py-2.5 text-[13px] font-semibold text-forest hover:bg-forest/5"
        >
          View orders
        </Link>
      </div>
    </div>
  );
}
