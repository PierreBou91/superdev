import { sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  text,
  integer,
  timestamp,
  boolean,
  date,
  check,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { IntervalMonths } from "../lib/recurring";

/* ------------------------------------------------------------------ */
/* Better Auth tables (user/session/account/verification).            */
/* Field set matches Better Auth core + the admin plugin (role,       */
/* banned, banReason, banExpires on user; impersonatedBy on session). */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified")
    .$defaultFn(() => false)
    .notNull(),
  image: text("image"),
  // admin plugin
  role: text("role").default("member"),
  /**
   * Whether this member is included when the net pot is split. Orthogonal to
   * `role`: `role` answers "what may they do", this answers "do they own a
   * share". A "complice du 556" helps out and can advance or collect money —
   * every cent of which is reimbursed — but never carries part of the costs.
   * Defaults to true so every existing member stays a propriétaire.
   */
  sharesCosts: boolean("shares_costs").notNull().default(true),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => new Date())
    .notNull(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  impersonatedBy: text("impersonated_by"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at").$defaultFn(() => new Date()),
});

/* ------------------------------------------------------------------ */
/* Domain tables.                                                     */
/* ------------------------------------------------------------------ */

export const transactionKind = pgEnum("transaction_kind", [
  "expense",
  "income",
]);

/**
 * Admin-managed categories (shared by expenses and income). Soft-deleted via
 * `archived` so existing transactions keep their category. Default rows are
 * seeded by the migration using stable slug ids; admin-created rows use a uuid.
 */
export const category = pgTable("category", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  label: text("label").notNull(),
  position: integer("position").notNull().default(0),
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
});

/**
 * A rule that adds the same expense to `transaction` every `intervalMonths`.
 * It is a template, never an accounting record: balances only read
 * `transaction`, so changing or deleting a rule can't alter a past entry.
 *
 * `nextOn` is the only scheduling state. `dayOfMonth` is the intended day,
 * kept so a rule on the 31st returns to the 31st after February. `revision`
 * is raised by every change and every posting: a client sends back the one it
 * loaded, so a stale form can't overwrite newer data.
 */
export const recurringExpense = pgTable(
  "recurring_expense",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    memberId: text("member_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    amountCents: integer("amount_cents").notNull(),
    description: text("description").notNull().default(""),
    categoryId: text("category_id")
      .notNull()
      .default("other")
      .references(() => category.id, { onDelete: "restrict" }),
    intervalMonths: integer("interval_months")
      .$type<IntervalMonths>()
      .notNull(),
    dayOfMonth: integer("day_of_month").notNull(),
    nextOn: date("next_on").notNull(),
    active: boolean("active").notNull().default(true),
    revision: integer("revision").notNull().default(0),
    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
    updatedAt: timestamp("updated_at")
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [
    check("recurring_expense_amount_positive", sql`${table.amountCents} > 0`),
    check(
      "recurring_expense_interval_positive",
      sql`${table.intervalMonths} > 0`,
    ),
    check(
      "recurring_expense_day_valid",
      sql`${table.dayOfMonth} BETWEEN 1 AND 31`,
    ),
  ],
);

/**
 * One row per money movement. `kind` discriminates expense vs income.
 * `memberId` is the payer (expense) or receiver (income).
 * Amounts are integer EUR cents. Equal split is computed at read time,
 * so there are no per-expense share rows.
 */
export const transaction = pgTable("transaction", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  kind: transactionKind("kind").notNull(),
  memberId: text("member_id")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  amountCents: integer("amount_cents").notNull(),
  description: text("description").notNull().default(""),
  categoryId: text("category_id")
    .notNull()
    .default("other")
    .references(() => category.id, { onDelete: "restrict" }),
  occurredAt: date("occurred_at").notNull(),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => new Date())
    .notNull(),
  // Both set only on entries added by a recurring rule. `recurringDueOn` is
  // the date the entry was created for; unlike `occurredAt` nobody can edit
  // it, and it outlives the rule.
  recurringExpenseId: text("recurring_expense_id").references(
    () => recurringExpense.id,
    { onDelete: "set null" },
  ),
  recurringDueOn: date("recurring_due_on"),
}, (table) => [
  // At most one entry per rule and due date. NULLs are distinct, so
  // hand-typed rows never conflict.
  uniqueIndex("transaction_recurring_occurrence_idx").on(
    table.recurringExpenseId,
    table.recurringDueOn,
  ),
]);

/** Files attached to a transaction (receipts), stored via the storage module. */
export const attachment = pgTable("attachment", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  transactionId: text("transaction_id")
    .notNull()
    .references(() => transaction.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
});

/** Reimbursement: member A paid member B back. Folds into balances. */
export const settlement = pgTable("settlement", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  fromUserId: text("from_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  toUserId: text("to_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  amountCents: integer("amount_cents").notNull(),
  note: text("note").notNull().default(""),
  settledAt: date("settled_at").notNull(),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
});

export const bookingKind = pgEnum("booking_kind", ["sejour", "location"]);

/**
 * A booked period in the flat. Nights model: [startDate, endDate) — the
 * departure day is free for a new arrival (turnover). `memberId` is the member
 * the booking is attributed to (who's staying for a séjour, who hosts a
 * location); it drives the colour and the edit/delete permission, mirroring
 * `transaction.memberId`. Price/renter apply to "location" only.
 */
export const booking = pgTable("booking", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  kind: bookingKind("kind").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  memberId: text("member_id")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  renterName: text("renter_name").notNull().default(""),
  priceCents: integer("price_cents"),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => new Date())
    .notNull(),
});

export type User = typeof user.$inferSelect;
export type Category = typeof category.$inferSelect;
export type Transaction = typeof transaction.$inferSelect;
export type NewTransaction = typeof transaction.$inferInsert;
export type Attachment = typeof attachment.$inferSelect;
export type Settlement = typeof settlement.$inferSelect;
export type NewSettlement = typeof settlement.$inferInsert;
export type Booking = typeof booking.$inferSelect;
export type NewBooking = typeof booking.$inferInsert;
