#!/usr/bin/env bash
# Builds the static export and prepares it for preview hosting that reserves names
# starting with "_" (moves _next/ to assets/ and rewrites references).
set -euo pipefail
cd "$(dirname "$0")/.."
NEXT_TELEMETRY_DISABLED=1 npx next build
rm -rf preview && cp -r out preview
mv preview/_next preview/assets
rm -f preview/index.txt preview/404.html
grep -rl '_next/' preview | while read -r f; do sed -i 's#_next/#assets/#g' "$f"; done
echo "Preview ready in ./preview"
