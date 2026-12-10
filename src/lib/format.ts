/**
 * Money is stored everywhere as integer **cents** (EUR) to avoid float drift.
 * These helpers convert at the UI boundary only.
 */

const eur = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

/** Format integer cents as a French EUR string, e.g. 1250 -> "12,50 €". */
export function formatCents(cents: number): string {
  return eur.format(cents / 100);
}

/** Signed variant used for balances: positive shows a leading "+". */
export function formatCentsSigned(cents: number): string {
  const formatted = formatCents(Math.abs(cents));
  if (cents > 0) return `+${formatted}`;
  if (cents < 0) return `−${formatted}`;
  return formatted;
}

/** Parse a user-entered amount ("12,50" or "12.50") into integer cents. */
export function parseAmountToCents(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(parseFloat(normalized) * 100);
}

const dateFmt = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export function formatDate(date: Date | string): string {
  return dateFmt.format(typeof date === "string" ? new Date(date) : date);
}

const longDateFmt = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Format an ISO date for use in a sentence, e.g. "1er janvier 2027". */
export function formatLongISODate(iso: string): string {
  return longDateFmt.format(parseISODate(iso)).replace(/^1 /, "1er ");
}

/** Parse an ISO "yyyy-mm-dd" string into a local Date (no timezone shift). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Format a local Date back to ISO "yyyy-mm-dd". */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Format an ISO date string in French short form, timezone-safe. */
export function formatISODate(iso: string): string {
  return dateFmt.format(parseISODate(iso));
}
