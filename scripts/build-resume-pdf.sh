#!/usr/bin/env bash
# Rebuild resume.pdf from resume.html with headless Chrome.
# Run it after every edit to resume.html:
#
#   scripts/build-resume-pdf.sh
#
# Override the browser with CHROME=/path/to/chrome.
set -euo pipefail

cd "$(dirname "$0")/.."

CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
if [ ! -x "$CHROME" ]; then
    echo "Chrome not found at: $CHROME (set CHROME=/path/to/chrome)" >&2
    exit 1
fi

# Page size and margins come from the @page rule in resume.html.
# The virtual time budget gives the web font time to load before printing.
"$CHROME" --headless=new --disable-gpu --no-pdf-header-footer \
    --virtual-time-budget=10000 \
    --print-to-pdf="$PWD/resume.pdf" \
    "file://$PWD/resume.html" 2>/dev/null

echo "Wrote resume.pdf"
