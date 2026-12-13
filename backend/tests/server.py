"""Локальный стенд для браузерных тестов с отдельной базой."""

import os
from pathlib import Path

from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.main import app

if os.getenv("MB_TEST") != "1" or not os.getenv("PGDATABASE", "").endswith("_test"):
    raise RuntimeError("Укажите MB_TEST=1 и тестовую базу с суффиксом _test")

web = Path(__file__).resolve().parents[2] / "web"
for directory in ("art", "css", "fonts", "js"):
    app.mount("/" + directory, StaticFiles(directory=web / directory))


@app.get("/{path:path}")
def screen(path: str):
    file = web / (path if path in {"sw.js", "manifest.webmanifest"} else "index.html")
    return FileResponse(file)
