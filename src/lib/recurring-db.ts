/**
 * Everything that writes `recurring_expense`, and the one function that turns
 * a rule into entries.
 *
 * `db` is a parameter and `@/db` is imported for its type only, because that
 * module throws without DATABASE_URL: this is what lets the integration test
 * run these functions against its own database. No authorization happens here,
 * so call them from a server action or the timer, never from a component.
 */
import { and, eq, lte } from "drizzle-orm";
import type { db as appDb } from "@/db";
import { recurringExpense, transaction } from "@/db/schema";
import {
  dayOfMonth,
  decidePosting,
  dueCount,
  nextFutureDate,
} from "@/lib/recurring";
import type { RecurringExpenseInput } from "@/lib/validators";

export type Db = typeof appDb;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Rule = typeof recurringExpense.$inferSelect;

/* ------------------------------------------------------------------ */
/* Posting                                                            */
/* ------------------------------------------------------------------ */

export type PostingSummary = { posted: number; late: number; failed: number };

/**
 * Add the entry of every rule that is due. Safe to run any number of times,
 * from several containers at once.
 */
export async function postDueExpenses(
  db: Db,
  today: string,
): Promise<PostingSummary> {
  const due = await db
    .select({ id: recurringExpense.id })
    .from(recurringExpense)
    .where(isDue(today));

  const summary: PostingSummary = { posted: 0, late: 0, failed: 0 };
  for (const { id } of due) {
    try {
      const outcome = await postRule(db, id, today);
      if (outcome === "posted") summary.posted++;
      if (outcome === "too_many") summary.late++;
    } catch (err) {
      // One broken rule must not block the others.
      summary.failed++;
      console.error(`[recurring] rule ${id}: ${describeError(err)}`);
    }
  }
  return summary;
}

function isDue(today: string) {
  return and(
    eq(recurringExpense.active, true),
    lte(recurringExpense.nextOn, today),
  );
}

function postRule(db: Db, id: string, today: string) {
  // One database transaction: the entry and the rule's new date commit
  // together or not at all.
  return db.transaction(async (tx) => {
    // The row lock makes a second poster wait, then find nothing due.
    const [rule] = await tx
      .select()
      .from(recurringExpense)
      .where(and(eq(recurringExpense.id, id), isDue(today)))
      .for("update");
    if (!rule) return "none" as const;

    const decision = decidePosting(rule, today);
    if (decision.kind !== "post") return decision.kind;

    const inserted = await tx
      .insert(transaction)
      .values({
        kind: "expense",
        memberId: rule.memberId,
        amountCents: rule.amountCents,
        description: rule.description,
        categoryId: rule.categoryId,
        occurredAt: decision.dueOn,
        recurringExpenseId: rule.id,
        recurringDueOn: decision.dueOn,
      })
      .onConflictDoNothing({
        target: [transaction.recurringExpenseId, transaction.recurringDueOn],
      })
      .returning({ id: transaction.id });

    await save(tx, rule, { nextOn: decision.nextOn });
    return inserted.length > 0 ? ("posted" as const) : ("none" as const);
  });
}

/** The database's own message: Drizzle's would put amounts in the logs. */
export function describeError(err: unknown): string {
  const cause = err instanceof Error && err.cause ? err.cause : err;
  if (!(cause instanceof Error)) return String(cause);
  const code = "code" in cause ? String(cause.code) : "";
  return [code, cause.message].filter(Boolean).join(" ") || cause.name;
}

/* ------------------------------------------------------------------ */
/* Changes made by members                                            */
/* ------------------------------------------------------------------ */

/**
 * - `missing`: the rule was deleted.
 * - `stale`: the rule changed since the caller loaded `revision`.
 * - `pending`: a due date is waiting, so the terms can't change under it.
 * - `too_early`: the new date is not in the future.
 */
export type RuleChange = "ok" | "missing" | "stale" | "pending" | "too_early";

export async function createRule(
  db: Db,
  input: RecurringExpenseInput,
  today: string,
): Promise<RuleChange> {
  if (input.nextOn <= today) return "too_early";
  await db
    .insert(recurringExpense)
    .values({ ...input, dayOfMonth: dayOfMonth(input.nextOn) });
  return "ok";
}

export function updateRule(
  db: Db,
  id: string,
  revision: number,
  input: RecurringExpenseInput,
  today: string,
): Promise<RuleChange> {
  return changeRule(db, id, revision, async (tx, rule) => {
    // Editing now would price a date that is already due with the new terms.
    if (dueCount(rule, today) > 0) return "pending";

    // A paused rule may keep a past date: resuming skips it.
    const dateChanged = input.nextOn !== rule.nextOn;
    if (dateChanged && input.nextOn <= today) return "too_early";

    await save(tx, rule, {
      ...input,
      // Keep the intended day when the shown date is only a capped one
      // (28 February for a rule on the 31st).
      dayOfMonth: dateChanged ? dayOfMonth(input.nextOn) : rule.dayOfMonth,
    });
    return "ok";
  });
}

export function pauseRule(
  db: Db,
  id: string,
  revision: number,
): Promise<RuleChange> {
  return changeRule(db, id, revision, async (tx, rule) => {
    await save(tx, rule, { active: false });
    return "ok";
  });
}

/**
 * Resume a paused rule, or restart a late one. Missed dates are skipped.
 *
 * `expectedNextOn` is the date the member was shown. On a page left open past
 * midnight it may be out of date, and resuming would skip a date they were
 * promised.
 */
export function resumeRule(
  db: Db,
  id: string,
  revision: number,
  expectedNextOn: string,
  today: string,
): Promise<RuleChange> {
  return changeRule(db, id, revision, async (tx, rule) => {
    const nextOn = nextFutureDate(rule, today);
    if (nextOn !== expectedNextOn) return "stale";
    await save(tx, rule, { active: true, nextOn });
    return "ok";
  });
}

/** Entries already added stay: the foreign key is ON DELETE SET NULL. */
export function deleteRule(
  db: Db,
  id: string,
  revision: number,
): Promise<RuleChange> {
  return changeRule(db, id, revision, async (tx, rule) => {
    await tx.delete(recurringExpense).where(eq(recurringExpense.id, rule.id));
    return "ok";
  });
}

/** Lock the rule and check it is still the one the caller was looking at. */
function changeRule(
  db: Db,
  id: string,
  revision: number,
  change: (tx: Tx, rule: Rule) => Promise<RuleChange>,
): Promise<RuleChange> {
  return db.transaction(async (tx) => {
    const [rule] = await tx
      .select()
      .from(recurringExpense)
      .where(eq(recurringExpense.id, id))
      .for("update");
    if (!rule) return "missing";
    if (rule.revision !== revision) return "stale";
    return change(tx, rule);
  });
}

/** The only UPDATE of this table, so `revision` can't be forgotten. */
async function save(
  tx: Tx,
  rule: Rule,
  values: Partial<typeof recurringExpense.$inferInsert>,
) {
  await tx
    .update(recurringExpense)
    .set({ ...values, revision: rule.revision + 1, updatedAt: new Date() })
    .where(eq(recurringExpense.id, rule.id));
}
