import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumbs({ items }: { items: Array<{ label: string; href?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[12px] text-muted-foreground">
      <Link href="/" className="inline-flex min-h-8 items-center transition-colors hover:text-primary">
        Home
      </Link>
      {items.map((item) => (
        <span key={`${item.label}-${item.href ?? ""}`} className="flex items-center gap-1">
          <ChevronRight className="h-3 w-3 text-muted-foreground/50" />
          {item.href ? (
            <Link href={item.href} className="inline-flex min-h-8 items-center transition-colors hover:text-primary">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-forest">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
