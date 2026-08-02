"use server";

import { revalidatePath } from "next/cache";
import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getSession } from "@/lib/session";
import { isAdmin } from "@/lib/authz";
import {
  UNAUTHORIZED,
  type ActionResult,
  type ActionResultWith,
} from "@/lib/actions";

/**
 * The member list behind /admin. Better Auth's client `listUsers` can't carry
 * `sharesCosts` — the column isn't part of its schema — so the list is read
 * through Drizzle like the rest of the app. Everything else (create, role, ban,
 * password) still goes through Better Auth.
 */
export type ManagedMember = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: boolean | null;
  sharesCosts: boolean;
  createdAt: Date;
};

/** Returns an error message if the caller isn't an admin, else null. */
async function adminGuard(): Promise<string | null> {
  const session = await getSession();
  if (!session) return UNAUTHORIZED;
  if (!isAdmin(session.user.role)) return "Réservé à l’administrateur";
  return null;
}

export async function listMembers(): Promise<
  ActionResultWith<{ members: ManagedMember[] }>
> {
  const err = await adminGuard();
  if (err) return { ok: false, error: err };

  const members = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      sharesCosts: user.sharesCosts,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(desc(user.createdAt));

  return { ok: true, members };
}

export async function setSharesCosts(
  userId: string,
  sharesCosts: boolean,
): Promise<ActionResult> {
  const err = await adminGuard();
  if (err) return { ok: false, error: err };

  if (!sharesCosts) {
    // Refuse to clear the last propriétaire. `computeBalances` has a fallback
    // for a zero-shareholder group so the zero-sum invariant can't break, but
    // that state is nonsense for the household and must not be reachable here.
    const [other] = await db
      .select({ id: user.id })
      .from(user)
      .where(and(eq(user.sharesCosts, true), ne(user.id, userId)))
      .limit(1);
    if (!other) {
      return { ok: false, error: "Il faut au moins un propriétaire." };
    }
  }

  await db.update(user).set({ sharesCosts }).where(eq(user.id, userId));

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  return { ok: true };
}
