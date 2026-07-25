"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attachment, transaction } from "@/db/schema";
import { getSession } from "@/lib/session";
import { canMutateOwned, type ActingUser } from "@/lib/authz";
import { UNAUTHORIZED, type ActionResult } from "@/lib/actions";
import {
  storage,
  MAX_UPLOAD_BYTES,
  ALLOWED_MIME,
} from "@/lib/storage";

/** Attachments inherit the permissions of the transaction they belong to. */
async function canEditTransaction(txId: string, user: ActingUser) {
  const tx = await db.query.transaction.findFirst({
    where: eq(transaction.id, txId),
  });
  if (!tx) return false;
  return canMutateOwned(tx.memberId, user);
}

export async function uploadAttachment(
  transactionId: string,
  formData: FormData,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const allowed = await canEditTransaction(transactionId, session.user);
  if (!allowed) {
    return {
      ok: false,
      error: "Vous ne pouvez joindre un fichier qu’à vos propres opérations.",
    };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Aucun fichier" };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "Fichier trop volumineux (max 10 Mo)." };
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return { ok: false, error: "Type de fichier non autorisé (images ou PDF)." };
  }

  const id = crypto.randomUUID();
  const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(-100);
  const key = `${transactionId}/${id}-${safeName}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  await storage.put(key, bytes, file.type);
  await db.insert(attachment).values({
    id,
    transactionId,
    storageKey: key,
    filename: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
  });

  revalidatePath("/transactions");
  return { ok: true };
}

export async function deleteAttachment(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const existing = await db.query.attachment.findFirst({
    where: eq(attachment.id, id),
  });
  if (!existing) return { ok: false, error: "Fichier introuvable" };

  const allowed = await canEditTransaction(existing.transactionId, session.user);
  if (!allowed) return { ok: false, error: "Action non autorisée" };

  // Row first, blob second: a failed delete here leaves an orphan file, which
  // readers already tolerate — the reverse order could leave a live row
  // pointing at a file that no longer exists.
  await db.delete(attachment).where(eq(attachment.id, id));
  try {
    await storage.delete(existing.storageKey);
  } catch (err) {
    console.error(`Failed to delete stored file ${existing.storageKey}:`, err);
  }

  revalidatePath("/transactions");
  return { ok: true };
}
