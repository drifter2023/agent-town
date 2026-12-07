#!/bin/sh
# Builds the single-file page from src/ and the shared observer-kit/.
set -e
cd "$(dirname "$0")"
KIT=../observer-kit
for dep in ../pixel-art/pixel-engine.js ../zone-kit/zone-elements.js ../world-map/build/world.js $KIT/shell.html $KIT/observer.css $KIT/strings.js $KIT/lens.js $KIT/observer-ui.js; do
  [ -f "$dep" ] || { echo "missing $dep" >&2; exit 1; }
done
{
  cat src/head.html
  printf '<style>\n'
  cat $KIT/observer.css
  printf '</style>\n\n'
  sed -e '/<!--LOOK-->/{
s/<!--LOOK-->.*//
r src/look.html
a\
      </div>
}' $KIT/shell.html
  printf '\n<script>\n(() => {\n'"'"'use strict'"'"';\n// ---------- art kit (copied from agent-town-kit.html) ----------\n'
  cat src/kitcore.js
  printf '\n// ---------- 8-bit pixel-art engine ----------\n'
  cat ../pixel-art/pixel-engine.js
  printf '\n// ---------- zone kit elements ----------\n'
  cat ../zone-kit/zone-elements.js
  printf '\n// ---------- generated town world (240x168) ----------\nconst __WORLD_NO_STATIC_RESIDENTS__ = true;\n'
  cat ../world-map/build/world.js
  printf '\n// ---------- observer kit: strings, object lens, interface ----------\n'
  cat $KIT/strings.js $KIT/lens.js $KIT/observer-ui.js
  cat src/i18n.js
  cat src/game1.js src/game2.js src/game3.js
  printf '})();\n</script>\n'
} > agent-town-prototype.html
