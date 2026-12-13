"""Создаёт новый аккаунт с правами администратора только через терминал."""

from getpass import getpass

from fastapi import HTTPException
from pydantic import ValidationError

from .auth import Registration, create
from .db import connect


def main():
    login = input("Новый логин: ").strip()
    password = getpass("Пароль (от 14 символов): ")
    if len(password) < 14 or password != getpass("Повторите пароль: "):
        raise SystemExit("Пароль слишком короткий или значения различаются.")
    try:
        data = Registration(login=login, password=password, name="Администратор")
        with connect() as conn:
            create(conn, data, admin=True)
            print("Аккаунт создан.")
    except ValidationError:
        raise SystemExit("Проверьте логин и длину пароля.") from None
    except HTTPException as error:
        raise SystemExit(error.detail) from None


if __name__ == "__main__":
    main()
