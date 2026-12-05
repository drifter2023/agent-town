#!/bin/sh
# Builds the single-file page from src/ parts.
cd "$(dirname "$0")"
{ cat src/head.html; printf '\n<script>\n(() => {\n'"'"'use strict'"'"';\n// ---------- art kit (copied from agent-town-kit.html) ----------\n'; cat src/kitcore.js; cat src/i18n.js; cat src/game1.js src/game2.js src/game3.js; printf '})();\n</script>\n'; } > agent-town-prototype.html
