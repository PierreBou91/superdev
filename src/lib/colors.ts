/**
 * Deterministic per-member colour palette for the bookings calendar, legend and
 * list. Classes are written out in full (static) so Tailwind keeps them.
 */
export type MemberColor = {
  /** Solid dot for legends/badges. */
  dot: string;
  /** Soft badge background + text. */
  soft: string;
  /** Calendar day-cell background + text. */
  cell: string;
};

export const MEMBER_COLORS: MemberColor[] = [
  { dot: "bg-orange-500", soft: "bg-orange-500/15 text-orange-700 dark:text-orange-300", cell: "bg-orange-500/30 text-orange-950 dark:text-orange-50" },
  { dot: "bg-emerald-600", soft: "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300", cell: "bg-emerald-600/30 text-emerald-950 dark:text-emerald-50" },
  { dot: "bg-amber-500", soft: "bg-amber-500/15 text-amber-700 dark:text-amber-300", cell: "bg-amber-500/30 text-amber-950 dark:text-amber-50" },
  { dot: "bg-rose-500", soft: "bg-rose-500/15 text-rose-700 dark:text-rose-300", cell: "bg-rose-500/30 text-rose-950 dark:text-rose-50" },
  { dot: "bg-violet-500", soft: "bg-violet-500/15 text-violet-700 dark:text-violet-300", cell: "bg-violet-500/30 text-violet-950 dark:text-violet-50" },
  { dot: "bg-teal-500", soft: "bg-teal-500/15 text-teal-700 dark:text-teal-300", cell: "bg-teal-500/30 text-teal-950 dark:text-teal-50" },
  { dot: "bg-sky-500", soft: "bg-sky-500/15 text-sky-700 dark:text-sky-300", cell: "bg-sky-500/30 text-sky-950 dark:text-sky-50" },
  { dot: "bg-fuchsia-500", soft: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300", cell: "bg-fuchsia-500/30 text-fuchsia-950 dark:text-fuchsia-50" },
];

export function memberColorIndex(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % MEMBER_COLORS.length;
}

export function memberColor(id: string): MemberColor {
  return MEMBER_COLORS[memberColorIndex(id)];
}
