#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash -n build.sh
for script in tests/run-java.sh scripts/*.sh; do bash -n "$script"; done
for script in assets/*.js; do node --check "$script"; done
python3 - <<'PY'
import ast
from pathlib import Path
from xml.etree import ElementTree
for file in [Path('integrity.py'),Path('smoke.py'),*Path('tests').glob('*.py')]:
    ast.parse(file.read_text(encoding='utf-8'),filename=str(file))
for file in [Path('AndroidManifest.xml'),Path('tests/device/AndroidManifest.xml'),*Path('res').rglob('*.xml')]:
    ElementTree.parse(file)
PY
python3 integrity.py --check
echo "PASS: shell, JavaScript, Python, Android XML, script integrity"
