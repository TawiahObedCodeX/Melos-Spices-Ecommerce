import { Alert } from "@/components/ui/card";

export function AdminNotice({ saved, error }: { saved?: string; error?: string }) {
  if (!saved && !error) return null;
  return (
    <div className="mb-4 space-y-2">
      {saved ? <Alert tone="success">{saved}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  );
}

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{eyebrow}</p>
        <h1 className="mt-2 font-display text-[34px] leading-tight text-forest sm:text-[40px]">{title}</h1>
        {description ? <p className="mt-2 max-w-3xl text-[14px] leading-7 text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
