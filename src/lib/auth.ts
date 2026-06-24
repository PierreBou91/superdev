import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { db, schema } from "@/db";

export const auth = betterAuth({
  appName: "Le Chalet",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    // No email infrastructure in v0: the admin sets the initial password.
    disableSignUp: true,
    minPasswordLength: 8,
  },
  // Roles: "admin" can manage members; everyone else is a "member".
  plugins: [admin({ defaultRole: "member", adminRoles: ["admin"] })],
});

export type Session = typeof auth.$Infer.Session;
