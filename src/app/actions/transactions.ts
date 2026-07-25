"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attachment, transaction } from "@/db/schema";
import { getSession } from "@/lib/session";
import { canMutateOwned } from "@/lib/authz";
import {
  firstIssue,
  UNAUTHORIZED,
  type ActionResult,
  type ActionResultWith,
} from "@/lib/actions";
import { storage } from "@/lib/storage";
import { transactionInput, type TransactionInput } from "@/lib/validators";

function revalidate() {
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
}

export async function createTransaction(
  input: TransactionInput,
): Promise<ActionResultWith<{ id: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const parsed = transactionInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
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
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const existing = await db.query.transaction.findFirst({
    where: eq(transaction.id, id),
  });
  if (!existing) return { ok: false, error: "Opération introuvable" };

  if (!canMutateOwned(existing.memberId, session.user)) {
    return {
      ok: false,
      error: "Vous ne pouvez modifier que vos propres opérations.",
    };
  }

  const parsed = transactionInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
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
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const existing = await db.query.transaction.findFirst({
    where: eq(transaction.id, id),
  });
  if (!existing) return { ok: false, error: "Opération introuvable" };

  if (!canMutateOwned(existing.memberId, session.user)) {
    return {
      ok: false,
      error: "Vous ne pouvez supprimer que vos propres opérations.",
    };
  }

  // Collect the stored files before the rows disappear: `attachment` cascades on
  // transaction delete, which would otherwise leave the blobs on the volume with
  // nothing referencing them.
  const attachments = await db
    .select({ storageKey: attachment.storageKey })
    .from(attachment)
    .where(eq(attachment.transactionId, id));

  await db.delete(transaction).where(eq(transaction.id, id));

  // Delete blobs only after the DB is authoritative. A failure here leaves an
  // orphan file (harmless — readers already tolerate a missing blob), whereas
  // deleting first could leave a live row pointing at a file that is gone.
  for (const { storageKey } of attachments) {
    try {
      await storage.delete(storageKey);
    } catch (err) {
      console.error(`Failed to delete stored file ${storageKey}:`, err);
    }
  }

  revalidate();
  return { ok: true };
}
