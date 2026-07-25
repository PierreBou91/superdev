<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Production is live — data must never be lost

Real family data lives in production at `superdevoluy.pbou.dev`. Treat it as
irreplaceable: it is the household's actual accounts, and there is no upstream
source to re-import it from.

## Migrations are additive only

An earlier policy — "recreate the DB from scratch, squash to one migration per
iteration" — applied while this project was pre-production. **That policy is
retired.** Data was already lost once under it.

- **Never** regenerate, rewrite, or squash `drizzle/0000_glossy_ikaris.sql`, and
  never edit a migration that has already been applied.
- New schema changes get a **new** numbered migration. `drizzle-kit generate`
  appends; that is the only accepted shape.
- Why this is not merely stylistic: `scripts/migrate.mjs` runs on every container
  boot and identifies applied migrations **by SHA-256 of the file contents**.
  Editing an applied migration changes its hash, so Drizzle treats it as pending
  and re-runs it against a populated database.
- If a generated migration contains `DROP`, `TRUNCATE`, or a destructive column
  rewrite, hand-audit and rewrite it before it ever reaches `main`.

## Deploy topology

- Push to `main` → deploys **staging** only.
- Pushing a **git tag** → deploys **production**. Never tag without Pierre asking.
- Production DB and uploads live on named Docker volumes outside the containers.
  A redeploy must never recreate them.
- Before any risky schema change, take a backup first — the verified recipe is a
  `pg_dump -Fc` inside the postgres container plus a `tar` of the `uploads`
  volume, and a dump is only a backup once it has been test-restored.
