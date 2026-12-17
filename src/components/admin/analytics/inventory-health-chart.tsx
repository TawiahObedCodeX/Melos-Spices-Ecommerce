"use client";

import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { formatCurrency, formatNumber } from "@/lib/analytics/format";
import type { InventoryHealth } from "@/lib/analytics/types";
import { ChartCard, ChartEmpty } from "./chart-card";
import { TooltipCard, TooltipFooter, TooltipRow, TooltipTitle } from "./chart-tooltip";
import { useChartScale } from "./use-chart-scale";
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";

interface Row { name: string; value: number; color: string; key: string; href: string }

function InvTooltip({ active, payload }: TooltipContentProps) {
  const row = payload?.[0]?.payload as Row | undefined;
  if (!active || !row) return null;
  return (
    <TooltipCard>
      <TooltipTitle>{row.name}</TooltipTitle>
      <TooltipRow color={row.color} label="Variants" value={formatNumber(row.value)} />
      <TooltipFooter>Click through to inventory for the full list.</TooltipFooter>
    </TooltipCard>
  );
}

export function InventoryHealthChart({ inventory }: { inventory: InventoryHealth }) {
  const reduceMotion = usePrefersReducedMotion();
  const { desktop, wide } = useChartScale();
  const rows: Row[] = [
    { name: "In stock", value: inventory.inStock, color: "#5E7A5A", key: "in", href: "/admin/inventory" },
    { name: "Low stock", value: inventory.lowStock, color: "#D6A34A", key: "low", href: "/admin/inventory?status=LOW" },
    { name: "Out of stock", value: inventory.outOfStock, color: "#B45A4A", key: "out", href: "/admin/inventory?status=OUT" },
  ];
  const total = inventory.inStock + inventory.lowStock + inventory.outOfStock;
  const isEmpty = total === 0;
  const summary = `Inventory health: ${inventory.inStock} in stock, ${inventory.lowStock} low stock, ${inventory.outOfStock} out of stock. Tracked units ${inventory.trackedUnits}. Low/out-of-threshold stock value ${formatCurrency(inventory.lowStockValue)}.`;

  return (
    <ChartCard
      title="Inventory health"
      description="Current stock status across active product variants (live inventory, not sales-inferred)."
      summary={summary}
      action={<Link href="/admin/inventory" className="text-[12px] font-semibold text-primary hover:underline">Open inventory</Link>}
      footer={
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
          <span>Tracked units: <strong className="tabular-nums text-forest">{formatNumber(inventory.trackedUnits)}</strong></span>
          <span>At-risk stock value: <strong className="tabular-nums text-forest">{formatCurrency(inventory.lowStockValue)}</strong></span>
        </div>
      }
    >
      {isEmpty ? (
        <div className="h-[260px]"><ChartEmpty title="No inventory tracked yet" description="Inventory records will appear here once product variants have stock tracking." /></div>
      ) : (
        <div className="space-y-4">
          <div className="h-[220px] w-full min-w-0 sm:h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 20, left: 0, bottom: 0 }} accessibilityLayer>
                <CartesianGrid stroke="#ECE7DF" strokeDasharray="3 5" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: wide ? 13 : desktop ? 12 : 11, fill: "#6F6A63" }} tickLine={false} axisLine={{ stroke: "#E7E1D8" }} />
                <YAxis type="category" dataKey="name" width={wide ? 96 : desktop ? 88 : 78} tick={{ fontSize: wide ? 13 : desktop ? 12 : 11, fill: "#4E4A45" }} tickLine={false} axisLine={false} />
                <Tooltip content={InvTooltip} cursor={{ fill: "rgba(185,74,50,0.04)" }} wrapperStyle={{ outline: "none", zIndex: 20 }} />
                <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={wide ? 28 : 24} isAnimationActive={!reduceMotion} animationDuration={450}>
                  {rows.map((r) => <Cell key={r.key} fill={r.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="grid gap-2 sm:grid-cols-3">
            {rows.map((r) => (
              <li key={r.key}>
                <Link href={r.href} className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3 py-2.5 transition-colors hover:border-primary/25 hover:bg-white">
                  <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />
                    {r.name}
                  </span>
                  <span className="font-semibold tabular-nums text-forest">{formatNumber(r.value)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}
