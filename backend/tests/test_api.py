"""Исполнять в отдельной тестовой БД. На каждый тест создаётся новый пользователь."""

import os
import uuid
from datetime import datetime, timedelta, timezone

import httpx
import pytest

from app.db import connect


@pytest.fixture
def accounts():
    if not os.getenv("MB_TEST"):
        pytest.skip("Не задан MB_TEST")
    assert os.environ["ORIGIN"].split(":")[1] in ("//127.0.0.1", "//localhost")
    ids = []

    def create(admin=False):
        client = httpx.Client(
            base_url=os.environ["ORIGIN"] + "/api/",
            headers={"Origin": os.environ["ORIGIN"], "X-MemoryBoost": "1"},
        )
        data = {"name": "Тест", "login": uuid.uuid4().hex, "password": uuid.uuid4().hex}
        res = client.post("register", json=data)
        assert res.status_code == 201, res.text
        uid = res.json()["id"]
        with connect() as db:
            assert db.execute(
                "SELECT id FROM users WHERE login=%s", (data["login"],)
            ).fetchone() == {"id": uid}
        ids.append(uid)
        if admin:
            with connect() as db:
                db.execute("UPDATE users SET admin=true WHERE id=%s", (uid,))
        return client, uid, data

    yield create
    with connect() as db:
        db.execute("DELETE FROM users WHERE id=ANY(%s)", (ids,))


def test_account(accounts):
    a, uid, data = accounts()
    assert a.post("register", json=data).status_code == 409
    assert a.get("admin").status_code == 403
    assert a.post("logout").is_success
    assert a.get("state").json()["user"] is None
    assert a.post("login", json={**data, "password": uuid.uuid4().hex}).status_code == 401
    assert a.post("login", json=data).is_success
    assert a.put(
        "profile", json={"name": "Анна", "theme": "dark", "reminders": True, "admin": True}
    ).is_success
    user = a.get("state").json()["user"]
    assert user["name"] == "Анна" and not user["admin"]
    assert a.post("logout", headers={"Origin": "https://example.invalid"}).status_code == 403


def test_sessions(accounts):
    a, uid, _ = accounts()
    b, other, _ = accounts()
    now = datetime.now(timezone.utc)
    data = {
        "id": str(uuid.uuid4()),
        "owner": uid,
        "code": "math",
        "level": 1,
        "started": (now - timedelta(seconds=10)).isoformat(),
        "finished": now.isoformat(),
        "attempts": 5,
        "errors": 0,
        "elapsed": 10000,
    }
    assert b.post("sessions", json=data).status_code == 403
    assert a.post("sessions", json={**data, "level": 11}).status_code == 422
    assert a.post("sessions", json=data).json()["created"]
    assert not a.post("sessions", json=data).json()["created"]
    state = a.get("state").json()
    assert len(state["history"]) == 1 and state["history"][0]["reaction"] == 2000
    assert sum(bool(r["awarded"]) for r in state["badges"]) == 2
    assert [g["level"] for g in state["games"]] == [1, 2, 1]
    assert b.get("state").json()["history"] == []
    assert b.delete("sessions/" + data["id"]).status_code == 404
    second = {
        **data,
        "id": str(uuid.uuid4()),
        "started": now.isoformat(),
        "level": 2,
        "errors": 5,
    }
    assert a.post("sessions", json=second).is_success
    assert a.get("state").json()["games"][1]["level"] == 1
    assert a.delete("sessions/" + second["id"]).is_success
    assert a.get("state").json()["games"][1]["level"] == 2
    assert a.delete("sessions/" + data["id"]).is_success
    assert a.get("state").json()["history"] == []


def test_admin(accounts):
    a, _, _ = accounts()
    b, _, _ = accounts(True)
    message = "Проверка " + uuid.uuid4().hex
    assert a.post("reports", json={"body": message}).is_success
    state = b.get("admin").json()
    key = next(str(r["id"]) for r in state["reports"] if r["body"] == message)
    assert a.put("admin/reports/" + key).status_code == 403
    assert b.put("admin/reports/" + key).is_success
    assert next(r["closed"] for r in b.get("admin").json()["reports"] if str(r["id"]) == key)
    game = state["games"][0]
    assert a.put("admin/games/memory", json=game).status_code == 403
    assert b.put("admin/games/memory", json=game).is_success


def test_parallel_retry(accounts):
    from concurrent.futures import ThreadPoolExecutor

    a, uid, _ = accounts()
    now = datetime.now(timezone.utc)
    data = {
        "id": str(uuid.uuid4()),
        "owner": uid,
        "code": "memory",
        "level": 1,
        "started": (now - timedelta(seconds=10)).isoformat(),
        "finished": now.isoformat(),
        "attempts": 3,
        "errors": 0,
        "elapsed": 10000,
    }
    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(
            pool.map(lambda _: a.post("sessions", json=data).json()["created"], range(5))
        )
    assert results.count(True) == 1
    assert len(a.get("state").json()["history"]) == 1
