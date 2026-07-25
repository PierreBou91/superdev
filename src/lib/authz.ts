/**
 * Who may mutate what. Pure predicates, no I/O — unit tested.
 *
 * These rules were previously inlined in each server action (six near-identical
 * copies, none covered by a test). They live here so they can be asserted
 * directly: the action layer can't be imported from tests because `@/db` throws
 * at import time without DATABASE_URL.
 *
 * The `user` shape is structural on purpose — it matches Better Auth's session
 * user without depending on it, which keeps this module free of server-only
 * imports.
 */

/** The two roles this app defines — see `admin()` config in `src/lib/auth.ts`. */
export type AppRole = "admin" | "member";

export function isAppRole(value: string): value is AppRole {
  return value === "admin" || value === "member";
}

export type ActingUser = { id: string; role?: string | null };

/** Roles: "admin" can manage everything; everyone else is a "member". */
export function isAdmin(role?: string | null): boolean {
  return role === "admin";
}

/**
 * Owner-or-admin rule, used by transactions and bookings: a member may only
 * touch rows attributed to them, an admin may touch any.
 */
export function canMutateOwned(ownerId: string, user: ActingUser): boolean {
  return isAdmin(user.role) || ownerId === user.id;
}

/**
 * A settlement records "A paid B back", so either party may correct it — not
 * just the one who entered it. Admins may touch any.
 */
export function canMutateSettlement(
  settlement: { fromUserId: string; toUserId: string },
  user: ActingUser,
): boolean {
  return (
    isAdmin(user.role) ||
    settlement.fromUserId === user.id ||
    settlement.toUserId === user.id
  );
}
