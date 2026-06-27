/**
 * Booking date logic. Pure, no I/O — unit tested.
 *
 * Nights model: a booking covers the half-open interval [startDate, endDate).
 * The departure day is therefore free for a new arrival (same-day turnover), and
 * two bookings conflict only if they share at least one night.
 *
 * Dates are ISO "yyyy-mm-dd" strings, which compare lexicographically the same
 * as chronologically — so plain string comparison is used (no timezone pitfalls).
 */

export type DateRange = { startDate: string; endDate: string };

/** Number of nights between two ISO dates (timezone-safe). */
export function nights(startDate: string, endDate: string): number {
  const [ys, ms, ds] = startDate.split("-").map(Number);
  const [ye, me, de] = endDate.split("-").map(Number);
  return Math.round(
    (Date.UTC(ye, me - 1, de) - Date.UTC(ys, ms - 1, ds)) / 86_400_000,
  );
}

/** True if two half-open date ranges share at least one night. */
export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Existing bookings that conflict with a candidate range (excluding one id). */
export function findConflicts<T extends DateRange & { id: string }>(
  candidate: DateRange,
  existing: T[],
  excludeId?: string,
): T[] {
  return existing.filter(
    (b) =>
      b.id !== excludeId &&
      rangesOverlap(
        candidate.startDate,
        candidate.endDate,
        b.startDate,
        b.endDate,
      ),
  );
}
