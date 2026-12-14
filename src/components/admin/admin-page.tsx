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
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5 xl:mb-6 xl:pb-6">
      <div>
        <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-stone xl:text-[12px]">{eyebrow}</p>
        <h1 className="mt-1.5 font-display text-[28px] leading-tight text-forest sm:text-[34px] xl:text-[38px]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-6 text-stone xl:max-w-3xl xl:text-sm">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
