import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import type { IntervalMonths } from "@/lib/recurring";
import {
  transaction,
  user,
  settlement,
  attachment,
  category,
  booking,
  recurringExpense,
} from "@/db/schema";

export type BookingRow = {
  id: string;
  kind: "sejour" | "location";
  startDate: string;
  endDate: string;
  memberId: string;
  memberName: string | null;
  renterName: string;
  priceCents: number | null;
  notes: string;
};

export async function getBookings(): Promise<BookingRow[]> {
  return db
    .select({
      id: booking.id,
      kind: booking.kind,
      startDate: booking.startDate,
      endDate: booking.endDate,
      memberId: booking.memberId,
      memberName: user.name,
      renterName: booking.renterName,
      priceCents: booking.priceCents,
      notes: booking.notes,
    })
    .from(booking)
    .leftJoin(user, eq(booking.memberId, user.id))
    .orderBy(asc(booking.startDate)) as Promise<BookingRow[]>;
}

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

export type AttachmentExportRow = AttachmentRow & { storageKey: string };

/** Attachments including their storage key, for the ZIP export. */
export async function getAttachmentsWithKeys(): Promise<AttachmentExportRow[]> {
  return db
    .select({
      id: attachment.id,
      transactionId: attachment.transactionId,
      filename: attachment.filename,
      mimeType: attachment.mimeType,
      sizeBytes: attachment.sizeBytes,
      storageKey: attachment.storageKey,
    })
    .from(attachment);
}

export type TransactionRow = {
  id: string;
  kind: "expense" | "income";
  amountCents: number;
  description: string;
  categoryId: string;
  categoryLabel: string | null;
  occurredAt: string;
  memberId: string;
  memberName: string | null;
  /** The recurring rule that added this entry, if it still exists. */
  recurringExpenseId: string | null;
  /** Set on every entry added by a rule, even once the rule is deleted. */
  recurringDueOn: string | null;
};

export async function getTransactions(): Promise<TransactionRow[]> {
  return db
    .select({
      id: transaction.id,
      kind: transaction.kind,
      amountCents: transaction.amountCents,
      description: transaction.description,
      categoryId: transaction.categoryId,
      categoryLabel: category.label,
      occurredAt: transaction.occurredAt,
      memberId: transaction.memberId,
      memberName: user.name,
      recurringExpenseId: transaction.recurringExpenseId,
      recurringDueOn: transaction.recurringDueOn,
    })
    .from(transaction)
    .leftJoin(user, eq(transaction.memberId, user.id))
    .leftJoin(category, eq(transaction.categoryId, category.id))
    .orderBy(desc(transaction.occurredAt), desc(transaction.createdAt)) as Promise<
    TransactionRow[]
  >;
}

export type RecurringExpenseRow = {
  id: string;
  memberId: string;
  memberName: string | null;
  amountCents: number;
  description: string;
  categoryId: string;
  categoryLabel: string | null;
  intervalMonths: IntervalMonths;
  dayOfMonth: number;
  nextOn: string;
  active: boolean;
  revision: number;
};

/** Recurring rules: active ones first, then by next date. */
export async function getRecurringExpenses(): Promise<RecurringExpenseRow[]> {
  return db
    .select({
      id: recurringExpense.id,
      memberId: recurringExpense.memberId,
      memberName: user.name,
      amountCents: recurringExpense.amountCents,
      description: recurringExpense.description,
      categoryId: recurringExpense.categoryId,
      categoryLabel: category.label,
      intervalMonths: recurringExpense.intervalMonths,
      dayOfMonth: recurringExpense.dayOfMonth,
      nextOn: recurringExpense.nextOn,
      active: recurringExpense.active,
      revision: recurringExpense.revision,
    })
    .from(recurringExpense)
    .leftJoin(user, eq(recurringExpense.memberId, user.id))
    .leftJoin(category, eq(recurringExpense.categoryId, category.id))
    .orderBy(
      desc(recurringExpense.active),
      asc(recurringExpense.nextOn),
      asc(recurringExpense.createdAt),
    );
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
