import "server-only";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { transaction, user, settlement, attachment } from "@/db/schema";

export type AttachmentRow = {
  id: string;
  transactionId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
};

export async function getAttachments(): Promise<AttachmentRow[]> {
  return db
    .select({
      id: attachment.id,
      transactionId: attachment.transactionId,
      filename: attachment.filename,
      mimeType: attachment.mimeType,
      sizeBytes: attachment.sizeBytes,
    })
    .from(attachment)
    .orderBy(desc(attachment.createdAt));
}

export type TransactionRow = {
  id: string;
  kind: "expense" | "income";
  amountCents: number;
  description: string;
  category: string;
  occurredAt: string;
  memberId: string;
  memberName: string | null;
};

export async function getTransactions(): Promise<TransactionRow[]> {
  return db
    .select({
      id: transaction.id,
      kind: transaction.kind,
      amountCents: transaction.amountCents,
      description: transaction.description,
      category: transaction.category,
      occurredAt: transaction.occurredAt,
      memberId: transaction.memberId,
      memberName: user.name,
    })
    .from(transaction)
    .leftJoin(user, eq(transaction.memberId, user.id))
    .orderBy(desc(transaction.occurredAt), desc(transaction.createdAt)) as Promise<
    TransactionRow[]
  >;
}

export type SettlementRow = {
  id: string;
  fromUserId: string;
  fromName: string | null;
  toUserId: string;
  toName: string | null;
  amountCents: number;
  note: string;
  settledAt: string;
};

export async function getSettlements(): Promise<SettlementRow[]> {
  const fromUser = alias(user, "from_user");
  const toUser = alias(user, "to_user");
  return db
    .select({
      id: settlement.id,
      fromUserId: settlement.fromUserId,
      fromName: fromUser.name,
      toUserId: settlement.toUserId,
      toName: toUser.name,
      amountCents: settlement.amountCents,
      note: settlement.note,
      settledAt: settlement.settledAt,
    })
    .from(settlement)
    .leftJoin(fromUser, eq(settlement.fromUserId, fromUser.id))
    .leftJoin(toUser, eq(settlement.toUserId, toUser.id))
    .orderBy(desc(settlement.settledAt)) as Promise<SettlementRow[]>;
}
