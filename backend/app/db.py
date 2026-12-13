from pathlib import Path

import psycopg
from psycopg.rows import dict_row


def connect():
    return psycopg.connect(
        row_factory=dict_row, connect_timeout=5, options="-c statement_timeout=15000"
    )


def db():
    with connect() as connection:
        yield connection


def migrate():
    with connect() as conn:
        conn.execute("SELECT pg_advisory_xact_lock(7215001)")
        conn.execute(
            "CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY, applied timestamptz DEFAULT now())"
        )
        for path in sorted((Path(__file__).resolve().parents[1] / "migrations").glob("*.sql")):
            if not conn.execute(
                "SELECT 1 FROM migrations WHERE name=%s", (path.name,)
            ).fetchone():
                conn.execute(path.read_text())
                conn.execute("INSERT INTO migrations(name) VALUES(%s)", (path.name,))
                if path.name == "002_catalog.sql":
                    from .awards import badges

                    for row in conn.execute("SELECT id FROM users").fetchall():
                        badges(conn, row["id"], update=True, preserve=True)
                print("Применена миграция", path.name)


if __name__ == "__main__":
    migrate()
