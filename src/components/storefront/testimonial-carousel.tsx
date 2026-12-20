"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";

export interface TestimonialItem {
  id: string;
  name: string;
  rating: number;
  body: string;
  productName: string;
  productSlug: string;
  productImage: string | null;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function TestimonialCarousel({ items }: { items: TestimonialItem[] }) {
  const [index, setIndex] = useState(0);
  const touchStart = useRef<number | null>(null);
  const total = items.length;

  if (total === 0) return null;

  function go(direction: number) {
    setIndex((current) => (current + direction + total) % total);
  }

  const active = items[index] ?? items[0];
  if (!active) return null;

  return (
    <div className="mt-8">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-border bg-sand text-primary">
        <Quote className="h-7 w-7" aria-hidden="true" />
      </div>

      <div
        className="mt-6 touch-pan-y"
        onTouchStart={(event) => {
          touchStart.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (touchStart.current === null) return;
          const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
          touchStart.current = null;
          if (Math.abs(delta) < 40) return;
          go(delta < 0 ? 1 : -1);
        }}
        aria-live="polite"
      >
        <div key={active.id} className="animate-fade-in">
          <div className="flex items-center justify-center gap-0.5" aria-label={`Rated ${active.rating} out of 5`}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={
                  star <= Math.round(active.rating)
                    ? "h-4.5 w-4.5 fill-accent text-accent"
                    : "h-4.5 w-4.5 fill-line text-line"
                }
                aria-hidden="true"
              />
            ))}
          </div>
          <blockquote className="mx-auto mt-7 max-w-3xl font-display text-[28px] leading-[1.35] text-forest sm:text-[38px]">
            “{active.body}”
          </blockquote>

          <div className="mt-7 flex flex-col items-center gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-forest text-[12px] font-semibold tracking-wide text-white">
                {initials(active.name)}
              </span>
              <span className="text-left">
                <span className="block text-sm font-semibold text-forest">{active.name}</span>
                <span className="block text-[11px] text-muted-foreground">
                  On{" "}
                  <a
                    href={`/product/${active.productSlug}`}
                    className="underline-offset-2 hover:text-primary hover:underline"
                  >
                    {active.productName}
                  </a>
                </span>
              </span>
              {active.productImage ? (
                <span className="relative ml-1 h-11 w-11 overflow-hidden rounded-full border border-border bg-sand">
                  <Image src={active.productImage} alt={`${active.productName} product`} width={44} height={44} className="h-11 w-11 rounded-full object-cover" />
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={total <= 1}
          aria-label="Previous testimonial"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-forest transition-colors hover:border-primary hover:bg-primary hover:text-cream disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {total > 1 ? (
          <div className="flex items-center gap-1.5">
            {items.map((item, dotIndex) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(dotIndex)}
                aria-label={`Go to testimonial ${dotIndex + 1}`}
                aria-current={dotIndex === index ? "true" : undefined}
                className={
                  dotIndex === index
                    ? "h-1.5 w-6 rounded-full bg-primary"
                    : "h-1.5 w-1.5 rounded-full bg-line transition-colors hover:bg-primary/40"
                }
              />
            ))}
          </div>
        ) : (
          <span className="h-1.5 w-6 rounded-full bg-primary" aria-hidden="true" />
        )}

        <button
          type="button"
          onClick={() => go(1)}
          disabled={total <= 1}
          aria-label="Next testimonial"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-forest transition-colors hover:border-primary hover:bg-primary hover:text-cream disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
