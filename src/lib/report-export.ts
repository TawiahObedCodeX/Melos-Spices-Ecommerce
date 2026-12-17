import type { ReportBundle } from "@/lib/reports/types";

/**
 * CSV and Excel exports are generated from the exact same section rows as the
 * report charts. Keeping one row builder prevents column drift between formats.
 */

export type FormattedNumber = {
  value: number;
  format: "money" | "integer" | "percent";
};

export type ReportCell = string | number | FormattedNumber;

export interface ReportExportSection {
  title: string;
  headers: string[];
  rows: ReportCell[][];
}

export interface ReportExportOptions {
  title: string;
  rangeLabel: string;
  generatedAt: string;
  sections: ReportExportSection[];
}

export const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function moneyCell(value: number): FormattedNumber {
  return { value, format: "money" };
}

export function countCell(value: number): FormattedNumber {
  return { value, format: "integer" };
}

export function percentCell(value: number): FormattedNumber {
  return { value, format: "percent" };
}

function isFormatted(cell: ReportCell): cell is FormattedNumber {
  return typeof cell === "object" && cell !== null;
}

export function buildReportSections(bundle: ReportBundle): ReportExportSection[] {
  const { analytics, extras } = bundle;
  const { revenue, orders, averageOrderValue } = analytics.kpis;
  const repeatRate =
    extras.buyingCustomers > 0
      ? (extras.repeatBuyers / extras.buyingCustomers) * 100
      : 0;

  return [
    {
      title: "Summary",
      headers: ["Metric", "Value"],
      rows: [
        ["Report period", analytics.range.label],
        ["Start date (UTC)", analytics.range.from.slice(0, 10)],
        ["End date (exclusive, UTC)", analytics.range.to.slice(0, 10)],
        ["Revenue (selected range)", moneyCell(revenue.value)],
        ["Revenue (previous period)", moneyCell(revenue.previous)],
        ["Revenue change", revenue.change === null ? "No comparison" : percentCell(revenue.change)],
        ["Paid orders (selected range)", countCell(orders.value)],
        ["Paid orders (previous period)", countCell(orders.previous)],
        ["Average order value", moneyCell(averageOrderValue.value)],
        ["Units sold (selected range)", countCell(analytics.kpis.productsSold.value)],
        ["Buying customers (selected range)", countCell(extras.buyingCustomers)],
        ["Repeat buyers (selected range)", percentCell(repeatRate)],
        ["Repeat buyer count", countCell(extras.repeatBuyers)],
        ["New customers (selected range)", countCell(extras.newCustomers)],
        ["Refunded in range (completed)", moneyCell(extras.refundedAmount)],
        ["Refund count in range (completed)", countCell(extras.refundCount)],
        ["All-time revenue (paid)", moneyCell(extras.allTimeRevenue)],
        ["All-time paid orders", countCell(extras.allTimeOrders)],
        ["All-time discounts given", moneyCell(extras.discounts)],
        ["All-time shipping collected", moneyCell(extras.shipping)],
      ],
    },
    {
      title: "Revenue over time (paid orders)",
      headers: [
        "Period start (UTC)",
        "Label",
        "Revenue (GHS)",
        "Previous revenue (GHS)",
        "Paid orders",
        "Previous paid orders",
        "Average order value (GHS)",
      ],
      rows: analytics.salesSeries.map((point) => {
        const dayOrders = point.orders ?? extras.dailyOrders[point.bucket] ?? 0;
        return [
          point.bucket.slice(0, 10),
          point.tooltipLabel,
          moneyCell(point.current),
          moneyCell(point.previous),
          countCell(dayOrders),
          countCell(point.previousOrders ?? 0),
          moneyCell(dayOrders > 0 ? point.current / dayOrders : 0),
        ];
      }),
    },
    {
      title: "Top products by revenue",
      headers: ["Rank", "Product", "Units sold", "Revenue (GHS)"],
      rows: analytics.products.map((product, index) => [
        countCell(index + 1),
        product.name,
        countCell(product.units),
        moneyCell(product.revenue),
      ]),
    },
    {
      title: "Orders by status (all orders in range)",
      headers: ["Status", "Orders", "Share (%)"],
      rows: analytics.orderStatuses.map((row) => [
        row.label,
        countCell(row.count),
        percentCell(row.share),
      ]),
    },
    {
      title: "Revenue by category (paid orders)",
      headers: ["Category", "Revenue (GHS)", "Units sold", "Share (%)"],
      rows: analytics.categories.map((row) => [
        row.name,
        moneyCell(row.revenue),
        countCell(row.units),
        percentCell(row.share),
      ]),
    },
    {
      title: "Inventory health (current snapshot)",
      headers: ["Metric", "Value"],
      rows: [
        ["In-stock variants", countCell(analytics.inventory.inStock)],
        ["Low-stock variants", countCell(analytics.inventory.lowStock)],
        ["Out-of-stock variants", countCell(analytics.inventory.outOfStock)],
        ["Tracked units", countCell(analytics.inventory.trackedUnits)],
        ["At-risk stock value (GHS)", moneyCell(analytics.inventory.lowStockValue)],
      ],
    },
  ];
}

