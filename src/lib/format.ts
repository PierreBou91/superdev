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
