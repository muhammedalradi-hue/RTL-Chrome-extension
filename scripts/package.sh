#!/usr/bin/env bash
# يبني حزمة Zip جاهزة للرفع على Chrome Web Store: ملفات الإضافة فقط،
# دون المستودع والوثائق ونصوص المتجر.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./manifest.json').version")
OUT="release/mango-tools-${VERSION}.zip"
mkdir -p release
rm -f "$OUT"
FILES=(manifest.json background.js storage.js classify.js magic.js fill.js panel.js content.js content.css options.html options.css options.js popup.html popup.css popup.js icons _locales)
if command -v zip >/dev/null; then
  zip -q -X -r "$OUT" "${FILES[@]}" -x '*.DS_Store' '*/.*'
else
  # على Windows لا يوجد zip، وtar المرفق بالنظام يكتب Zip.
  /c/Windows/System32/tar.exe -a -c -f "$OUT" --exclude '.*' "${FILES[@]}"
fi
echo "$OUT"
unzip -l "$OUT"