function csvValue(cell: ReportCell): string {
  if (isFormatted(cell)) {
    const value = Number.isFinite(cell.value) ? cell.value : 0;
    if (cell.format === "integer") return String(Math.round(value));
    if (cell.format === "percent") return value.toFixed(1);
    return value.toFixed(2);
  }
  if (typeof cell === "number") return Number.isFinite(cell) ? String(cell) : "";
  return cell ?? "";
}

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function buildReportCsv(options: ReportExportOptions): string {
  const lines: ReportCell[][] = [
    [options.title],
    [`Period: ${options.rangeLabel}`],
    [`Generated: ${options.generatedAt}`],
    [],
  ];

  for (const section of options.sections) {
    if (lines.length > 4) lines.push([]);
    lines.push([section.title]);
    lines.push(section.headers);
    if (section.rows.length === 0) lines.push(["No data for this period."]);
    else lines.push(...section.rows);
  }

  const csv = lines
    .map((row) => row.map((cell) => escapeCsv(csvValue(cell))).join(","))
    .join("\r\n");
  return `\uFEFF${csv}\r\n`;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/\r/g, "&#13;")
    .replace(/\n/g, "&#10;");
}

function columnName(index: number): string {
  let value = index + 1;
  let name = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

const STYLE = {
  text: 0,
  title: 1,
  muted: 2,
  section: 3,
  header: 4,
  money: 5,
  integer: 6,
  percent: 7,
} as const;

interface SheetCell {
  value: string | number;
  style: number;
}

function sheetCell(cell: ReportCell): SheetCell {
  if (isFormatted(cell)) {
    const style =
      cell.format === "money"
        ? STYLE.money
        : cell.format === "percent"
          ? STYLE.percent
          : STYLE.integer;
    const value = Number.isFinite(cell.value) ? cell.value : 0;
    return { value, style };
  }
  if (typeof cell === "number") {
    return { value: Number.isFinite(cell) ? cell : 0, style: STYLE.integer };
  }
  return { value: cell ?? "", style: STYLE.text };
}

function buildSheetRows(options: ReportExportOptions): SheetCell[][] {
  const rows: SheetCell[][] = [
    [{ value: options.title, style: STYLE.title }],
    [{ value: `Period: ${options.rangeLabel}`, style: STYLE.muted }],
    [{ value: `Generated: ${options.generatedAt}`, style: STYLE.muted }],
    [],
  ];

  for (const section of options.sections) {
    rows.push([{ value: section.title, style: STYLE.section }]);
    rows.push(section.headers.map((header) => ({ value: header, style: STYLE.header })));
    if (section.rows.length === 0) {
      rows.push([{ value: "No data for this period.", style: STYLE.text }]);
    } else {
      rows.push(...section.rows.map((row) => row.map(sheetCell)));
    }
    rows.push([]);
  }

  return rows;
}

function buildSheetXml(options: ReportExportOptions): string {
  const rows = buildSheetRows(options);
  const columnCount = rows.reduce(
    (max, row) => Math.max(max, row.length),
    1,
  );
  const widths = Array.from({ length: columnCount }, (_, index) => {
    const longest = rows.reduce((max, row) => {
      const cell = row[index];
      if (!cell) return max;
      return Math.max(max, String(cell.value).length + 2);
    }, 10);
    return Math.min(54, Math.max(12, longest));
  });

  const colsXml = widths
    .map(
      (width, index) =>
        `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
    )
    .join("");

  const sheetData = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((cell, columnIndex) => {
          const reference = `${columnName(columnIndex)}${rowIndex + 1}`;
          if (typeof cell.value === "number") {
            return `<c r="${reference}" s="${cell.style}"><v>${cell.value}</v></c>`;
          }
          return `<c r="${reference}" s="${cell.style}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(cell.value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetFormatPr defaultRowHeight="15"/><cols>${colsXml}</cols><sheetData>${sheetData}</sheetData></worksheet>`;
}

function buildStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="3">
    <numFmt numFmtId="164" formatCode="&quot;GHS&quot; #,##0.00"/>
    <numFmt numFmtId="165" formatCode="#,##0"/>
    <numFmt numFmtId="166" formatCode="0.0&quot;%&quot;"/>
  </numFmts>
  <fonts count="5">
    <font><sz val="11"/><color rgb="FF302019"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="14"/><color rgb="FF302019"/><name val="Georgia"/><family val="1"/></font>
    <font><i/><sz val="10"/><color rgb="FF765D4C"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="12"/><color rgb="FF801B1B"/><name val="Georgia"/><family val="1"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFA92525"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left/><right/><top/><bottom style="thin"><color rgb="FFE8DCC8"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="8">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="4" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function crc32(bytes: Uint8Array): number {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let value = n;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[n] = value >>> 0;
  }

  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = table[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function le16(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >>> 8) & 0xff]);
}

