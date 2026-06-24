"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { transaction } from "@/db/schema";
import { getSession } from "@/lib/session";
import { transactionInput, type TransactionInput } from "@/lib/validators";

type ActionResult = { ok: true } | { ok: false; error: string };
type CreateResult = { ok: true; id: string } | { ok: false; error: string };

function revalidate() {
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
}

export async function createTransaction(
  input: TransactionInput,
): Promise<CreateResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const parsed = transactionInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides" };
  }

  const [created] = await db
    .insert(transaction)
    .values({
      kind: parsed.data.kind,
      memberId: parsed.data.memberId,
      amountCents: parsed.data.amountCents,
      description: parsed.data.description,
      categoryId: parsed.data.categoryId,
      occurredAt: parsed.data.occurredAt,
    })
    .returning({ id: transaction.id });

  revalidate();
  return { ok: true, id: created.id };
}

export async function updateTransaction(
  id: string,
  input: TransactionInput,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const existing = await db.query.transaction.findFirst({
    where: eq(transaction.id, id),
  });
  if (!existing) return { ok: false, error: "Opération introuvable" };

  const isOwner = existing.memberId === session.user.id;
  const isAdmin = session.user.role === "admin";
  if (!isOwner && !isAdmin) {
    return { ok: false, error: "Vous ne pouvez modifier que vos propres opérations." };
  }

  const parsed = transactionInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides" };
  }

  await db
    .update(transaction)
    .set({
      kind: parsed.data.kind,
      memberId: parsed.data.memberId,
      amountCents: parsed.data.amountCents,
      description: parsed.data.description,
      categoryId: parsed.data.categoryId,
      occurredAt: parsed.data.occurredAt,
      updatedAt: new Date(),
    })
    .where(eq(transaction.id, id));

  revalidate();
  return { ok: true };
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const existing = await db.query.transaction.findFirst({
    where: eq(transaction.id, id),
  });
  if (!existing) return { ok: false, error: "Opération introuvable" };

  const isOwner = existing.memberId === session.user.id;
  const isAdmin = session.user.role === "admin";
  if (!isOwner && !isAdmin) {
    return { ok: false, error: "Vous ne pouvez supprimer que vos propres opérations." };
  }

  await db.delete(transaction).where(eq(transaction.id, id));
  revalidate();
  return { ok: true };
}
