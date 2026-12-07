#!/usr/bin/env bash
# Build the plugin and deploy the three release files into an Obsidian vault.
#
#   ./scripts/deploy.sh                  # installs into <default>/English as a vault
#   ./scripts/deploy.sh --flat           # copies the three files straight into the folder
#   ./scripts/deploy.sh --dest "/path"   # another destination
#   ./scripts/deploy.sh --no-hotreload   # do not write the .hotreload marker
#   SKIP_BUILD=1 ./scripts/deploy.sh     # reuse the existing main.js
#
# A plugin only loads from <vault>/.obsidian/plugins/<id>/, so the default mode
# treats the destination as a vault root and installs there. Use --flat when you
# just want the artifacts in a folder (for inspection, upload, or manual copying).
set -euo pipefail

DEST="/Users/dongyuhang/Library/Mobile Documents/iCloud~md~obsidian/Documents/English"
MODE="vault"
HOTRELOAD=1

while [ "$#" -gt 0 ]; do
  case "$1" in
    --flat) MODE="flat"; shift ;;
    --no-hotreload) HOTRELOAD=0; shift ;;
    --dest)
      [ "$#" -ge 2 ] || { echo "error: --dest needs a path" >&2; exit 2; }
      DEST="$2"; shift 2 ;;
    -h|--help)
      sed -n '2,14p' "$0"; exit 0 ;;
    *)
      echo "error: unknown argument: $1" >&2; exit 2 ;;
  esac
done

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
ID="$(node -p "require('./manifest.json').id")"
NAME="$(node -p "require('./manifest.json').name")"

if [ ! -d "$DEST" ]; then
  echo "error: destination does not exist: $DEST" >&2
  echo "create it in Obsidian first, or pass --dest" >&2
  exit 1
fi

if [ "${SKIP_BUILD:-0}" != "1" ]; then
  npm run build
fi

if [ "$MODE" = "flat" ]; then
  TARGET="$DEST"
else
  TARGET="$DEST/.obsidian/plugins/$ID"
fi

mkdir -p "$TARGET"
cp manifest.json main.js styles.css "$TARGET/"

# pjeby/hot-reload watches plugin folders that contain this empty marker,
# so a save shows up in an open vault without toggling the plugin.
if [ "$HOTRELOAD" = "1" ] && [ "$MODE" = "vault" ]; then
  : > "$TARGET/.hotreload"
fi

echo
echo "deployed → $TARGET"
ls -lh "$TARGET" | sed 's/^/  /'

if [ "$MODE" = "flat" ]; then
  cat <<EOF

Flat copy: these files are not loadable from here. To load them in Obsidian,
move them to <vault>/.obsidian/plugins/$ID/ (or rerun without --flat).
EOF
else
  cat <<EOF

Next: open "$DEST" as a vault in Obsidian → Settings → Community plugins →
turn off Restricted mode → enable "$NAME".
EOF
fi
