#!/usr/bin/env bash
# Render the 1200×630 link-preview card from scripts/og-image.html with headless Chrome.
#
#   scripts/build-og-image.sh          writes assets/og-image-v1.jpg
#   VERSION=v2 scripts/build-og-image.sh
#
# When the card changes, bump VERSION and update the og:image / twitter:image tags in
# index.html: LinkedIn and WhatsApp cache previews by URL for days, so a new file name
# is what makes them fetch the new card. Then refresh it in the LinkedIn Post Inspector.
#
# Override the browser with CHROME=/path/to/chrome.
set -euo pipefail

cd "$(dirname "$0")/.."

CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
VERSION="${VERSION:-v1}"
OUT="assets/og-image-$VERSION.jpg"

if [ ! -x "$CHROME" ]; then
    echo "Chrome not found at: $CHROME (set CHROME=/path/to/chrome)" >&2
    exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Scale factor 1 keeps the output at 1200×630 on a Retina screen.
# The virtual time budget gives the web fonts time to load.
"$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --window-size=1200,630 --force-device-scale-factor=1 \
    --virtual-time-budget=10000 \
    --screenshot="$TMP/og.png" \
    "file://$PWD/scripts/og-image.html" 2>/dev/null

size="$(sips -g pixelWidth -g pixelHeight "$TMP/og.png" | awk '/pixel/ {print $2}' | paste -sd x -)"
if [ "$size" != "1200x630" ]; then
    echo "Expected 1200x630, got $size" >&2
    exit 1
fi

sips -s format jpeg -s formatOptions 85 "$TMP/og.png" --out "$OUT" >/dev/null
echo "Wrote $OUT ($(du -k "$OUT" | cut -f1) KB)"
