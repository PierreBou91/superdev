"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { category } from "@/db/schema";
import { getSession } from "@/lib/session";

type ActionResult = { ok: true } | { ok: false; error: string };

/** Returns an error message if the caller isn't an admin, else null. */
async function adminGuard(): Promise<string | null> {
  const session = await getSession();
  if (!session) return "Non autorisé";
  if (session.user.role !== "admin") return "Réservé à l’administrateur";
  return null;
}

function revalidate() {
  revalidatePath("/admin/categories");
  revalidatePath("/transactions");
  revalidatePath("/reports");
}

export async function createCategory(label: string): Promise<ActionResult> {
  const err = await adminGuard();
  if (err) return { ok: false, error: err };

  const trimmed = label.trim();
  if (!trimmed) return { ok: false, error: "Le nom est requis" };

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${category.position}), 0)` })
    .from(category);

  await db.insert(category).values({
    label: trimmed,
    position: max + 1,
  });

  revalidate();
  return { ok: true };
}

export async function updateCategory(
  id: string,
  label: string,
): Promise<ActionResult> {
  const err = await adminGuard();
  if (err) return { ok: false, error: err };

  const trimmed = label.trim();
  if (!trimmed) return { ok: false, error: "Le nom est requis" };

  await db.update(category).set({ label: trimmed }).where(eq(category.id, id));
  revalidate();
  return { ok: true };
}

export async function setCategoryArchived(
  id: string,
  archived: boolean,
): Promise<ActionResult> {
  const err = await adminGuard();
  if (err) return { ok: false, error: err };

  await db.update(category).set({ archived }).where(eq(category.id, id));
  revalidate();
  return { ok: true };
}
