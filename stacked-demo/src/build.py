#!/usr/bin/env python3
"""Join the page source and the stacks into one self-contained HTML file.

    python3 stacked-demo/src/build.py            # page only, from stacks/ as they are
    python3 stacked-demo/src/build.py --stacks   # redraw and recarve the stacks first (needs Pillow + NumPy)

Writes stacked-demo/agent-town-stacked-block.html. Set PYTHONDONTWRITEBYTECODE=1 to keep
__pycache__ out of the repo.
"""
from __future__ import annotations

import base64
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEMO = HERE.parent
OUT = DEMO / "agent-town-stacked-block.html"
DEFAULT_PITCH = "town"


def data_uri(p: Path) -> str:
    return "data:image/png;base64," + base64.b64encode(p.read_bytes()).decode("ascii")


def main() -> None:
    if "--stacks" in sys.argv:
        subprocess.run([sys.executable, "-B", str(HERE / "make_stacks.py")], check=True)
    stacks = DEMO / "stacks"
    meta = json.loads((stacks / "stacks.json").read_text())
    layout = json.loads((HERE / "layout.json").read_text())
    images = {name: {"col": data_uri(stacks / f"{name}.png"), "nrm": data_uri(stacks / f"{name}_n.png")} for name in meta}
    data = {"layout": layout, "meta": meta, "images": images, "defaultPitch": DEFAULT_PITCH}
    page = (HERE / "page.html").read_text()
    for marker, text in (
        ("/*__DATA__*/", "window.STACK_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"),
        ("/*__CORE__*/", (HERE / "stack-core.js").read_text()),
        ("/*__APP__*/", (HERE / "app.js").read_text()),
    ):
        assert page.count(marker) == 1, marker
        page = page.replace(marker, text)
    OUT.write_text(page)
    print(f"{OUT.relative_to(DEMO.parent)}: {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
