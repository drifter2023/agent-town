#!/bin/sh
# Builds the page and refreshes test/page.js (the page's script, as the harness extracts it).
cd "$(dirname "$0")" && sh build.sh && node -e "const fs=require('fs');const h=fs.readFileSync('agent-town-prototype.html','utf8');fs.writeFileSync('test/page.js',h.slice(h.indexOf('<script>')+8,h.lastIndexOf('</script>')));" && node --check test/page.js
