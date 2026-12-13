"""Генерация манифеста файлов в процессе сборки. Запуск из корня проекта."""

import hashlib
import json
from pathlib import Path

root = Path("web")
worker = Path("ops/worker.js").read_text()
files = sorted(
    p
    for p in root.rglob("*")
    if p.is_file() and p.name not in {"sw.js", ".DS_Store", "LICENSE.txt"}
)
assets = ["/" + p.relative_to(root).as_posix() for p in files]
digest = hashlib.sha256(worker.encode() + json.dumps(assets).encode())
for file in files:
    digest.update(file.read_bytes())
version = "mb-static-" + digest.hexdigest()[:16]
(root / "sw.js").write_text(
    f'const version="{version}",assets={json.dumps(assets)};\n' + worker
)
print(version)
