#!/bin/sh
# Renders share.html to assets/og.jpg (the picture shown when the site is shared).
# Usage: _share/build.sh [output.jpg]      Needs: Google Chrome, macOS sips
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --no-first-run --user-data-dir="$tmp/p" \
  --hide-scrollbars --window-size=1200,630 --virtual-time-budget=2000 --screenshot="$tmp/s.png" "file://$(pwd | sed 's/ /%20/g')/share.html" 2>/dev/null
sips -s format jpeg -s formatOptions 88 "$tmp/s.png" --out "${1:-../assets/og.jpg}" >/dev/null
