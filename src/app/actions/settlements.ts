"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settlement } from "@/db/schema";
import { getSession } from "@/lib/session";
import { canMutateSettlement } from "@/lib/authz";
import { firstIssue, UNAUTHORIZED, type ActionResult } from "@/lib/actions";
import { settlementInput, type SettlementInput } from "@/lib/validators";

function revalidate() {
  revalidatePath("/settlements");
  revalidatePath("/dashboard");
}

export async function createSettlement(
  input: SettlementInput,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const parsed = settlementInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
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
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const existing = await db.query.settlement.findFirst({
    where: eq(settlement.id, id),
  });
  if (!existing) return { ok: false, error: "Remboursement introuvable" };

  if (!canMutateSettlement(existing, session.user)) {
    return { ok: false, error: "Action non autorisée" };
  }

  const parsed = settlementInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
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
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const existing = await db.query.settlement.findFirst({
    where: eq(settlement.id, id),
  });
  if (!existing) return { ok: false, error: "Remboursement introuvable" };

  if (!canMutateSettlement(existing, session.user)) {
    return { ok: false, error: "Action non autorisée" };
  }

  await db.delete(settlement).where(eq(settlement.id, id));
  revalidate();
  return { ok: true };
}
