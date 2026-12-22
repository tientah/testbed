/** Định dạng hiển thị. Hàm thuần. */

const TIME_ZONE = "Asia/Ho_Chi_Minh";

const vndFormatter = new Intl.NumberFormat("vi-VN");

/** 19990000 → "19.990.000₫" */
export function formatVND(amount: number): string {
  return `${vndFormatter.format(Math.round(amount))}₫`;
}

/** 19990000 → "19,99tr" ; 950000 → "950k" — dùng cho thẻ số liệu, biểu đồ */
export function formatVNDCompact(amount: number): string {
  const abs = Math.abs(amount);
  const trim = (n: number) => n.toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
  if (abs >= 1_000_000_000) return `${trim(amount / 1_000_000_000)}tỷ`;
  if (abs >= 1_000_000) return `${trim(amount / 1_000_000)}tr`;
  if (abs >= 1_000) return `${trim(amount / 1_000)}k`;
  return String(amount);
}

/** % giảm giá, làm tròn: (19.990.000, 22.990.000) → 13 */
export function discountPercent(price: number, compareAtPrice?: number | null): number {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** → "10/12/2026" */
export function formatDate(date: Date | string): string {
  return dateFormatter.format(new Date(date));
}

/** → "10/12/2026 14:30" */
export function formatDateTime(date: Date | string): string {
  const parts = dateTimeFormatter.formatToParts(new Date(date));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}:${get("minute")}`;
}

const numberFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

/** Hiển thị giá trị thông số: (NUMBER, 6.1, "inch") → "6,1 inch"; (BOOLEAN, "true") → "Có" */
export function formatSpecValue(
  type: string,
  unit: string | null | undefined,
  valueText: string | null | undefined,
  valueNumber: number | null | undefined,
): string {
  if (type === "NUMBER" && valueNumber !== null && valueNumber !== undefined) {
    return unit ? `${numberFormatter.format(valueNumber)} ${unit}` : numberFormatter.format(valueNumber);
  }
  if (type === "BOOLEAN") return valueText === "true" ? "Có" : "Không";
  return valueText ?? "—";
}

/** So sánh giá trị biến thể "tự nhiên": 64GB < 128GB < 1TB, 40mm < 44mm, còn lại theo chữ */
export function compareOptionValues(a: string, b: string): number {
  const cap = (s: string) => {
    const m = s.match(/^(\d+(?:[.,]\d+)?)\s*(GB|TB|mm|inch)?$/i);
    if (!m) return null;
    const n = Number(m[1].replace(",", "."));
    return m[2]?.toUpperCase() === "TB" ? n * 1024 : n;
  };
  const ca = cap(a);
  const cb = cap(b);
  if (ca !== null && cb !== null) return ca - cb;
  return a.localeCompare(b, "vi", { numeric: true });
}
