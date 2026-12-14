import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumbs({ items }: { items: Array<{ label: string; href?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-stone">
      <Link href="/" className="inline-flex min-h-8 items-center hover:text-clay">
        Home
      </Link>
      {items.map((item) => (
        <span key={`${item.label}-${item.href ?? ""}`} className="flex items-center gap-1">
          <ChevronRight className="h-3 w-3 text-stone/50" />
          {item.href ? (
            <Link href={item.href} className="inline-flex min-h-8 items-center hover:text-clay">
              {item.label}
            </Link>
          ) : (
            <span className="text-ink">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
