/**
 * Scheduling rules for recurring expenses. Pure functions, no I/O, unit tested.
 *
 * Dates are ISO "yyyy-mm-dd" strings, compared as strings and stepped with
 * integer arithmetic. No `Date` is involved except to learn what day it is in
 * Paris, so neither the container's UTC clock nor a developer's timezone can
 * shift an entry by a day.
 */

/** Months between two entries. Labels live in `t.recurring.frequencies`. */
export const INTERVAL_MONTHS = [1, 2, 3, 6, 12] as const;
export type IntervalMonths = (typeof INTERVAL_MONTHS)[number];

export type Schedule = {
  nextOn: string;
  intervalMonths: number;
  dayOfMonth: number;
  active: boolean;
};

const parisDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Today's date in Paris, where the flat and the family's bills are.
 *
 * Built from parts because the order and separators of a formatted date are
 * locale data that may change with Node. Every comparison here is between
 * strings, so a wrong shape would silently stop all posting: throw instead.
 */
export function parisToday(now: Date = new Date()): string {
  const parts = Object.fromEntries(
    parisDate.formatToParts(now).map((part) => [part.type, part.value]),
  );
  const iso = `${parts.year}-${parts.month}-${parts.day}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    throw new Error(`Unexpected date format: ${iso}`);
  }
  return iso;
}

/** The day part of an ISO date: "2027-01-05" -> 5. */
export function dayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function toISO(year: number, month: number, day: number): string {
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

/**
 * The date `months` after `iso`, on `day` or the month's last day. Taking the
 * intended day rather than the one in `iso` is what brings a rule on the 31st
 * back to the 31st after February.
 */
export function addMonths(iso: string, months: number, day: number): string {
  const [y, m] = iso.split("-").map(Number);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return toISO(year, month, Math.min(day, daysInMonth(year, month)));
}

/** The day after `iso`: the earliest date a rule may start on. */
export function dayAfter(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (d < daysInMonth(y, m)) return toISO(y, m, d + 1);
  return m < 12 ? toISO(y, m + 1, 1) : toISO(y + 1, 1, 1);
}

function following(rule: Schedule, iso: string): string {
  return addMonths(iso, rule.intervalMonths, rule.dayOfMonth);
}

/** How many scheduled dates have come, today included. Zero while paused. */
export function dueCount(rule: Schedule, today: string): number {
  if (!rule.active) return 0;
  let count = 0;
  for (let d = rule.nextOn; d <= today; d = following(rule, d)) count++;
  return count;
}

/** A due date has passed without an entry. Due today is not late yet. */
export function isLate(rule: Schedule, today: string): boolean {
  return rule.active && rule.nextOn < today;
}

/** First scheduled date after today: where a resumed or late rule restarts. */
export function nextFutureDate(rule: Schedule, today: string): string {
  let d = rule.nextOn;
  while (d <= today) d = following(rule, d);
  return d;
}

export type PostingDecision =
  | { kind: "none" }
  | { kind: "post"; dueOn: string; nextOn: string }
  | { kind: "too_many"; count: number };

/**
 * What to do with a rule today. Recurring is for the future: a single due date
 * is posted (a short outage must not lose it), but with two or more the family
 * has probably typed them by hand, so nothing is posted until someone restarts
 * the rule.
 */
export function decidePosting(rule: Schedule, today: string): PostingDecision {
  const count = dueCount(rule, today);
  if (count === 0) return { kind: "none" };
  if (count > 1) return { kind: "too_many", count };
  return {
    kind: "post",
    dueOn: rule.nextOn,
    nextOn: following(rule, rule.nextOn),
  };
}
