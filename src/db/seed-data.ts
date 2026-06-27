/**
 * Dev-only sample data: ensures the sample members exist, then wipes
 * transactions/settlements and inserts a realistic scenario.
 * Run with: npm run db:seed-data
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { db } from "./index";
import * as schema from "./schema";
import { user, transaction, settlement, booking } from "./schema";

const seedAuth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: { enabled: true },
  plugins: [admin()],
});

/** Create a member if absent; return its id. */
async function ensureMember(name: string, email: string): Promise<string> {
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email));
  if (existing) return existing.id;
  await seedAuth.api.signUpEmail({
    body: { name, email, password: "chalet-member-dev" },
  });
  const [created] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email));
  return created.id;
}

async function main() {
  const pierre = await ensureMember("Pierre", "pierre@chalet.local");
  const camille = await ensureMember("Camille", "camille@chalet.local");
  const lea = await ensureMember("Léa", "lea@chalet.local");
  const hugo = await ensureMember("Hugo", "hugo@chalet.local");

  // Reset
  await db.delete(booking);
  await db.delete(settlement);
  await db.delete(transaction);

  const rows = [
    // expenses
    { kind: "expense", memberId: pierre, amountCents: 120_000, description: "Taxe foncière", categoryId: "taxes", occurredAt: "2026-01-15" },
    { kind: "expense", memberId: camille, amountCents: 24_000, description: "Électricité (hiver)", categoryId: "utilities", occurredAt: "2026-02-03" },
    { kind: "expense", memberId: camille, amountCents: 38_000, description: "Assurance habitation", categoryId: "insurance", occurredAt: "2026-01-20" },
    { kind: "expense", memberId: lea, amountCents: 65_000, description: "Réparation chaudière", categoryId: "repairs", occurredAt: "2026-02-18" },
    { kind: "expense", memberId: hugo, amountCents: 30_000, description: "Charges de copropriété T1", categoryId: "condo_fees", occurredAt: "2026-01-31" },
    { kind: "expense", memberId: hugo, amountCents: 9_000, description: "Ménage après location", categoryId: "cleaning", occurredAt: "2026-03-02" },
    { kind: "expense", memberId: pierre, amountCents: 12_050, description: "Forfaits ski week-end", categoryId: "other", occurredAt: "2026-02-22" },
    // income (rentals)
    { kind: "income", memberId: camille, amountCents: 90_000, description: "Location vacances de Noël", categoryId: "rental_income", occurredAt: "2025-12-28" },
    { kind: "income", memberId: pierre, amountCents: 110_000, description: "Location février", categoryId: "rental_income", occurredAt: "2026-02-14" },
  ] as const;

  await db.insert(transaction).values(rows.map((r) => ({ ...r })));

  // One sample settlement
  await db.insert(settlement).values({
    fromUserId: hugo,
    toUserId: pierre,
    amountCents: 20_000,
    note: "Acompte remboursement",
    settledAt: "2026-03-10",
  });

  // Sample bookings (nights model: end date exclusive)
  await db.insert(booking).values([
    { kind: "sejour", memberId: lea, startDate: "2026-02-13", endDate: "2026-02-16", notes: "Week-end ski" },
    { kind: "location", memberId: pierre, startDate: "2026-02-20", endDate: "2026-02-27", renterName: "Famille Martin", priceCents: 110_000, notes: "Vacances de février" },
    { kind: "sejour", memberId: camille, startDate: "2026-04-04", endDate: "2026-04-07" },
  ]);

  console.log(`✓ Seeded ${rows.length} transactions + 1 settlement + 3 bookings.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
