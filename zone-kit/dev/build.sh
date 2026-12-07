set -e
D="$(cd "$(dirname "$0")/.." && pwd)"
export D
cat $D/parts/p0.js $D/parts/p[1-9].js $D/parts/pz.js > $D/zone-elements.js
node --check $D/zone-elements.js && echo SYNTAX_OK
{ cat $D/dev/page-head.html; echo; cat $D/../pixel-art/pixel-engine.js; echo; cat $D/dev/kit-core.js; echo; cat $D/zone-elements.js $D/dev/page-tail.js; echo '</script>'; } > $D/agent-town-zone-kit.html
python3 - <<'PY'
import re
import os
D=os.environ['D']
s=open(D+'/agent-town-zone-kit.html').read()
open(D+'/dev/page-script.js','w').write(re.search(r'<script>\n(.*)</script>',s,re.S).group(1))
assert s.startswith('<title>Agent Town Zone Kit</title>\n<meta name="claude:viewport-fit-sides" content="cover">')
assert not re.search(r'<!doctype|<html\b|<head\b|<body\b|<script src', s, re.I)
PY
node --check $D/dev/page-script.js && echo PAGE_SYNTAX_OK
