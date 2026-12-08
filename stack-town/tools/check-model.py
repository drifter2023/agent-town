#!/usr/bin/env python3
"""One-command per-model check sheet generator.

Usage:
  PYTHONDONTWRITEBYTECODE=1 python3 stack-town/tools/check-model.py stack-town/models/props/trees.py
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if len(sys.argv) < 2:
    print("Usage: check-model.py <model.py> [more.py ...]", file=sys.stderr)
    sys.exit(2)

sys.exit(subprocess.call([sys.executable, str(HERE / "build-models.py"), *sys.argv[1:]]))
