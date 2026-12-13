from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StringConstraints

from .auth import Connection, User, administrator

router = APIRouter()
admin = APIRouter(prefix="/admin", dependencies=[Depends(administrator)])


class Issue(BaseModel):
    body: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=5, max_length=1000)
    ]


class Settings(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)
    ]
    base: int = Field(ge=1, le=10)
    active: bool


@router.post("/reports")
def report(data: Issue, conn: Connection, user: User):
    conn.execute("INSERT INTO reports(user_id,body) VALUES(%s,%s)", (user["id"], data.body))
    return {"ok": True}


@admin.get("")
def overview(conn: Connection):
    games = conn.execute("""SELECT g.code,title,description,base_difficulty AS base,is_active AS active,
       count(s.id) AS total,round(avg(reaction_avg_ms)) AS reaction,
       round(100-100.0*sum(errors_count)/nullif(sum(attempts),0)) AS accuracy
       FROM games g LEFT JOIN game_sessions s ON g.id=s.game_id GROUP BY g.id ORDER BY g.id""").fetchall()
    reports = conn.execute(
        "SELECT id,body,created_at,closed FROM reports ORDER BY closed,id DESC"
    ).fetchall()
    return {"games": games, "reports": reports}


@admin.put("/games/{code}")
def edit(code: str, data: Settings, conn: Connection):
    if not conn.execute(
        """UPDATE games SET title=%s,description=%s,base_difficulty=%s,is_active=%s WHERE code=%s""",
        (data.title, data.description, data.base, data.active, code),
    ).rowcount:
        raise HTTPException(404, "Игра не найдена.")
    return {"ok": True}


@admin.put("/reports/{number}")
def resolve(number: int, conn: Connection):
    if not conn.execute("UPDATE reports SET closed=true WHERE id=%s", (number,)).rowcount:
        raise HTTPException(404, "Обращение не найдено.")
    return {"ok": True}
