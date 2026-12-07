#!/bin/sh
# Builds the single-file page from src/ parts.
set -e
cd "$(dirname "$0")"
for dep in ../pixel-art/pixel-engine.js ../zone-kit/zone-elements.js ../world-map/build/world.js; do
  [ -f "$dep" ] || { echo "missing $dep" >&2; exit 1; }
done
{
  cat src/head.html
  printf '\n<script>\n(() => {\n'"'"'use strict'"'"';\n// ---------- art kit (copied from agent-town-kit.html) ----------\n'
  cat src/kitcore.js
  printf '\n// ---------- 8-bit pixel-art engine ----------\n'
  cat ../pixel-art/pixel-engine.js
  printf '\n// ---------- zone kit elements ----------\n'
  cat ../zone-kit/zone-elements.js
  printf '\n// ---------- generated town world (240x168) ----------\nconst __WORLD_NO_STATIC_RESIDENTS__ = true;\n'
  cat ../world-map/build/world.js
  cat src/i18n.js
  cat src/game1.js src/game2.js src/game3.js
  printf '})();\n</script>\n'
} > agent-town-prototype.html
