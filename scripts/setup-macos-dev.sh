#!/usr/bin/env bash
set -euo pipefail
[[ "$(uname -s)" == "Darwin" ]] || { echo "setup:mac:dev must run on macOS." >&2; exit 1; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
node scripts/prepare-vlc.js --current
node scripts/build-native-current.js
echo
echo "poagitMusic development runtime is ready. Run: npm start"
