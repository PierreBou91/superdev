/**
 * Integration tests against a real Postgres, skipped unless TEST_DATABASE_URL
 * is set:
 *
 *   TEST_DATABASE_URL=postgres://postgres:x@localhost:5433/postgres npm test
 *
 * The URL only says which server to use. The tests create their own database
 * on it and drop it afterwards, so the one it names is never touched.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import * as schema from "@/db/schema";
import {
  createRule,
  deleteRule,
  pauseRule,
  postDueExpenses,
  resumeRule,
  updateRule,
  type Db,
} from "@/lib/recurring-db";

const serverUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!serverUrl)("recurring expenses on Postgres", () => {
  const name = `recurring_test_${crypto.randomUUID().replaceAll("-", "")}`;
  let server: postgres.Sql;
  let sql: postgres.Sql;
  let db: Db;

  const TODAY = "2027-01-05";
  const terms = {
    memberId: "anna",
    amountCents: 4500,
    description: "Électricité",
    categoryId: "utilities",
    intervalMonths: 1 as const,
    nextOn: TODAY,
  };

  beforeAll(async () => {
    server = postgres(serverUrl!, { max: 1 });
    await server.unsafe(`CREATE DATABASE ${name}`);
    const url = new URL(serverUrl!);
    url.pathname = `/${name}`;
    sql = postgres(url.href, { onnotice: () => {} });
    db = drizzle(sql, { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
    await db.insert(schema.user).values([
      { id: "anna", name: "Anna", email: "anna@example.test" },
      { id: "bob", name: "Bob", email: "bob@example.test" },
    ]);
  });

  afterAll(async () => {
    await sql?.end();
    await server?.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await server?.end();
  });

  beforeEach(async () => {
    await db.delete(schema.transaction);
    await db.delete(schema.recurringExpense);
  });

  /** Insert a rule directly: `createRule` refuses dates that are due. */
  async function seed(
    over: Partial<typeof schema.recurringExpense.$inferInsert> = {},
  ) {
    await db
      .insert(schema.recurringExpense)
      .values({ id: "r1", ...terms, dayOfMonth: 5, ...over });
  }
  async function ruleOf(id = "r1") {
    const rule = await db.query.recurringExpense.findFirst({
      where: (r, { eq }) => eq(r.id, id),
    });
    return rule!;
  }
  const entries = () =>
    db.query.transaction.findMany({ orderBy: (t, { asc }) => asc(t.occurredAt) });

  /** Make Postgres refuse to advance rules, i.e. fail after the insert. */
  async function whileAdvancingFails(ruleId: string, run: () => Promise<void>) {
    await sql.unsafe(`
      CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS
        $$ BEGIN RAISE EXCEPTION 'refused by the test'; END $$;
      CREATE TRIGGER refuse BEFORE UPDATE ON recurring_expense FOR EACH ROW
        WHEN (OLD.id = '${ruleId}') EXECUTE FUNCTION refuse();`);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await run();
      expect(log.mock.calls.flat().join()).toContain("refused by the test");
      expect(log.mock.calls.flat().join()).not.toContain("Électricité");
    } finally {
      log.mockRestore();
      await sql.unsafe("DROP TRIGGER refuse ON recurring_expense; DROP FUNCTION refuse;");
    }
  }

  describe("posting", () => {
    it("adds an ordinary expense and advances the rule", async () => {
      await seed();
      expect(await postDueExpenses(db, TODAY)).toEqual({
        posted: 1,
        late: 0,
        failed: 0,
      });
      expect(await entries()).toEqual([
        expect.objectContaining({
          kind: "expense",
          memberId: terms.memberId,
          amountCents: terms.amountCents,
          description: terms.description,
          categoryId: terms.categoryId,
          occurredAt: TODAY,
          recurringExpenseId: "r1",
          recurringDueOn: TODAY,
        }),
      ]);
      expect(await ruleOf()).toMatchObject({
        nextOn: "2027-02-05",
        revision: 1,
      });
    });

    it("leaves future and paused rules alone", async () => {
      await seed({ nextOn: "2027-01-06" });
      await seed({ id: "r2", active: false, nextOn: "2026-01-05" });
      expect(await postDueExpenses(db, TODAY)).toEqual({
        posted: 0,
        late: 0,
        failed: 0,
      });
      expect(await entries()).toEqual([]);
    });

    it("adds one entry when several posters run at once", async () => {
      await seed();
      const runs = await Promise.all(
        Array.from({ length: 8 }, () => postDueExpenses(db, TODAY)),
      );
      expect(runs.reduce((n, r) => n + r.posted, 0)).toBe(1);
      expect(await entries()).toHaveLength(1);
      expect(await ruleOf()).toMatchObject({
        nextOn: "2027-02-05",
        revision: 1,
      });
    });

    it("posts nothing when two dates are due", async () => {
      await seed({ nextOn: "2026-12-05" });
      expect(await postDueExpenses(db, TODAY)).toEqual({
        posted: 0,
        late: 1,
        failed: 0,
      });
      expect(await entries()).toEqual([]);
      expect(await ruleOf()).toMatchObject({
        nextOn: "2026-12-05",
        revision: 0,
      });
    });

    it("does not recreate a deleted entry", async () => {
      await seed();
      await postDueExpenses(db, TODAY);
      await db.delete(schema.transaction);
      expect((await postDueExpenses(db, TODAY)).posted).toBe(0);
      expect(await entries()).toEqual([]);
    });

    it("still advances if the entry already exists", async () => {
      await seed();
      await postDueExpenses(db, TODAY);
      // Rewind the rule, as only hand-written SQL could.
      await sql`UPDATE recurring_expense SET next_on = ${TODAY}`;
      expect((await postDueExpenses(db, TODAY)).posted).toBe(0);
      expect(await entries()).toHaveLength(1);
      expect((await ruleOf()).nextOn).toBe("2027-02-05");
    });

    it("undoes the entry if the rule can't advance, then retries", async () => {
      await seed();
      await seed({ id: "r2" });
      await whileAdvancingFails("r1", async () => {
        expect(await postDueExpenses(db, TODAY)).toEqual({
          posted: 1, // r2: one broken rule doesn't block the others
          late: 0,
          failed: 1,
        });
        expect((await entries()).map((e) => e.recurringExpenseId)).toEqual([
          "r2",
        ]);
      });
      expect((await postDueExpenses(db, TODAY)).posted).toBe(1);
      expect(await entries()).toHaveLength(2);
      expect((await ruleOf()).nextOn).toBe("2027-02-05");
    });

    it("keeps a manual correction of the entry", async () => {
      await seed();
      await postDueExpenses(db, TODAY);
      await db.update(schema.transaction).set({
        amountCents: 9900,
        occurredAt: "2027-02-05",
      });
      expect((await postDueExpenses(db, "2027-02-05")).posted).toBe(1);
      expect((await entries()).map((e) => e.amountCents).sort()).toEqual([
        4500, 9900,
      ]);
    });
  });

  describe("members' changes", () => {
    const edited = { ...terms, amountCents: 6000, nextOn: "2027-01-06" };

    it("refuses to create a rule due today or earlier", async () => {
      for (const nextOn of ["2026-12-05", TODAY]) {
        expect(await createRule(db, { ...terms, nextOn }, TODAY)).toBe(
          "too_early",
        );
      }
      expect(await db.query.recurringExpense.findMany()).toEqual([]);
    });

    it("remembers the intended day of a new rule", async () => {
      await createRule(db, { ...terms, nextOn: "2027-01-31" }, TODAY);
      const [rule] = await db.query.recurringExpense.findMany();
      expect(rule).toMatchObject({ dayOfMonth: 31, active: true, revision: 0 });
      await postDueExpenses(db, "2027-01-31");
      await postDueExpenses(db, "2027-02-28");
      expect((await ruleOf(rule.id)).nextOn).toBe("2027-03-31");
    });

    it("leaves past entries alone when the rule is edited", async () => {
      await seed();
      await postDueExpenses(db, TODAY);
      const before = await entries();
      expect(
        await updateRule(
          db,
          "r1",
          1,
          { ...edited, memberId: "bob", nextOn: "2027-02-10" },
          TODAY,
        ),
      ).toBe("ok");
      expect(await entries()).toEqual(before);
      expect(await ruleOf()).toMatchObject({
        memberId: "bob",
        amountCents: 6000,
        nextOn: "2027-02-10",
        dayOfMonth: 10,
        revision: 2,
      });
    });

    it("keeps the intended day when the date isn't edited", async () => {
      await seed({ nextOn: "2027-02-28", dayOfMonth: 31 });
      await updateRule(db, "r1", 0, { ...edited, nextOn: "2027-02-28" }, TODAY);
      expect((await ruleOf()).dayOfMonth).toBe(31);
    });

    it("refuses an edit while a date is due or late", async () => {
      for (const nextOn of [TODAY, "2026-12-05"]) {
        await db.delete(schema.recurringExpense);
        await seed({ nextOn });
        expect(await updateRule(db, "r1", 0, edited, TODAY)).toBe("pending");
        expect(await ruleOf()).toMatchObject({ amountCents: 4500, nextOn });
      }
    });

    it("refuses to move a rule to today or earlier", async () => {
      await seed({ nextOn: "2027-02-05" });
      expect(
        await updateRule(db, "r1", 0, { ...edited, nextOn: TODAY }, TODAY),
      ).toBe("too_early");
    });

    it("lets a paused rule be edited without touching its past date", async () => {
      await seed({ nextOn: "2026-11-05", active: false });
      expect(
        await updateRule(db, "r1", 0, { ...edited, nextOn: "2026-11-05" }, TODAY),
      ).toBe("ok");
    });

    it("lets only one of two simultaneous edits through", async () => {
      await seed({ nextOn: "2027-02-05" });
      const results = await Promise.all([
        updateRule(db, "r1", 0, { ...edited, amountCents: 6000 }, TODAY),
        updateRule(db, "r1", 0, { ...edited, amountCents: 7000 }, TODAY),
      ]);
      expect(results.sort()).toEqual(["ok", "stale"]);
    });

    it("posts old terms when an edit races the posting", async () => {
      await seed();
      const [summary, change] = await Promise.all([
        postDueExpenses(db, TODAY),
        updateRule(db, "r1", 0, edited, TODAY),
      ]);
      expect(summary.posted).toBe(1);
      expect(["pending", "stale"]).toContain(change);
      expect((await entries())[0].amountCents).toBe(4500);
    });

    it("refuses every stale change", async () => {
      await seed({ nextOn: "2027-02-05", revision: 3 });
      expect(await updateRule(db, "r1", 2, edited, TODAY)).toBe("stale");
      expect(await pauseRule(db, "r1", 2)).toBe("stale");
      expect(await resumeRule(db, "r1", 2, TODAY)).toBe("stale");
      expect(await deleteRule(db, "r1", 2)).toBe("stale");
      expect(await ruleOf()).toMatchObject({ revision: 3, active: true });
    });

    it("reports a rule that no longer exists", async () => {
      expect(await pauseRule(db, "gone", 0)).toBe("missing");
    });

    it("skips paused months on resume", async () => {
      await seed({ nextOn: "2027-02-05" });
      expect(await pauseRule(db, "r1", 0)).toBe("ok");
      expect((await postDueExpenses(db, "2027-04-05")).posted).toBe(0);
      expect(await resumeRule(db, "r1", 1, "2027-04-05")).toBe("ok");
      expect(await ruleOf()).toMatchObject({
        active: true,
        nextOn: "2027-05-05",
        revision: 2,
      });
      expect((await postDueExpenses(db, "2027-04-05")).posted).toBe(0);
      expect((await postDueExpenses(db, "2027-05-05")).posted).toBe(1);
    });

    it("restarts a late rule from its next future date", async () => {
      await seed({ nextOn: "2026-10-05" });
      expect(await resumeRule(db, "r1", 0, TODAY)).toBe("ok");
      expect((await ruleOf()).nextOn).toBe("2027-02-05");
      expect(await entries()).toEqual([]);
    });

    it("keeps entries and their due date when the rule is deleted", async () => {
      await seed();
      await postDueExpenses(db, TODAY);
      expect(await deleteRule(db, "r1", 1)).toBe("ok");
      expect(await entries()).toEqual([
        expect.objectContaining({
          amountCents: 4500,
          recurringExpenseId: null,
          recurringDueOn: TODAY,
        }),
      ]);
    });
  });

  it("has database checks against impossible rules", async () => {
    await seed();
    for (const bad of [
      "amount_cents = 0",
      "interval_months = 0",
      "day_of_month = 0",
      "day_of_month = 32",
    ]) {
      await expect(
        sql.unsafe(`UPDATE recurring_expense SET ${bad}`),
      ).rejects.toThrow("violates check constraint");
    }
  });
});
