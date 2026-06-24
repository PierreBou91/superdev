"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settlement } from "@/db/schema";
import { getSession } from "@/lib/session";
import { settlementInput, type SettlementInput } from "@/lib/validators";

type ActionResult = { ok: true } | { ok: false; error: string };

function revalidate() {
  revalidatePath("/settlements");
  revalidatePath("/dashboard");
}

export async function createSettlement(
  input: SettlementInput,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const parsed = settlementInput.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides",
    };
  }

  await db.insert(settlement).values({
    fromUserId: parsed.data.fromUserId,
    toUserId: parsed.data.toUserId,
    amountCents: parsed.data.amountCents,
    note: parsed.data.note,
    settledAt: parsed.data.settledAt,
  });

  revalidate();
  return { ok: true };
}

export async function updateSettlement(
  id: string,
  input: SettlementInput,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const existing = await db.query.settlement.findFirst({
    where: eq(settlement.id, id),
  });
  if (!existing) return { ok: false, error: "Remboursement introuvable" };

  // A settlement may be edited by either party involved, or an admin.
  const involved =
    existing.fromUserId === session.user.id ||
    existing.toUserId === session.user.id;
  const isAdmin = session.user.role === "admin";
  if (!involved && !isAdmin) {
    return { ok: false, error: "Action non autorisée" };
  }

  const parsed = settlementInput.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides",
    };
  }

  await db
    .update(settlement)
    .set({
      fromUserId: parsed.data.fromUserId,
      toUserId: parsed.data.toUserId,
      amountCents: parsed.data.amountCents,
      note: parsed.data.note,
      settledAt: parsed.data.settledAt,
    })
    .where(eq(settlement.id, id));

  revalidate();
  return { ok: true };
}

export async function deleteSettlement(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const existing = await db.query.settlement.findFirst({
    where: eq(settlement.id, id),
  });
  if (!existing) return { ok: false, error: "Remboursement introuvable" };

  // A settlement may be removed by either party involved, or an admin.
  const involved =
    existing.fromUserId === session.user.id ||
    existing.toUserId === session.user.id;
  const isAdmin = session.user.role === "admin";
  if (!involved && !isAdmin) {
    return { ok: false, error: "Action non autorisée" };
  }

  await db.delete(settlement).where(eq(settlement.id, id));
  revalidate();
  return { ok: true };
}
