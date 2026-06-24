#!/bin/sh
set -e

# Apply DB migrations, then start the Next.js standalone server.
node scripts/migrate.mjs
exec node server.js
