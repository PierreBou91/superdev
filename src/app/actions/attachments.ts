"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attachment, transaction } from "@/db/schema";
import { getSession } from "@/lib/session";
import {
  storage,
  MAX_UPLOAD_BYTES,
  ALLOWED_MIME,
} from "@/lib/storage";

type ActionResult = { ok: true } | { ok: false; error: string };

async function canEditTransaction(txId: string, userId: string, isAdmin: boolean) {
  const tx = await db.query.transaction.findFirst({
    where: eq(transaction.id, txId),
  });
  if (!tx) return false;
  return isAdmin || tx.memberId === userId;
}

export async function uploadAttachment(
  transactionId: string,
  formData: FormData,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const allowed = await canEditTransaction(
    transactionId,
    session.user.id,
    session.user.role === "admin",
  );
  if (!allowed) {
    return { ok: false, error: "Vous ne pouvez joindre un fichier qu’à vos propres opérations." };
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
  if (!session) return { ok: false, error: "Non autorisé" };

  const existing = await db.query.attachment.findFirst({
    where: eq(attachment.id, id),
  });
  if (!existing) return { ok: false, error: "Fichier introuvable" };

  const allowed = await canEditTransaction(
    existing.transactionId,
    session.user.id,
    session.user.role === "admin",
  );
  if (!allowed) return { ok: false, error: "Action non autorisée" };

  await storage.delete(existing.storageKey);
  await db.delete(attachment).where(eq(attachment.id, id));

  revalidatePath("/transactions");
  return { ok: true };
}
