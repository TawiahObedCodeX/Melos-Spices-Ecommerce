import Link from "next/link";
import Image from "next/image";

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="container py-10 lg:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-line bg-surface shadow-soft lg:grid-cols-[1.05fr_1fr]">
        <div className="relative hidden min-h-[520px] overflow-hidden bg-forest lg:block">
          <Image
            src="/images/story-cinnamon.jpg"
            alt="Cinnamon quills in the Melo's Spices kitchen"
            fill
            sizes="50vw"
            className="object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-linear-to-t from-forest via-forest/35 to-transparent" />
          <div className="relative z-10 flex h-full flex-col justify-between p-8 text-cream">
            <Link href="/" className="inline-flex flex-col leading-none">
              <span className="font-display text-[26px] tracking-tight">Melo&apos;s</span>
              <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.42em] text-cream/60">
                Spices
              </span>
            </Link>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">
                The Accra spice house
              </p>
              <p className="mt-3 max-w-sm font-display text-[30px] leading-tight">
                A pantry worth keeping, one jar at a time.
              </p>
              <p className="mt-3 max-w-xs text-sm leading-6 text-cream/65">
                Single-origin spices, small-batch blends and a shop assistant that knows the live
                catalogue.
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-9 sm:px-10 sm:py-12">
          <div className="lg:hidden">
            <Link href="/" className="inline-flex flex-col leading-none">
              <span className="font-display text-2xl text-forest">Melo&apos;s</span>
              <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.4em] text-stone">
                Spices
              </span>
            </Link>
          </div>
          <h1 className="mt-6 font-display text-[30px] leading-tight text-forest lg:mt-0">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-stone">{description}</p>
          <div className="mt-7">{children}</div>
          {footer ? <div className="mt-6 border-t border-line pt-5 text-sm text-stone">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
