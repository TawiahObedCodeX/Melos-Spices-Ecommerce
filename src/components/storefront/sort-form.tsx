"use client";

import { useRouter } from "next/navigation";
import { SORT_OPTIONS } from "@/lib/constants";

export function SortForm({
  value,
  basePath,
  params,
}: {
  value: string;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const router = useRouter();

  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="hidden sm:inline">Sort</span>
      <select
        value={value}
        onChange={(event) => {
          const search = new URLSearchParams();
          for (const [key, entry] of Object.entries(params)) {
            if (entry) search.set(key, entry);
          }
          search.set("sort", event.target.value);
          search.delete("page");
          router.push(`${basePath}?${search.toString()}`);
        }}
        className="h-9 rounded-full border border-border bg-surface px-3 pr-7 text-[12px] font-medium text-forest focus:border-primary focus:outline-none"
        aria-label="Sort products"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
