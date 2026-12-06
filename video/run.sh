#!/bin/zsh
# Builds the encoder, starts a throw-away headless Chromium-based browser, records, and shuts the browser down.
# usage: ./run.sh [path to a Chromium-based browser binary]   (default: Helium, which is what this was made with)
set -e
cd "$(dirname "$0")"
BROWSER="${1:-/Applications/Helium.app/Contents/MacOS/Helium}"
mkdir -p out
[ out/encode -nt encode.swift ] || swiftc -O encode.swift -o out/encode 2>/dev/null
PROFILE="$(mktemp -d)"
"$BROWSER" --headless=new --remote-debugging-port=9333 --user-data-dir="$PROFILE" --window-size=1920,1080 \
  --hide-scrollbars --force-device-scale-factor=1 --disable-extensions about:blank >/dev/null 2>&1 &
BPID=$!
trap 'kill $BPID 2>/dev/null; rm -rf "$PROFILE"' EXIT
for i in {1..30}; do curl -s localhost:9333/json/version >/dev/null && break; sleep 0.5; done
node record.mjs
