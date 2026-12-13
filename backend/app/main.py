import logging
import os

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from . import admin, auth, progress

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
origin = os.environ["ORIGIN"]
for router in [auth.router, admin.router, admin.admin, progress.router]:
    app.include_router(router, prefix="/api")


@app.exception_handler(RequestValidationError)
async def invalid(request, error):
    return JSONResponse({"detail": "Проверьте значения и длину полей."}, 422)


@app.middleware("http")
async def protection(request: Request, call_next):
    if request.method not in {"GET", "HEAD"}:
        if (
            request.headers.get("origin") != origin
            or request.headers.get("x-memoryboost") != "1"
        ):
            return JSONResponse({"detail": "Обновите страницу и повторите действие."}, 403)
    try:
        response = await call_next(request)
    except UnicodeError:
        return JSONResponse({"detail": "Проверьте символы в тексте."}, 422)
    except ValueError:
        return JSONResponse({"detail": "Некорректное значение поля."}, 422)
    except Exception as exc:
        # Не записываем в журнал параметры SQL, запросы или персональные данные.
        logging.error("Ошибка обработки %s (%s)", request.method, type(exc).__name__)
        return JSONResponse({"detail": "Ошибка сервера. Попробуйте позже."}, 500)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/health")
def health(conn: auth.Connection):
    conn.execute("SELECT 1 FROM games LIMIT 1")
    return {"ok": True}


@app.get("/api/access", status_code=204)
def access(request: Request, user: auth.User):
    # Nginx передаёт исходный адрес при прямом открытии закрытой страницы.
    if request.headers.get("x-page", "").startswith("/admin"):
        auth.administrator(user)
