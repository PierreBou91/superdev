"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { category, user } from "@/db/schema";
import { getSession } from "@/lib/session";
import {
  firstIssue,
  INVALID_INPUT,
  UNAUTHORIZED,
  type ActionResult,
} from "@/lib/actions";
import { t } from "@/lib/i18n";
import { parisToday } from "@/lib/recurring";
import {
  createRule,
  deleteRule,
  pauseRule,
  resumeRule,
  updateRule,
  type RuleChange,
} from "@/lib/recurring-db";
import {
  recurringExpenseInput,
  recurringExpenseRef,
  type RecurringExpenseInput,
  type RecurringExpenseRef,
} from "@/lib/validators";

/**
 * Any logged-in member may manage any rule, so these only check the session.
 * None of them can add an entry: rules always start in the future, and only
 * the timer posts (src/lib/recurring-timer.ts).
 */

const ERRORS: Record<Exclude<RuleChange, "ok">, string> = {
  missing: t.recurring.missing,
  stale: t.recurring.stale,
  pending: t.recurring.pending,
  too_early: t.recurring.tooEarly,
};

function toResult(change: RuleChange): ActionResult {
  if (change !== "ok") return { ok: false, error: ERRORS[change] };
  revalidatePath("/transactions/recurrences");
  revalidatePath("/transactions");
  return { ok: true };
}

type ParsedInput =
  | { ok: true; data: RecurringExpenseInput }
  | { ok: false; error: string };

async function parseInput(input: RecurringExpenseInput): Promise<ParsedInput> {
  const parsed = recurringExpenseInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const [payer, categoryRow] = await Promise.all([
    db.query.user.findFirst({
      columns: { id: true },
      where: eq(user.id, parsed.data.memberId),
    }),
    db.query.category.findFirst({
      columns: { id: true },
      where: eq(category.id, parsed.data.categoryId),
    }),
  ]);
  if (!payer) return { ok: false, error: t.recurring.unknownMember };
  if (!categoryRow) return { ok: false, error: t.recurring.unknownCategory };

  return { ok: true, data: parsed.data };
}

export async function createRecurringExpense(
  input: RecurringExpenseInput,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const parsed = await parseInput(input);
  if (!parsed.ok) return parsed;

  return toResult(await createRule(db, parsed.data, parisToday()));
}

/** Session and argument checks shared by every change to an existing rule. */
async function onRule(
  id: string,
  revision: number,
  change: (rule: RecurringExpenseRef) => Promise<ActionResult>,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const rule = recurringExpenseRef.safeParse({ id, revision });
  if (!rule.success) return { ok: false, error: INVALID_INPUT };

  return change(rule.data);
}

export async function updateRecurringExpense(
  id: string,
  revision: number,
  input: RecurringExpenseInput,
): Promise<ActionResult> {
  return onRule(id, revision, async (rule) => {
    const parsed = await parseInput(input);
    if (!parsed.ok) return parsed;

    return toResult(
      await updateRule(
        db,
        rule.id,
        rule.revision,
        parsed.data,
        parisToday(),
      ),
    );
  });
}

export async function pauseRecurringExpense(
  id: string,
  revision: number,
): Promise<ActionResult> {
  return onRule(id, revision, async (rule) =>
    toResult(await pauseRule(db, rule.id, rule.revision)),
  );
}

/**
 * Resumes a paused rule or restarts a late one, skipping missed dates.
 * `expectedNextOn` is the next date the page showed.
 */
export async function resumeRecurringExpense(
  id: string,
  revision: number,
  expectedNextOn: string,
): Promise<ActionResult> {
  return onRule(id, revision, async (rule) =>
    toResult(
      await resumeRule(
        db,
        rule.id,
        rule.revision,
        expectedNextOn,
        parisToday(),
      ),
    ),
  );
}

export async function deleteRecurringExpense(
  id: string,
  revision: number,
): Promise<ActionResult> {
  return onRule(id, revision, async (rule) =>
    toResult(await deleteRule(db, rule.id, rule.revision)),
  );
}
