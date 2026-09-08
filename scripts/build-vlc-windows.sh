#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VLC_SOURCE_DIR="${VLC_SOURCE_DIR:-${1:-}}"
if [[ -z "$VLC_SOURCE_DIR" || ! -f "$VLC_SOURCE_DIR/extras/package/win32/build.sh" ]]; then
  echo "Usage: VLC_SOURCE_DIR=/path/to/vlc $0" >&2
  echo "Run this from an MSYS2/MinGW environment supported by VLC's win32 build system." >&2
  exit 1
fi
VLC_SOURCE_DIR="$(cd "$VLC_SOURCE_DIR" && pwd)"
EXPECTED_COMMIT="$(cat "$ROOT/third_party/vlc-headers/VLC_COMMIT")"
ACTUAL_COMMIT="$(git -C "$VLC_SOURCE_DIR" rev-parse HEAD 2>/dev/null || true)"
if [[ "$ACTUAL_COMMIT" != "$EXPECTED_COMMIT" ]]; then
  echo "VLC source must be pinned to $EXPECTED_COMMIT (found ${ACTUAL_COMMIT:-unknown})." >&2
  exit 1
fi
OUT="$ROOT/vendor/vlc-runtime/win32-x64"
STAGE="$ROOT/.vlc-build/win32-x64-install"
rm -rf "$OUT" "$STAGE"
mkdir -p "$OUT" "$STAGE"

pushd "$VLC_SOURCE_DIR" >/dev/null
extras/package/win32/build.sh -r -a x86_64 -z -g a -o "$STAGE"
popd >/dev/null

LIBVLC="$(find "$STAGE" -type f -iname 'libvlc.dll' | head -1)"
CORE="$(find "$STAGE" -type f -iname 'libvlccore.dll' | head -1)"
PLUGINS="$(find "$STAGE" -type d -path '*/plugins' | head -1)"
[[ -f "$LIBVLC" && -f "$CORE" && -d "$PLUGINS" ]] || { echo "Could not locate built libVLC runtime in $STAGE" >&2; exit 1; }
cp "$LIBVLC" "$OUT/libvlc.dll"
cp "$CORE" "$OUT/libvlccore.dll"
cp -R "$PLUGINS" "$OUT/plugins"
# Copy adjacent DLL dependencies emitted by the VLC install tree.
find "$(dirname "$LIBVLC")" -maxdepth 1 -type f -iname '*.dll' -exec cp -n {} "$OUT/" \;
echo "Windows VLC runtime ready: $OUT"
