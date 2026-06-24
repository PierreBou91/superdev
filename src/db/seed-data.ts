/**
 * Dev-only sample data: wipes transactions/settlements and inserts a realistic
 * scenario across the seeded members. Run with: npm run db:seed-data
 */
import { db } from "./index";
import { user, transaction, settlement } from "./schema";

async function main() {
  const members = await db
    .select({ id: user.id, email: user.email })
    .from(user);
  const byEmail = Object.fromEntries(members.map((m) => [m.email, m.id]));

  const pierre = byEmail["pierre@chalet.local"];
  const camille = byEmail["camille@chalet.local"];
  const lea = byEmail["lea@chalet.local"];
  const hugo = byEmail["hugo@chalet.local"];

  if (!pierre || !camille || !lea || !hugo) {
    throw new Error(
      "Expected members not found. Run db:seed and create Camille/Léa/Hugo first.",
    );
  }

  // Reset
  await db.delete(settlement);
  await db.delete(transaction);

  const rows = [
    // expenses
    { kind: "expense", memberId: pierre, amountCents: 120_000, description: "Taxe foncière", category: "taxes", occurredAt: "2026-01-15" },
    { kind: "expense", memberId: camille, amountCents: 24_000, description: "Électricité (hiver)", category: "utilities", occurredAt: "2026-02-03" },
    { kind: "expense", memberId: camille, amountCents: 38_000, description: "Assurance habitation", category: "insurance", occurredAt: "2026-01-20" },
    { kind: "expense", memberId: lea, amountCents: 65_000, description: "Réparation chaudière", category: "repairs", occurredAt: "2026-02-18" },
    { kind: "expense", memberId: hugo, amountCents: 30_000, description: "Charges de copropriété T1", category: "condo_fees", occurredAt: "2026-01-31" },
    { kind: "expense", memberId: hugo, amountCents: 9_000, description: "Ménage après location", category: "cleaning", occurredAt: "2026-03-02" },
    { kind: "expense", memberId: pierre, amountCents: 12_050, description: "Forfaits ski week-end", category: "other", occurredAt: "2026-02-22" },
    // income (rentals)
    { kind: "income", memberId: camille, amountCents: 90_000, description: "Location vacances de Noël", category: "rental_income", occurredAt: "2025-12-28" },
    { kind: "income", memberId: pierre, amountCents: 110_000, description: "Location février", category: "rental_income", occurredAt: "2026-02-14" },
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

  console.log(`✓ Seeded ${rows.length} transactions + 1 settlement.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
