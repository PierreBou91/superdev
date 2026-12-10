"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { category, user } from "@/db/schema";
import { getSession } from "@/lib/session";
import { firstIssue, UNAUTHORIZED, type ActionResult } from "@/lib/actions";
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
  type RecurringExpenseInput,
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
  revalidatePath("/dashboard");
  revalidatePath("/reports");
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

export async function updateRecurringExpense(
  id: string,
  revision: number,
  input: RecurringExpenseInput,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  const parsed = await parseInput(input);
  if (!parsed.ok) return parsed;

  return toResult(
    await updateRule(db, id, revision, parsed.data, parisToday()),
  );
}

export async function pauseRecurringExpense(
  id: string,
  revision: number,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  return toResult(await pauseRule(db, id, revision));
}

/** Resumes a paused rule or restarts a late one, skipping missed dates. */
export async function resumeRecurringExpense(
  id: string,
  revision: number,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  return toResult(await resumeRule(db, id, revision, parisToday()));
}

export async function deleteRecurringExpense(
  id: string,
  revision: number,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: UNAUTHORIZED };

  return toResult(await deleteRule(db, id, revision));
}
