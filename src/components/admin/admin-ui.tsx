import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export function AdminMetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: "default" | "primary" | "gold" | "success" | "danger";
}) {
  const toneMap = {
    default: { icon: "bg-forest/6 text-forest", value: "text-forest" },
    primary: { icon: "bg-primary/10 text-primary", value: "text-primary" },
    gold: { icon: "bg-[#D6A34A]/15 text-[#9A6A1A]", value: "text-forest" },
    success: { icon: "bg-success/10 text-success", value: "text-forest" },
    danger: { icon: "bg-error/10 text-error", value: "text-error" },
  }[tone];
  return (
    <div className="group rounded-2xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(41,40,32,0.04)] transition-shadow duration-200 hover:shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        {Icon ? (
          <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", toneMap.icon)}>
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p className={cn("mt-3 font-display text-[30px] leading-none tracking-[-0.01em]", toneMap.value)}>{value}</p>
      {hint ? <p className="mt-2 text-[12px] leading-5 text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function AdminPanel({
  title,
  description,
  action,
  children,
  className,
  noPadding,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}) {
  return (
    <section className={cn("rounded-2xl border border-border bg-surface shadow-[0_1px_2px_rgba(41,40,32,0.04)]", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="font-display text-[20px] leading-tight text-forest">{title}</h2>
          {description ? <p className="mt-1 text-[12px] leading-5 text-muted-foreground">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={noPadding ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function StatusDot({ tone }: { tone: "success" | "warning" | "error" | "info" | "neutral" }) {
  const color = {
    success: "bg-success",
    warning: "bg-[#D6A34A]",
    error: "bg-error",
    info: "bg-[#5B7FA6]",
    neutral: "bg-muted-foreground/40",
  }[tone];
  return <span className={cn("inline-block h-1.5 w-1.5 rounded-full", color)} aria-hidden="true" />;
}
