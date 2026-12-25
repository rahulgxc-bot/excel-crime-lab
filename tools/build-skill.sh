#!/usr/bin/env bash
# Copies the shared scanner into the Claude skill and packs excel-scan.zip for uploading to claude.ai.
# Run it after any change to js/scan-core.js, vendor/ or plugin/. tests/skill.test.js fails if you forget.
set -euo pipefail
cd "$(dirname "$0")/.."
skill=plugin/skills/excel-scan
mkdir -p "$skill/scripts/vendor"
cp js/scan-core.js "$skill/scripts/scan-core.js"
cp vendor/xlsx.full.min.js vendor/LICENSE-sheetjs.txt "$skill/scripts/vendor/"
cp LICENSE "$skill/LICENSE.txt"
rm -f excel-scan.zip
(cd plugin/skills && find excel-scan -type f | LC_ALL=C sort | zip -q -X ../../excel-scan.zip -@)
echo "built excel-scan.zip"
