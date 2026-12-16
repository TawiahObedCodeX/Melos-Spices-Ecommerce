import Link from "next/link";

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
    <div className="container flex min-h-screen items-center justify-center py-10 lg:py-16">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center">
        <Link href="/" className="inline-flex flex-col self-center text-center leading-none">
          <span className="font-display text-[26px] tracking-tight text-forest">Melo&apos;s</span>
          <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.4em] text-muted-foreground">
            Spices
          </span>
        </Link>
        <div className="mt-8 text-center">
          <h1 className="font-display text-[30px] leading-tight text-forest">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        <div className="mt-8">{children}</div>
        {footer ? <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">{footer}</div> : null}
      </div>
    </div>
  );
}
