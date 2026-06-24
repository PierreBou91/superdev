/**
 * Seeds the first admin account from ADMIN_* env vars. Idempotent.
 * Run with: npm run db:seed
 *
 * Public sign-up is disabled in the live app (src/lib/auth.ts), so seeding
 * uses a local Better Auth instance with sign-up enabled, then promotes the
 * created user to the "admin" role.
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { db } from "./index";
import * as schema from "./schema";

async function main() {
  const name = process.env.ADMIN_NAME;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error("ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD must be set");
  }

  const existing = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, email));

  if (existing.length > 0) {
    console.log(`✓ Admin "${email}" already exists — nothing to do.`);
    return;
  }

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

  await seedAuth.api.signUpEmail({ body: { name, email, password } });
  await db
    .update(schema.user)
    .set({ role: "admin", emailVerified: true })
    .where(eq(schema.user.email, email));

  console.log(`✓ Created admin account "${email}".`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