function le32(value: number): Uint8Array {
  return new Uint8Array([
    value & 0xff,
    (value >>> 8) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 24) & 0xff,
  ]);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function zipFiles(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const name = encoder.encode(file.name);
    const checksum = crc32(file.data);
    const local = new Uint8Array(30 + name.length + file.data.length);
    local.set(le32(0x04034b50), 0);
    local.set(le16(20), 4);
    local.set(le16(0), 6);
    local.set(le16(0), 8);
    local.set(le16(0), 10);
    local.set(le16(0x0021), 12);
    local.set(le32(checksum), 14);
    local.set(le32(file.data.length), 18);
    local.set(le32(file.data.length), 22);
    local.set(le16(name.length), 26);
    local.set(le16(0), 28);
    local.set(name, 30);
    local.set(file.data, 30 + name.length);

    const central = new Uint8Array(46 + name.length);
    central.set(le32(0x02014b50), 0);
    central.set(le16(20), 4);
    central.set(le16(20), 6);
    central.set(le16(0), 8);
    central.set(le16(0), 10);
    central.set(le16(0), 12);
    central.set(le16(0x0021), 14);
    central.set(le32(checksum), 16);
    central.set(le32(file.data.length), 20);
    central.set(le32(file.data.length), 24);
    central.set(le16(name.length), 28);
    central.set(le16(0), 30);
    central.set(le16(0), 32);
    central.set(le16(0), 34);
    central.set(le16(0), 36);
    central.set(le32(0), 38);
    central.set(le32(offset), 42);
    central.set(name, 46);

    localParts.push(local);
    centralParts.push(central);
    offset += local.length;
  }

  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const end = new Uint8Array(22);
  end.set(le32(0x06054b50), 0);
  end.set(le16(0), 4);
  end.set(le16(0), 6);
  end.set(le16(files.length), 8);
  end.set(le16(files.length), 10);
  end.set(le32(centralSize), 12);
  end.set(le32(offset), 16);
  end.set(le16(0), 20);

  return concat([...localParts, ...centralParts, end]);
}

export function buildReportXlsx(options: ReportExportOptions): Blob {
  const encoder = new TextEncoder();
  const files = [
    {
      name: "[Content_Types].xml",
      data: encoder.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
      ),
    },
    {
      name: "_rels/.rels",
      data: encoder.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      ),
    },
    {
      name: "xl/workbook.xml",
      data: encoder.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: encoder.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
      ),
    },
    { name: "xl/styles.xml", data: encoder.encode(buildStylesXml()) },
    { name: "xl/worksheets/sheet1.xml", data: encoder.encode(buildSheetXml(options)) },
  ];

  const bytes = zipFiles(files);
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: XLSX_MIME });
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
