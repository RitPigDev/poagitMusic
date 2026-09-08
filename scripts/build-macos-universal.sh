#!/usr/bin/env bash
set -euo pipefail
[[ "$(uname -s)" == "Darwin" ]] || { echo "build:mac must run on macOS." >&2; exit 1; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Download and verify both VideoLAN VLC architectures. They stay separate in
# Resources/vlc so the Universal app selects the matching runtime at launch.
node scripts/prepare-vlc.js --all-mac
for runtime in vendor/vlc-runtime/darwin-arm64 vendor/vlc-runtime/darwin-x64; do
  [[ -f "$runtime/libvlc.dylib" && -f "$runtime/libvlccore.dylib" && -d "$runtime/plugins" ]] || {
    echo "Incomplete VLC runtime: $runtime" >&2; exit 1;
  }
done

TMP="$ROOT/.vlc-build/native"
rm -rf "$TMP"; mkdir -p "$TMP"
build_addon() {
  local arch="$1"
  rm -rf build
  npx node-gyp rebuild --target=25.9.8 --arch="$arch" --dist-url=https://electronjs.org/headers
  cp build/Release/poagit_vlc.node "$TMP/poagit_vlc-$arch.node"
}
build_addon arm64
build_addon x64
mkdir -p build/Release
lipo -create "$TMP/poagit_vlc-arm64.node" "$TMP/poagit_vlc-x64.node" -output build/Release/poagit_vlc.node
lipo -info build/Release/poagit_vlc.node
npx electron-builder --mac --universal
