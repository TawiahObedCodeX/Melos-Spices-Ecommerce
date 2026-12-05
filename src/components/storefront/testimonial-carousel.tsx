"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Leaf, Star } from "lucide-react";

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
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cream text-forest">
        <Leaf className="h-6 w-6" aria-hidden="true" />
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
        <div key={active.id} className="animate-fade-up">
          <div className="flex items-center justify-center gap-0.5" aria-label={`Rated ${active.rating} out of 5`}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={
                  star <= Math.round(active.rating)
                    ? "h-4 w-4 fill-gold text-gold"
                    : "h-4 w-4 fill-line text-line"
                }
                aria-hidden="true"
              />
            ))}
          </div>
          <blockquote className="mx-auto mt-5 max-w-2xl font-display text-[22px] leading-relaxed text-forest sm:text-[26px]">
            “{active.body}”
          </blockquote>
          <div className="mt-6 flex flex-col items-center gap-2">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest/10 text-[12px] font-semibold text-forest">
                {initials(active.name)}
              </span>
              {active.productImage ? (
                <span className="relative h-10 w-10 overflow-hidden rounded-full border border-line bg-sand">
                  <Image src={active.productImage} alt="" fill sizes="40px" className="object-cover" />
                </span>
              ) : null}
            </div>
            <p className="text-sm font-semibold text-forest">{active.name}</p>
            <p className="text-xs text-stone">
              On{" "}
              <a href={`/product/${active.productSlug}`} className="underline-offset-2 hover:text-clay hover:underline">
                {active.productName}
              </a>
            </p>
          </div>
        </div>
      </div>

      <div className="mt-7 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={total <= 1}
          aria-label="Previous testimonial"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-forest transition-colors hover:border-forest hover:bg-forest/5 disabled:cursor-not-allowed disabled:opacity-40"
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
                    ? "h-1.5 w-5 rounded-full bg-forest"
                    : "h-1.5 w-1.5 rounded-full bg-line transition-colors hover:bg-forest/40"
                }
              />
            ))}
          </div>
        ) : (
          <span className="h-1.5 w-5 rounded-full bg-forest" aria-hidden="true" />
        )}

        <button
          type="button"
          onClick={() => go(1)}
          disabled={total <= 1}
          aria-label="Next testimonial"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-forest transition-colors hover:border-forest hover:bg-forest/5 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
