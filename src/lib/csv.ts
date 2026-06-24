/**
 * Minimal CSV builder tuned for French Excel:
 *  - `;` field separator (FR locale default),
 *  - leading UTF-8 BOM so accents render correctly,
 *  - RFC-4180 quoting, CRLF line endings.
 */
const BOM = "﻿";

function escapeField(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return BOM + rows.map((r) => r.map(escapeField).join(";")).join("\r\n");
}

/** Integer cents → "1234,50" (comma decimal for FR Excel). */
export function centsToCsvAmount(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

/** ISO "yyyy-mm-dd" → "dd/mm/yyyy" (parses as a date in FR Excel). */
export function isoToFrDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}
