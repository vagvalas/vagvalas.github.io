#!/bin/sh
# Renders cv.html to assets/VV_CV.pdf with headless Chrome (separate, temporary profile).
# Usage: _cv/build.sh [output.pdf]      Needs: Google Chrome, macOS sips
set -e
cd "$(dirname "$0")"
page="file://$(pwd | sed 's/ /%20/g')/cv.html"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
chrome() {
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --no-first-run \
    --user-data-dir="$tmp/profile" "$@" 2>/dev/null
}
# 1. the glass as a picture
chrome --hide-scrollbars --window-size=794,1123 --force-device-scale-factor=2.5 --screenshot="$tmp/glass.png" "$page#glass"
sips -s format jpeg -s formatOptions 88 "$tmp/glass.png" --out glass.jpg >/dev/null
# 2. the text on top of it
chrome --no-pdf-header-footer --print-to-pdf="${1:-../assets/VV_CV.pdf}" "$page#print"
