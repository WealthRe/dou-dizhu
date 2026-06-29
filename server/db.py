import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from auth import hash_password


DEFAULT_DB_PATH = os.environ.get("DOUDIZHU_DB", "/var/lib/doudizhu/doudizhu.sqlite3")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def connect(db_path: str = DEFAULT_DB_PATH) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db(db_path: str = DEFAULT_DB_PATH) -> None:
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    schema = Path(__file__).parent / "migrations" / "001_initial.sql"
    with connect(db_path) as conn:
      conn.executescript(schema.read_text())


def row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    return dict(row) if row is not None else None


def get_user_by_username(db_path: str, username: str) -> dict[str, Any] | None:
    with connect(db_path) as conn:
        return row_to_dict(conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone())


def get_user_by_id(db_path: str, user_id: int) -> dict[str, Any] | None:
    with connect(db_path) as conn:
        return row_to_dict(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())


def create_user(db_path: str, username: str, password: str, role: str = "player", beans: int = 10000) -> int:
    password_hash, salt = hash_password(password)
    with connect(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO users (username, password_hash, password_salt, role, beans, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (username, password_hash, salt, role, beans, now_iso()),
        )
        return int(cur.lastrowid)
