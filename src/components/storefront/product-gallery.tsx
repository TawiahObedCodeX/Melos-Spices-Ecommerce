"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export function ProductGallery({
  images,
  productName,
}: {
  images: Array<{ id: string; url: string; alt: string }>;
  productName: string;
}) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];

  if (!current) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-[1.75rem] border border-border bg-sand font-display text-3xl text-forest/25">
        Melo&apos;s
      </div>
    );
  }

  return (
    <div>
      <div className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-[1.75rem] border border-border bg-sand shadow-soft">
        <Image
          src={current.url}
          alt={current.alt || productName}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.12]"
        />
      </div>
      {images.length > 1 ? (
        <div className="mt-3 grid grid-cols-4 gap-3">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActive(index)}
              className={cn(
                "relative aspect-square overflow-hidden rounded-xl border bg-sand transition-all",
                index === active ? "border-primary ring-2 ring-primary/15" : "border-border hover:border-primary/30",
              )}
              aria-label={`View image ${index + 1}`}
              aria-pressed={index === active}
            >
              <Image src={image.url} alt="" fill sizes="120px" className="object-cover" loading="lazy" quality={70} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
