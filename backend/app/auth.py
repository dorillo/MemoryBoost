import hashlib
import os
import secrets
from threading import BoundedSemaphore
from typing import Annotated, Literal

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, StringConstraints, field_validator

from .db import db

router = APIRouter()
# Запись должна стать видимой до отправки ответа и следующего запроса состояния.
Connection = Annotated[object, Depends(db, scope="function")]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=48)]
secure = os.environ["ORIGIN"].startswith("https://")
cookie = "__Host-mb" if secure else "mb"
Token = Annotated[str | None, Cookie(alias=cookie)]
hasher = PasswordHasher(memory_cost=32768, parallelism=1, time_cost=3)
slots = BoundedSemaphore(2)
dummy = hasher.hash(secrets.token_hex(16))


class Credentials(BaseModel):
    login: str = Field(pattern=r"^[A-Za-zА-Яа-яЁё0-9._-]{3,32}$")
    password: str = Field(min_length=8, max_length=128)

    @field_validator("login")
    @classmethod
    def normalize(cls, value):
        return value.lower()

    @field_validator("password")
    @classmethod
    def check_password(cls, value):
        if not value.strip() or "\x00" in value:
            raise ValueError()
        return value


class Registration(Credentials):
    name: Name


class Profile(BaseModel):
    name: Name
    theme: Literal["light", "dark", "system"]
    reminders: bool


def digest(value):
    return hashlib.sha256(value.encode()).digest()


def optional(conn: Connection, token: Token = None):
    if token:
        return conn.execute(
            """SELECT u.id,login,name,settings,admin,expires
           FROM users u JOIN logins l ON l.user_id=u.id
           WHERE digest=%s AND expires>now()""",
            (digest(token),),
        ).fetchone()


def required(user: Annotated[dict | None, Depends(optional)]):
    if not user:
        raise HTTPException(401, "Войдите в аккаунт.")
    return user


User = Annotated[dict, Depends(required)]


def administrator(user: User):
    if not user["admin"]:
        raise HTTPException(403, "Нужны права администратора.")
    return user


def create(conn, data, admin=False):
    with slots:
        hashed = hasher.hash(data.password)
    row = conn.execute(
        """INSERT INTO users(login,password_hash,name,admin)
       VALUES(%s,%s,%s,%s) ON CONFLICT DO NOTHING RETURNING id""",
        (data.login, hashed, data.name, admin),
    ).fetchone()
    if not row:
        raise HTTPException(409, "Этот логин уже занят.")
    return row["id"]


def issue(conn, response, uid, old):
    token = secrets.token_urlsafe(32)
    conn.execute("DELETE FROM logins WHERE expires<=now() OR digest=%s", (digest(old or ""),))
    conn.execute("INSERT INTO logins(digest,user_id) VALUES(%s,%s)", (digest(token), uid))
    response.set_cookie(
        cookie, token, max_age=30 * 86400, httponly=True, secure=secure, samesite="lax"
    )
    return {"id": uid}


@router.post("/register", status_code=201)
def register(data: Registration, conn: Connection, response: Response, token: Token = None):
    return issue(conn, response, create(conn, data), token)


@router.post("/login")
def login(data: Credentials, conn: Connection, response: Response, token: Token = None):
    row = conn.execute(
        "SELECT id,password_hash FROM users WHERE login=%s", (data.login,)
    ).fetchone()
    with slots:
        try:
            hasher.verify(row["password_hash"] if row else dummy, data.password)
        except VerifyMismatchError:
            raise HTTPException(401, "Проверьте логин и пароль.") from None
    if not row:
        raise HTTPException(401, "Проверьте логин и пароль.")
    return issue(conn, response, row["id"], token)


@router.post("/logout")
def logout(conn: Connection, response: Response, token: Token = None):
    conn.execute("DELETE FROM logins WHERE digest=%s", (digest(token or ""),))
    response.delete_cookie(cookie, secure=secure, httponly=True, samesite="lax")
    return {"ok": True}


@router.put("/profile")
def update(data: Profile, conn: Connection, user: User):
    conn.execute(
        "UPDATE users SET name=%s,settings=%s WHERE id=%s",
        (data.name, Jsonb(data.model_dump(exclude={"name"})), user["id"]),
    )
    return {"ok": True}


class Confirmation(BaseModel):
    password: str = Field(min_length=8, max_length=128)


class PasswordChange(Confirmation):
    new_password: str = Field(min_length=8, max_length=128)


class Removal(Confirmation):
    confirm: Literal[True]


def verify_owner(conn, uid, password):
    row = conn.execute(
        "SELECT password_hash FROM users WHERE id=%s FOR UPDATE", (uid,)
    ).fetchone()
    if not row:
        raise HTTPException(401, "Войдите в аккаунт.")
    with slots:
        try:
            hasher.verify(row["password_hash"], password)
        except VerifyMismatchError:
            raise HTTPException(403, "Неверный пароль.") from None


@router.put("/password")
def change_password(data: PasswordChange, conn: Connection, user: User):
    verify_owner(conn, user["id"], data.password)
    if (
        data.password == data.new_password
        or not data.new_password.strip()
        or "\x00" in data.new_password
    ):
        raise HTTPException(422, "Придумайте другой пароль.")
    with slots:
        hashed = hasher.hash(data.new_password)
    conn.execute("UPDATE users SET password_hash=%s WHERE id=%s", (hashed, user["id"]))
    return {"ok": True}


@router.delete("/account")
def delete_account(data: Removal, conn: Connection, user: User, response: Response):
    verify_owner(conn, user["id"], data.password)
    conn.execute("DELETE FROM users WHERE id=%s", (user["id"],))
    response.delete_cookie(cookie, secure=secure, httponly=True, samesite="lax")
    return {"ok": True}
