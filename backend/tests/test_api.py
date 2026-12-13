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
    assert a.get("state").json()["user"]["settings"]["theme"] == "system"
    assert a.post("register", json=data).status_code == 409
    assert a.get("admin").status_code == 403
    assert a.post("logout").is_success
    assert a.get("state").status_code == 401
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
    assert [g["level"] for g in state["games"]] == [1, 2] + [1] * 6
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


def test_deletion(accounts):
    a, uid, data = accounts()
    other = httpx.Client(
        base_url=a.base_url, headers={"Origin": os.environ["ORIGIN"], "X-MemoryBoost": "1"}
    )
    assert other.post("login", json=data).is_success
    assert a.post("reports", json={"body": "Проверка удаления"}).is_success
    now = datetime.now(timezone.utc).isoformat()
    row = dict(
        id=str(uuid.uuid4()),
        owner=uid,
        code="math",
        level=1,
        started=now,
        finished=now,
        attempts=5,
        errors=0,
        elapsed=10000,
    )
    assert a.post("sessions", json=row).is_success
    old = data["password"]
    new = uuid.uuid4().hex
    assert a.put("password", json=dict(password=new, new_password=old)).status_code == 403
    assert a.put("password", json=dict(password=old, new_password=new)).is_success
    assert a.post("login", json=data).status_code == 401
    assert a.post("login", json={**data, "password": new}).is_success

    def remove(password, confirm):
        return a.request("DELETE", "account", json=dict(password=password, confirm=confirm))

    assert remove(old, True).status_code == 403
    assert remove(new, False).status_code == 422
    assert remove(new, True).is_success
    assert other.post("sessions", json=row).status_code == 401
    assert a.get("bootstrap").json()["user"] is None
    assert a.post("login", json={**data, "password": new}).status_code == 401
    with connect() as db:
        for table in (
            "users",
            "logins",
            "game_sessions",
            "user_game_progress",
            "reports",
            "user_achievements",
        ):
            column = "id" if table == "users" else "user_id"
            assert not db.execute(f"SELECT 1 FROM {table} WHERE {column}=%s", (uid,)).fetchone()
    replacement = a.post("register", json=data).json()["id"]
    try:
        assert replacement != uid and a.post("sessions", json=row).status_code == 403
    finally:
        with connect() as db:
            db.execute("DELETE FROM users WHERE id=%s", (replacement,))


def test_awards_and_levels(accounts):
    a, uid, _ = accounts()
    initial = a.get("state").json()
    assert len(initial["games"]) == 8 and len(initial["badges"]) == 34
    assert all(not b["awarded"] and b["current"] == 0 for b in initial["badges"])
    start = datetime.now(timezone.utc) - timedelta(days=101)
    games = [g["code"] for g in initial["games"]]
    for i in range(100):
        code = games[i % 8]
        level = min(10, i // 8 + 1)
        n = {
            "memory": level + 2,
            "sequence": 3 * (level + 3),
            "locations": 3 * (level + 2),
            "color": level + 5,
            "schulte": [6, 9, 12, 16, 20, 24, 25, 30, 35, 36][level - 1],
        }.get(code, 5)
        t = (start + timedelta(days=i)).isoformat()
        row = dict(
            id=str(uuid.uuid4()),
            owner=uid,
            code=code,
            level=level,
            started=t,
            finished=t,
            attempts=n,
            errors=0,
            elapsed=n * 1000,
        )
        if i < 8:
            assert a.post("sessions", json={**row, "attempts": n + 1}).status_code == 422
        assert a.post("sessions", json=row).json()["created"]
        if i in (0, 7, 23, 48, 98):
            info = a.get("state").json()
            if i == 0:
                assert info["recommend"] != code
            status = {b["code"]: b for b in info["badges"]}
            assert status["hundred"]["current"] == i + 1 and not status["hundred"]["awarded"]
            assert bool(status["rounds"]["awarded"]) == (i >= 23)
    # Для ста правильных цепочек нужны 20 математических тренировок.
    for j in range(8):
        t = (start + timedelta(days=100, seconds=j)).isoformat()
        assert a.post(
            "sessions",
            json={
                **row,
                "id": str(uuid.uuid4()),
                "started": t,
                "finished": t,
                "code": "math",
                "attempts": 5,
                "elapsed": 5000,
            },
        ).is_success
    final = a.get("state").json()
    assert all(g["level"] == 10 for g in final["games"])
    assert [
        b["code"] for b in final["badges"] if not b["awarded"] or b["current"] != b["target"]
    ] == []


def test_page_access(accounts):
    a, _, _ = accounts()
    assert a.get("access").status_code == 204
    assert a.get("access", headers={"X-Page": "/admin"}).status_code == 403
    a.post("logout")
    assert a.get("access").status_code == 401
    assert a.get("admin").status_code == 401
    assert "level" not in a.get("bootstrap").json()["games"][0]
    assert a.post("sessions", json={}).status_code == 401


def test_read_after_write(accounts):
    a, uid, _ = accounts()
    now = datetime.now(timezone.utc)
    for i in range(25):
        moment = (now - timedelta(seconds=25 - i)).isoformat()
        key = str(uuid.uuid4())
        row = dict(
            id=key,
            owner=uid,
            code="math",
            level=min(10, i + 1),
            started=moment,
            finished=moment,
            attempts=5,
            errors=0,
            elapsed=5000,
        )
        assert a.post("sessions", json=row).json()["created"]
        current = a.get("bootstrap").json()
        assert current["history"][0]["id"] == key
        assert next(g["level"] for g in current["games"] if g["code"] == "math") == min(
            10, i + 2
        )
