import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { user } from "@/db/schema";

/**
 * Creates the first admin account from ADMIN_* env vars on a fresh database.
 *
 * Idempotent and self-disabling: it runs on every server boot but exits early
 * the moment any user exists, so after the very first deploy it never touches
 * the data again. If ADMIN_EMAIL/ADMIN_PASSWORD aren't set, it skips silently.
 *
 * Used at runtime (see src/instrumentation.ts) rather than as a CLI script,
 * because the production image is the slim Next.js standalone build without
 * tsx or the TypeScript sources that `npm run db:seed` needs.
 */
export async function bootstrapAdmin(): Promise<void> {
  const name = process.env.ADMIN_NAME ?? "Admin";
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) return; // not configured — nothing to do

  const [anyUser] = await db.select({ id: user.id }).from(user).limit(1);
  if (anyUser) return; // users already exist — never re-run

  // Public sign-up is disabled on the live app, so use a local instance with
  // sign-up enabled to create the account, then promote it to admin.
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
    .update(user)
    .set({ role: "admin", emailVerified: true })
    .where(eq(user.email, email));

  console.log(`✓ Bootstrapped first admin account: ${email}`);
}
