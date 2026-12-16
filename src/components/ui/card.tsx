import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("surface-card", className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("border-b border-border px-5 py-4 sm:px-6", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("font-display text-lg text-forest", className)} {...props} />;
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 py-4 sm:px-6", className)} {...props} />;
}

type BadgeTone = "neutral" | "forest" | "clay" | "gold" | "success" | "warning" | "error";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-stone/10 text-muted-foreground",
  forest: "bg-forest/10 text-forest",
  clay: "bg-primary/8 text-primary",
  gold: "bg-accent/20 text-primary-700",
  success: "bg-success/12 text-success",
  warning: "bg-warning/15 text-warning",
  error: "bg-error/12 text-error",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold tracking-wide",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function Alert({
  tone = "error",
  title,
  children,
}: {
  tone?: "error" | "success" | "info" | "warning";
  title?: string;
  children?: React.ReactNode;
}) {
  const styles = {
    error: "border-error/30 bg-error/5 text-error",
    success: "border-success/30 bg-success/5 text-success",
    info: "border-border bg-forest/5 text-forest",
    warning: "border-warning/40 bg-warning/10 text-warning",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-2xl border px-4 py-3.5 text-sm", styles)}>
      {title ? <p className="mb-0.5 font-semibold">{title}</p> : null}
      {children ? <div className="text-[13px] leading-relaxed opacity-90">{children}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[1.5rem] border border-dashed border-border bg-surface px-6 py-14 text-center shadow-soft">
      {icon ? <div className="mb-3 text-primary/70">{icon}</div> : null}
      <p className="font-display text-[30px] text-forest">{title}</p>
      {description ? <p className="mt-2 max-w-md text-sm leading-7 text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "forest",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "forest" | "clay" | "gold";
}) {
  const accent = { forest: "text-forest", clay: "text-primary", gold: "text-secondary-600" }[tone];
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <p className="eyebrow">{label}</p>
      <p className={cn("mt-2 font-display text-2xl leading-none sm:text-[28px]", accent)}>{value}</p>
      {hint ? <p className="mt-2 text-[13px] leading-5 text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
