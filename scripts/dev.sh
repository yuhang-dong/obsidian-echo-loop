#!/usr/bin/env bash
# Watch the sources and push every successful build into the vault, so
# pjeby/hot-reload reloads the plugin without touching Obsidian.
#
#   ./scripts/dev.sh
#   VAULT="/path/to/vault" ./scripts/dev.sh
set -euo pipefail

VAULT="${VAULT:-/Users/dongyuhang/Library/Mobile Documents/iCloud~md~obsidian/Documents/English}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ ! -d "$VAULT" ]; then
  echo "error: vault not found: $VAULT" >&2
  echo "pass VAULT=/path/to/vault" >&2
  exit 1
fi

ID="$(node -p "require('./manifest.json').id")"
echo "watching → $VAULT/.obsidian/plugins/$ID"
VAULT="$VAULT" node esbuild.config.mjs
