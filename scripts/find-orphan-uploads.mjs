// Lists stored files that no `attachment` row references, and deletes NOTHING.
//
// Orphans are invisible from the app: unreachable by the attachment route and
// skipped by the ZIP export. They can be left behind by a database restore, or
// by the pre-fix behaviour where deleting a transaction cascaded its attachment
// rows away without removing the blobs.
//
// Usage (inside the app container, which has DATABASE_URL and the volume):
//   node scripts/find-orphan-uploads.mjs
import { promises as fs } from "node:fs";
import path from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const root = path.resolve(process.env.UPLOADS_DIR ?? "./uploads");

/** Every file under `dir`, as paths relative to `root`. */
async function walk(dir) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
  const found = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await walk(full)));
    else if (entry.isFile()) found.push(path.relative(root, full));
  }
  return found;
}

const sql = postgres(url, { max: 1 });
try {
  const rows = await sql`select storage_key from attachment`;
  const referenced = new Set(rows.map((r) => r.storage_key));

  const files = await walk(root);
  const orphans = files.filter((f) => !referenced.has(f));

  console.log(`Uploads root:      ${root}`);
  console.log(`Files on disk:     ${files.length}`);
  console.log(`Attachment rows:   ${referenced.size}`);
  console.log(`Orphaned files:    ${orphans.length}`);

  if (orphans.length > 0) {
    let total = 0;
    console.log("");
    for (const rel of orphans.sort()) {
      const { size } = await fs.stat(path.join(root, rel));
      total += size;
      console.log(`  ${(size / 1024).toFixed(1).padStart(9)} KB  ${rel}`);
    }
    console.log(`\nTotal reclaimable: ${(total / 1024 / 1024).toFixed(2)} MB`);
    console.log("Nothing was deleted — this script is read-only.");
  }

  // Reported for completeness: rows whose file is missing are the opposite
  // problem, and would surface as a 404 in the attachment preview.
  const missing = [...referenced].filter((k) => !files.includes(k));
  if (missing.length > 0) {
    console.log(`\nRows pointing at a missing file: ${missing.length}`);
    for (const key of missing) console.log(`  ${key}`);
  }
} finally {
  await sql.end();
}
