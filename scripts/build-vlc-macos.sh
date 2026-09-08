#!/usr/bin/env bash
set -euo pipefail

[[ "$(uname -s)" == "Darwin" ]] || { echo "This source-build script must run on macOS." >&2; exit 1; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VLC_SOURCE_DIR="${VLC_SOURCE_DIR:-${1:-}}"
if [[ -z "$VLC_SOURCE_DIR" || ! -f "$VLC_SOURCE_DIR/extras/package/macosx/build.sh" ]]; then
  echo "Usage: VLC_SOURCE_DIR=/path/to/vlc $0" >&2
  exit 1
fi
VLC_SOURCE_DIR="$(cd "$VLC_SOURCE_DIR" && pwd)"
EXPECTED_COMMIT="$(cat "$ROOT/third_party/vlc-headers/VLC_COMMIT")"
ACTUAL_COMMIT="$(git -C "$VLC_SOURCE_DIR" rev-parse HEAD 2>/dev/null || true)"
if [[ "$ACTUAL_COMMIT" != "$EXPECTED_COMMIT" ]]; then
  echo "VLC source must be pinned to $EXPECTED_COMMIT (found ${ACTUAL_COMMIT:-unknown})." >&2
  exit 1
fi
BUILDROOT="$ROOT/.vlc-build/macos"
rm -rf "$BUILDROOT"
mkdir -p "$BUILDROOT"

add_rpath_if_missing() {
  local file="$1" rpath="$2"
  if ! otool -l "$file" | grep -Fq "path $rpath "; then
    chmod u+w "$file"
    install_name_tool -add_rpath "$rpath" "$file"
  fi
}

collect_runtime() {
  local node_arch="$1" appdir="$2" out="$ROOT/vendor/vlc-runtime/darwin-$node_arch"
  rm -rf "$out"; mkdir -p "$out/plugins"
  local libdir="$appdir/Contents/Frameworks"
  local plugins="$libdir/plugins"
  [[ -f "$libdir/libvlc.dylib" ]] || { echo "Missing libvlc.dylib in $libdir" >&2; exit 1; }
  [[ -f "$libdir/libvlccore.dylib" ]] || { echo "Missing libvlccore.dylib in $libdir" >&2; exit 1; }
  [[ -d "$plugins" ]] || { echo "Missing VLC plugins in $plugins" >&2; exit 1; }

  # Keep every Framework dylib because individual VLC plugins can link against
  # contrib libraries that sit beside libvlc/core.
  find "$libdir" -maxdepth 1 \( -type f -o -type l \) -name '*.dylib' -exec cp -aL {} "$out/" \;
  cp -aRL "$plugins"/. "$out/plugins/"
  if [[ -d "$appdir/Contents/Resources/share" ]]; then
    cp -aRL "$appdir/Contents/Resources/share" "$out/share"
  fi

  local lib plugin
  for lib in "$out"/*.dylib; do
    [[ -f "$lib" ]] || continue
    add_rpath_if_missing "$lib" '@loader_path'
  done
  while IFS= read -r -d '' plugin; do
    add_rpath_if_missing "$plugin" '@loader_path/..'
  done < <(find "$out/plugins" -type f -name '*.dylib' -print0)

  cat > "$out/.poagit-vlc-runtime.json" <<JSON
{"vlcCommit":"$EXPECTED_COMMIT","source":"local source build"}
JSON
}

for arch in arm64 x86_64; do
  build="$BUILDROOT/$arch"
  mkdir -p "$build"
  pushd "$build" >/dev/null
  bash "$VLC_SOURCE_DIR/extras/package/macosx/build.sh" -a "$arch" -d -g a
  appdir="$(find "$build" -maxdepth 3 -type d -name VLC.app | head -1)"
  [[ -d "$appdir" ]] || { echo "VLC.app not produced for $arch" >&2; exit 1; }
  if [[ "$arch" == "x86_64" ]]; then node_arch=x64; else node_arch=arm64; fi
  collect_runtime "$node_arch" "$appdir"
  popd >/dev/null
done

echo "macOS VLC runtimes ready in vendor/vlc-runtime/darwin-{arm64,x64}"
