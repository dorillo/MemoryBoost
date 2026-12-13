from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from .adaptation import Session, next_level, score
from .auth import Connection, User, optional
from .awards import badges

router = APIRouter()
HISTORY = """SELECT s.id,g.code,g.title,started_at AS started,finished_at AS finished,
    reaction_avg_ms AS reaction,errors_count AS errors,attempts,difficulty_level AS level,
    score,elapsed FROM game_sessions s JOIN games g ON g.id=s.game_id
    WHERE user_id=%s ORDER BY started_at DESC, s.id DESC"""


@router.get("/bootstrap")
def bootstrap(conn: Connection, user: Annotated[dict | None, Depends(optional)]):
    if user:
        return state(conn, user)
    games = conn.execute(
        "SELECT code,title,description,category FROM games WHERE is_active ORDER BY id"
    ).fetchall()
    return dict(user=None, games=games, history=[], badges=[])


@router.get("/state")
def state(conn: Connection, user: User):
    uid = user["id"]
    games = conn.execute(
        """SELECT code,title,description,category,coalesce(current_difficulty,base_difficulty) AS level
       FROM games g LEFT JOIN user_game_progress p ON p.game_id=g.id AND p.user_id=%s
       WHERE is_active ORDER BY g.id""",
        (uid,),
    ).fetchall()
    history = conn.execute(HISTORY, (uid,)).fetchall()

    # Сначала непройденные игры, затем наименее регулярные и наиболее трудные.
    def priority(game):
        rows = [s for s in history[:12] if s["code"] == game["code"]]
        return len(rows) - sum(s["errors"] / s["attempts"] for s in rows) * 0.75

    pick = min(games, key=priority)["code"] if games else None
    return dict(
        user=user, games=games, history=history, badges=badges(conn, uid), recommend=pick
    )


def refresh(conn, uid, game):
    rows = conn.execute(
        """SELECT difficulty_level AS level,attempts,errors_count AS errors,elapsed,started_at
    FROM game_sessions WHERE user_id=%s AND game_id=%s ORDER BY started_at DESC,id DESC""",
        (uid, game),
    ).fetchall()
    if not rows:
        conn.execute(
            "DELETE FROM user_game_progress WHERE user_id=%s AND game_id=%s", (uid, game)
        )
    else:
        code = conn.execute("SELECT code FROM games WHERE id=%s", (game,)).fetchone()["code"]
        # Воспроизводим порядок тренировок после поздней синхронизации или удаления.
        level = rows[-1]["level"]
        for i in range(len(rows) - 1, -1, -1):
            level = next_level(code, level, rows[i : i + 3])
        conn.execute(
            """INSERT INTO user_game_progress VALUES(%s,%s,%s,%s)
          ON CONFLICT(user_id,game_id) DO UPDATE SET current_difficulty=excluded.current_difficulty,
          last_session_at=excluded.last_session_at""",
            (uid, game, level, rows[0]["started_at"]),
        )
    badges(conn, uid, update=True)


@router.post("/sessions")
def save(data: Session, conn: Connection, user: User):
    uid = user["id"]
    if data.owner != uid:
        raise HTTPException(403, "Результат принадлежит другому пользователю.")
    if not conn.execute("SELECT id FROM users WHERE id=%s FOR UPDATE", (uid,)).fetchone():
        raise HTTPException(401, "Войдите в аккаунт.")
    game = conn.execute(
        "SELECT id,base_difficulty,is_active FROM games WHERE code=%s", (data.code,)
    ).fetchone()
    if conn.execute(
        "SELECT 1 FROM game_sessions WHERE user_id=%s AND id=%s", (uid, data.id)
    ).fetchone():
        return {"created": False}
    if (
        not game["is_active"]
        and not conn.execute(
            "SELECT 1 FROM user_game_progress WHERE user_id=%s AND game_id=%s",
            (uid, game["id"]),
        ).fetchone()
    ):
        raise HTTPException(409, "Игра отключена. Результат останется на устройстве.")
    # Принимаем и сеансы, сыгранные без сети на предыдущем уровне.
    inserted = conn.execute(
        """INSERT INTO game_sessions
       (id,user_id,game_id,started_at,finished_at,reaction_avg_ms,errors_count,attempts,difficulty_level,elapsed,score)
       VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING""",
        (
            data.id,
            uid,
            game["id"],
            data.started,
            data.finished,
            round(data.elapsed / data.attempts),
            data.errors,
            data.attempts,
            data.level,
            data.elapsed,
            score(data.attempts, data.errors, data.level),
        ),
    )
    if inserted.rowcount:
        refresh(conn, uid, game["id"])
    return {"created": bool(inserted.rowcount)}


@router.delete("/sessions/{key}")
def remove(key: UUID, conn: Connection, user: User):
    uid = user["id"]
    if not conn.execute("SELECT id FROM users WHERE id=%s FOR UPDATE", (uid,)).fetchone():
        raise HTTPException(401, "Войдите в аккаунт.")
    row = conn.execute(
        "DELETE FROM game_sessions WHERE user_id=%s AND id=%s RETURNING game_id", (uid, key)
    ).fetchone()
    if not row:
        raise HTTPException(404, "Тренировка не найдена.")
    refresh(conn, uid, row["game_id"])
    return {"ok": True}
