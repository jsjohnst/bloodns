#!/usr/bin/env bash
# Builds the pages of the admin interface into the source of the server: their types from the Blood structs,
# the scripts and styles from web/, and both into admin/web_files.blood. Needs Blood and Node.js 22.12 or newer.
set -euo pipefail
cd "$(dirname "$0")/.."

types=$(mktemp)
trap 'rm -f "$types"' EXIT
blood run bloodns.tools.main > "$types"
cp "$types" web/src/props.ts
cd web
[ -d node_modules ] || npm ci --no-audit --no-fund
npm run --silent check
npm run --silent build
cd ..
node scripts/embed-web.mjs
