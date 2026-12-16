import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  pageCount,
  basePath,
  params = {},
}: {
  page: number;
  pageCount: number;
  basePath: string;
  params?: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;

  const href = (target: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) search.set(key, value);
    }
    if (target > 1) search.set("page", String(target));
    const query = search.toString();
    return `${basePath}${query ? `?${query}` : ""}`;
  };

  const pages = Array.from({ length: pageCount }, (_, index) => index + 1).filter(
    (value) => value === 1 || value === pageCount || Math.abs(value - page) <= 1,
  );

  return (
    <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
      {page > 1 ? (
        <Link
          href={href(page - 1)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-forest transition-colors hover:border-primary/30 hover:text-primary"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Link>
      ) : null}
      {pages.map((value, index) => {
        const previous = pages[index - 1];
        const gap = previous !== undefined && value - previous > 1;
        return (
          <span key={value} className="flex items-center gap-2">
            {gap ? <span className="px-1 text-xs text-muted-foreground">…</span> : null}
            <Link
              href={href(value)}
              aria-current={value === page ? "page" : undefined}
              className={cn(
                "flex h-10 min-w-10 items-center justify-center rounded-full px-2 text-[13px] font-medium transition-colors",
                value === page
                  ? "bg-primary text-white shadow-soft"
                  : "border border-border bg-surface text-forest hover:border-primary/30 hover:text-primary",
              )}
            >
              {value}
            </Link>
          </span>
        );
      })}
      {page < pageCount ? (
        <Link
          href={href(page + 1)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-forest transition-colors hover:border-primary/30 hover:text-primary"
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      ) : null}
    </nav>
  );
}
