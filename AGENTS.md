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
  boot. Drizzle stores each file's hash but never compares it. It runs only the
  migrations whose `when` in `drizzle/meta/_journal.json` is later than the last
  one applied. So **editing an applied migration is silently ignored**, and
  databases drift apart. Regenerating one gives it a new `when`, so it runs again
  and the container fails to start.
- **A migration is frozen once it reaches staging**, meaning as soon as it is on
  `main`. Any later change is a new migration.
- If a generated migration contains `DROP`, `TRUNCATE`, or a destructive column
  rewrite, hand-audit and rewrite it before it ever reaches `main`.

## Recurring rules write on their own

The server posts due recurring expenses at boot and every hour. **Starting the
server on any copy of the database writes to that copy**, whether from an image,
`npm run dev` or `npm start`.

- Set `RECURRING_POSTING=off` before starting on restored data, or fingerprints
  will differ.
- Before re-releasing after a rollback, set it in Dokploy first, and deploy. On
  the Récurrences page, check every active rule whose next date is **today or
  earlier** (marked « Échéance aujourd'hui » or « En retard »). If its expense
  was typed by hand meanwhile, restart the rule if it is late, or pause then
  resume it: both skip today and the past. Only then remove the switch and
  redeploy. Otherwise that expense is posted twice.
- After changing the posting code or its tables, run the database tests, which
  `npm test` skips: `TEST_DATABASE_URL=<throwaway Postgres> npm run
  test:integration`.
- Never drop `recurring_expense` or the `recurring_*` columns of `transaction`.

## Adding a new propriétaire rewrites every past balance

**Open problem. Do not add a cost-sharing member to production until it is
solved.** This is not a bug to fix in passing — it needs a decision first.

Shares are computed at read time: `computeBalances` divides the *entire*
history by however many cost-sharing members exist **right now**. There is no
record of who held a share when a given expense was made.

So adding a fifth propriétaire silently re-splits three years of expenses ÷5
instead of ÷4 — retroactively. Every balance on the dashboard changes, nobody
is told, and the numbers people already settled against are quietly wrong.
Removing one, or flipping an existing member between Propriétaire and Complice,
does the same in reverse. Nothing warns you; the balances still sum to zero,
which is exactly what makes it dangerous.

This is safe today only because the four propriétaires were seeded before any
transaction existed and the split has never changed. `user.shares_costs` does
**not** solve it — that flag says who shares costs *now*, not since when. It is
what makes a Complice safe to add (they take no share at all, so no
denominator changes), and nothing more.

Whoever tackles this will need some notion of a share-holding period —
e.g. `sharesFrom` / `sharesUntil` on the member, with `computeBalances`
selecting the denominator per transaction date. Then every past balance stays
exactly as it was. Until that exists, the capital split is effectively frozen.

## Deploy topology

- Push to `main` → deploys **staging** only.
- Pushing a **git tag** → deploys **production**. Never tag without Pierre asking.
- Production DB and uploads live on named Docker volumes outside the containers.
  A redeploy must never recreate them.
- Before any risky schema change, take a backup first — the verified recipe is a
  `pg_dump -Fc` inside the postgres container plus a `tar` of the `uploads`
  volume, and a dump is only a backup once it has been test-restored.
