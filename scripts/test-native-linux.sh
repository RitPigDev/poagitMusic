#!/usr/bin/env bash
set -euo pipefail
[[ "$(uname -s)" == "Linux" ]] || { echo "Linux-only native bridge integration test." >&2; exit 1; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NODE_INCLUDE="$(node -p "process.config.variables.nodedir || ''" 2>/dev/null || true)"
if [[ -z "$NODE_INCLUDE" || ! -f "$NODE_INCLUDE/include/node/node_api.h" ]]; then
  NODE_BIN="$(command -v node)"
  NODE_ROOT="$(cd "$(dirname "$NODE_BIN")/.." && pwd)"
  NODE_INCLUDE="$NODE_ROOT"
fi
[[ -f "$NODE_INCLUDE/include/node/node_api.h" ]] || { echo "Could not locate node_api.h" >&2; exit 1; }
mkdir -p "$ROOT/test/fake-vlc-runtime/lib" "$ROOT/test/fake-vlc-runtime/plugins" "$ROOT/build/Release"
g++ -std=c++17 -shared -fPIC -O2 -I"$ROOT/third_party/vlc-headers" "$ROOT/test/fake-libvlc.cpp" -o "$ROOT/test/fake-vlc-runtime/lib/libvlc.so"
g++ -std=c++17 -shared -fPIC -O2 -DNAPI_VERSION=8 -DNODE_GYP_MODULE_NAME=poagit_vlc -I"$NODE_INCLUDE/include/node" -I"$ROOT/third_party/vlc-headers" "$ROOT/native/bridge.cpp" -ldl -o "$ROOT/build/Release/poagit_vlc.node"
node "$ROOT/test/native-integration.js"
node "$ROOT/test/player-controller-test.js"
