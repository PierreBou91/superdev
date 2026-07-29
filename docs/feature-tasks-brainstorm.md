# Feature backlog — the flat's to-do list ("Buy this / Repair that")

Status: **brainstormed, not started.** Parked on 2026-07-30 while the
non-shareholder participant flag (`user.sharesCosts`) ships first.

Pierre's original framing: a way to list what has to be done for the flat —
create tasks with a description, reorder them by priority, mark them done, and
keep some history of who did what.

Nothing below is decided except where it says "decided".

---

## Two decisions needed before this can be planned

### 1. History: row fields, or an append-only event table?

- **Row fields** — `createdBy/createdAt` + `resolvedBy/resolvedAt` on the task
  row; resolved tasks stay visible in a "Fait" section. Covers ~95% of what
  anyone would actually look at. Cheap.
- **`task_event` table** — append-only rows for created / renamed / reassigned /
  status-changed, with actor + timestamp. Gives a real activity feed
  ("Marie a coché *Réparer le volet*").

The argument for doing the event table on day one even though it's more than v1
needs: **history cannot be backfilled.** If the feed is wanted in a year, this
year's events simply won't exist. It's ~20 lines, append-only (so no data-loss
surface), and it fits the project's "data must never be lost" rule. The
suggested compromise is to write events from the start and render only the
simple view until the feed is actually wanted.

### 2. Ordering: real drag-and-drop, or priority buckets + arrows?

Pierre asked for "reorder tasks for priority". The pushback: manual ordering of
a 30–40 item list goes stale fast, and drag-and-drop on a phone — which is where
this app gets used, standing in the flat noticing a broken blind — is
unpleasant. Proposed instead:

- a small priority bucket (`Urgent` / `Bientôt` / `Un jour`), which is usually
  what "priority" actually means, plus
- up/down arrows to order *within* a bucket — no library, thumb-friendly.

Either way the storage is an integer `position` renumbered wholesale on each
move, exactly like `category.position`. For ~30 rows that's one cheap statement
and no fractional-index cleverness. Concurrent reorders are last-write-wins,
which is harmless here.

---

## Shape that seems right (subject to the two decisions above)

New `task` table, additive `CREATE TABLE` — zero risk to existing data.

- `status`: `open | done | dropped`, **not** a boolean. "On a décidé de ne pas
  le faire" is real information in a family; a checkbox throws it away and
  someone re-adds "acheter un lave-vaisselle" six months later. (The tempting
  alternative — `doneAt` nullable, done = not-null — is elegant and needs no
  enum, but can't express *dropped*.)
- `resolvedBy` / `resolvedAt` alongside the status.
- `assigneeId` nullable — "je m'en occupe" stops two people buying the same lamp.
- `notes` free text, single field like `booking.notes`. A comment thread is a
  whole separate feature; notes cover "quel modèle ?".
- `position` integer, as above.

### The money bridge — the part worth selling

A task like *"Acheter un aspirateur"* is a future expense. Two small additions
turn the list from a notepad into something that earns its place in a finance
app:

- **`estimatedCostCents`** (nullable) → the open list totals into a *budget
  prévisionnel*: "il reste 1 240 € de travaux prévus". That's the number four
  siblings need when deciding what to fund this year.
- **"Créer la dépense"** on completion, prefilled with the task title and
  estimate — exactly the booking→income bridge pattern that already exists, so
  it will feel native.

Deliberately **not** in v1: a hard `task ↔ transaction` foreign key. The prefill
delivers most of the value with zero coupling to the money tables. The FK is one
nullable column later if "what did the sofa actually cost" becomes a question.

### Permissions — a deliberate divergence

Tasks are collective. *Anyone* should be able to complete or reorder
"Réparer le volet"; it isn't the creator's property. Only editing the title and
deleting should be creator-or-admin. This intentionally breaks the
`canMutateOwned` habit the rest of the app follows (transactions, bookings), so
it needs to be stated explicitly wherever it lands in `src/lib/authz.ts`.

Note the interaction with the participant flag: task management is **not**
share-gated, so a `sharesCosts: false` participant manages tasks like anyone
else. That was an explicit requirement.

### Out of scope, named so they aren't forgotten

- **Recurring / seasonal chores** (déneigement, ramonage annuel). Real for an
  Alpine flat, but a scheduling model is its own feature.
- **Room or zone tagging** (Cuisine / Salon / Extérieur). Possibly handy, not
  worth the field yet.
- **Comment threads** — see `notes` above.

### UI placement problem

`src/components/app-shell.tsx` already carries 5 nav items plus Administration.
A sixth will crowd the mobile bar, so this feature needs a nav grouping
decision, not just a new route. Candidate French names discussed: "À faire",
"Travaux", "Chantiers".
