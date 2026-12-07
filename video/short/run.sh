#!/bin/zsh
# Builds the portrait short end to end: captures the app, composes the music, renders frames, encodes out/slides-short.mp4.
# usage: ./run.sh [path to a Chromium-based browser binary]   (default: Helium)
set -e
cd "$(dirname "$0")"
BROWSER="${1:-/Applications/Helium.app/Contents/MacOS/Helium}"
PROFILE="$(mktemp -d)"
"$BROWSER" --headless=new --remote-debugging-port=9334 --user-data-dir="$PROFILE" --window-size=1920,1080 \
  --hide-scrollbars --force-device-scale-factor=1 --disable-extensions about:blank >/dev/null 2>&1 &
BPID=$!
trap 'kill $BPID 2>/dev/null; rm -rf "$PROFILE"' EXIT
for i in {1..30}; do curl -s localhost:9334/json/version >/dev/null && break; sleep 0.5; done
node capture.mjs 9334
node music.mjs
node render.mjs 9334
ffmpeg -v error -y -framerate 30 -i out/frames/%05d.jpg -i out/music.wav -map 0:v -map 1:a \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -profile:v high -r 30 \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 -c:a aac -b:a 192k -movflags +faststart -shortest out/slides-short.mp4
echo "done: out/slides-short.mp4"
