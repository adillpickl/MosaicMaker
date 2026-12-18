#!/usr/bin/env bash
# Builds the single-file app (index.html) from src/.
set -euo pipefail
cd "$(dirname "$0")"
{ cat src/page.html; echo '<script>'; cat src/core.js; echo '</script>'; echo '<script>'; cat src/ui.js; echo '</script>'; echo '</body></html>'; } > index.html
echo "built index.html ($(wc -c < index.html) bytes)"
