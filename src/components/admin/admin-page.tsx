import { Alert } from "@/components/ui/card";

export function AdminNotice({ saved, error }: { saved?: string; error?: string }) {
  if (!saved && !error) return null;
  return (
    <div className="mb-5 space-y-2">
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
    <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
        <h1 className="mt-2 font-display text-[30px] leading-tight tracking-[-0.01em] text-forest sm:text-[36px]">{title}</h1>
        {description ? <p className="mt-2 max-w-3xl text-[14px] leading-7 text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
