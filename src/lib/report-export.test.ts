import { describe, expect, it } from "vitest";
import {
  XLSX_MIME,
  buildReportCsv,
  buildReportSections,
  buildReportXlsx,
  moneyCell,
  type ReportExportOptions,
} from "./report-export";
import type { ReportBundle } from "./reports/types";

const BUNDLE: ReportBundle = {
  analytics: {
    generatedAt: "2026-12-15T12:00:00.000Z",
    range: {
      preset: "last7",
      from: "2026-12-09T00:00:00.000Z",
      to: "2026-12-15T12:00:00.000Z",
      previousFrom: "2026-12-02T00:00:00.000Z",
      previousTo: "2026-12-09T00:00:00.000Z",
      bucket: "day",
      days: 7,
      label: "9 Dec – 15 Dec 2026",
      shortLabel: "7D",
      comparisonLabel: "2 Dec – 9 Dec 2026",
      isPartial: true,
    },
    kpis: {
      revenue: { value: 100.5, previous: 80, change: 25.6 },
      orders: { value: 2, previous: 1, change: 100 },
      productsSold: { value: 3, previous: 2, change: 50 },
      averageOrderValue: { value: 50.25, previous: 80, change: -37.2 },
    },
    salesSeries: [
      {
        bucket: "2026-12-09T00:00:00.000Z",
        label: "9 Dec",
        tooltipLabel: "9 Dec 2026",
        current: 50.25,
        previous: 40,
        orders: 1,
        previousOrders: 1,
      },
      {
        bucket: "2026-12-10T00:00:00.000Z",
        label: "10 Dec",
        tooltipLabel: "10 Dec 2026",
        current: 50.25,
        previous: 40,
        orders: 1,
        previousOrders: 0,
      },
    ],
    salesTotalCurrent: 100.5,
    salesTotalPrevious: 80,
    products: [{ key: "id:1", name: "Smoked Chilli, Ground", units: 3, revenue: 100.5 }],
    productSort: "revenue",
    productDirection: "top",
    orderStatuses: [{ status: "DELIVERED", label: "Delivered", count: 2, share: 100 }],
    orderTotal: 2,
    categories: [{ name: "Chilli", units: 3, revenue: 100.5, share: 100 }],
    categoryTotal: 100.5,
    inventory: { inStock: 10, lowStock: 2, outOfStock: 1, trackedUnits: 120, lowStockValue: 340 },
  },
  extras: {
    dailyOrders: {
      "2026-12-09T00:00:00.000Z": 1,
      "2026-12-10T00:00:00.000Z": 1,
    },
    newCustomers: 1,
    repeatBuyers: 1,
    buyingCustomers: 2,
    refundedAmount: 0,
    refundCount: 0,
    allTimeRevenue: 100.5,
    allTimeOrders: 2,
    discounts: 0,
    shipping: 10,
  },
};

function options(): ReportExportOptions {
  return {
    title: "Melo's Spices — Sales Report",
    rangeLabel: BUNDLE.analytics.range.label,
    generatedAt: BUNDLE.analytics.generatedAt,
    sections: buildReportSections(BUNDLE),
  };
}

describe("report exports", () => {
  it("builds the same ordered sections used by the report charts", () => {
    const sections = buildReportSections(BUNDLE);

    expect(sections.map((section) => section.title)).toEqual([
      "Summary",
      "Revenue over time (paid orders)",
      "Top products by revenue",
      "Orders by status (all orders in range)",
      "Revenue by category (paid orders)",
      "Inventory health (current snapshot)",
    ]);
    expect(sections[1]?.headers).toEqual([
      "Period start (UTC)",
      "Label",
      "Revenue (GHS)",
      "Previous revenue (GHS)",
      "Paid orders",
      "Previous paid orders",
      "Average order value (GHS)",
    ]);
    expect(sections[1]?.rows[0]).toEqual([
      "2026-12-09",
      "9 Dec 2026",
      moneyCell(50.25),
      moneyCell(40),
      { value: 1, format: "integer" },
      { value: 1, format: "integer" },
      moneyCell(50.25),
    ]);
    expect(sections[2]?.rows[0]?.[1]).toBe("Smoked Chilli, Ground");
  });

  it("escapes CSV cells and keeps one column order per section", () => {
    const csv = buildReportCsv(options());
    const lines = csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");

    expect(lines[0]).toBe("Melo's Spices — Sales Report");
    expect(lines[1]).toBe("Period: 9 Dec – 15 Dec 2026");
    const dailyHeading = lines.indexOf("Revenue over time (paid orders)");
    expect(lines[dailyHeading + 1]).toBe(
      "Period start (UTC),Label,Revenue (GHS),Previous revenue (GHS),Paid orders,Previous paid orders,Average order value (GHS)",
    );
    expect(lines[dailyHeading + 2]).toBe("2026-12-09,9 Dec 2026,50.25,40.00,1,1,50.25");
    expect(lines).toContain('1,"Smoked Chilli, Ground",3,100.50');
    expect(lines).toContain("Delivered,2,100.0");
  });

  it("produces a readable xlsx workbook with matching sheet rows", async () => {
    const blob = buildReportXlsx(options());
    expect(blob.type).toBe(XLSX_MIME);

    const bytes = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
    expect(view.getUint16(bytes.length - 22 + 10, true)).toBe(6);

    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("[Content_Types].xml");
    expect(text).toContain("xl/worksheets/sheet1.xml");
    expect(text).toContain("Revenue (GHS)");
    expect(text).toContain("<v>50.25</v>");
    expect(text).toContain("<v>40</v>");
    expect(text).toContain("Smoked Chilli, Ground");
  });
});
