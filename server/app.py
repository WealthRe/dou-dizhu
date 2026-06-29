import json
import os
import sqlite3
from datetime import datetime, timezone
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from auth import hash_token, new_token, session_expiry, verify_password
from db import DEFAULT_DB_PATH, connect, create_user, get_user_by_id, get_user_by_username, init_db, now_iso
from scoring import calculate_settlement


class LoginRequest(BaseModel):
    username: str
    password: str


class CreateUserRequest(BaseModel):
    username: str
    password: str
    beans: int = 10000


class AdjustBeansRequest(BaseModel):
    delta: int
    reason: str = Field(min_length=1)


class SettlementRequest(BaseModel):
    userRole: str
    result: str
    robCount: int
    doubling: dict
    bombCount: int
    rocketCount: int
    springType: str
    startedAt: str
    endedAt: str
    summary: dict = {}


def create_app(db_path: str = DEFAULT_DB_PATH) -> FastAPI:
    app = FastAPI(title="Dou Dizhu API")
    app.state.db_path = db_path

    def current_user(authorization: Annotated[str | None, Header()] = None):
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=401, detail="UNAUTHENTICATED")
        token_hash = hash_token(authorization.removeprefix("Bearer ").strip())
        with connect(app.state.db_path) as conn:
            session = conn.execute(
                """
                SELECT * FROM sessions
                WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ?
                """,
                (token_hash, now_iso()),
            ).fetchone()
            if not session:
                raise HTTPException(status_code=401, detail="UNAUTHENTICATED")
            user = conn.execute("SELECT * FROM users WHERE id = ?", (session["user_id"],)).fetchone()
            if not user or user["disabled"]:
                raise HTTPException(status_code=401, detail="UNAUTHENTICATED")
            return dict(user)

    def admin_user(user=Depends(current_user)):
        if user["role"] != "admin":
            raise HTTPException(status_code=403, detail="FORBIDDEN")
        return user

    @app.get("/api/health")
    def health():
        return {"ok": True, "service": "doudizhu-api"}

    @app.post("/api/auth/login")
    def login(payload: LoginRequest):
        user = get_user_by_username(app.state.db_path, payload.username)
        if not user or user["disabled"] or not verify_password(payload.password, user["password_hash"], user["password_salt"]):
            raise HTTPException(status_code=401, detail="INVALID_CREDENTIALS")
        token = new_token()
        with connect(app.state.db_path) as conn:
            conn.execute(
                "INSERT INTO sessions (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)",
                (user["id"], hash_token(token), session_expiry(), now_iso()),
            )
            conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now_iso(), user["id"]))
        return {"token": token, "expiresAt": session_expiry(), "user": public_user(get_user_by_id(app.state.db_path, user["id"]))}

    @app.post("/api/auth/logout")
    def logout(user=Depends(current_user), authorization: Annotated[str | None, Header()] = None):
        token_hash = hash_token(authorization.removeprefix("Bearer ").strip())
        with connect(app.state.db_path) as conn:
            conn.execute("UPDATE sessions SET revoked_at = ? WHERE token_hash = ?", (now_iso(), token_hash))
        return {"ok": True}

    @app.get("/api/me")
    def me(user=Depends(current_user)):
        return {"user": public_user(user)}

    @app.post("/api/games")
    def create_game(user=Depends(current_user)):
        game_id = f"g_{uuid4().hex}_{user['id']}"
        with connect(app.state.db_path) as conn:
            conn.execute(
                "INSERT INTO pending_games (game_id, user_id, created_at) VALUES (?, ?, ?)",
                (game_id, user["id"], now_iso()),
            )
        return {"gameId": game_id, "serverTime": now_iso()}

    @app.post("/api/games/{game_id}/settle")
    def settle_game(game_id: str, payload: SettlementRequest, user=Depends(current_user)):
        if payload.userRole not in {"landlord", "farmer"} or payload.result not in {"win", "lose"}:
            raise HTTPException(status_code=422, detail="VALIDATION_ERROR")
        with connect(app.state.db_path) as conn:
            existing = find_existing_settlement(conn, game_id, user["id"])
            if existing:
                return settlement_response(game_id, existing)
            pending = conn.execute(
                "SELECT * FROM pending_games WHERE game_id = ? AND user_id = ?",
                (game_id, user["id"]),
            ).fetchone()
            if not pending:
                raise HTTPException(status_code=404, detail="NOT_FOUND")
            fresh_user = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
            settlement = calculate_settlement(payload.model_dump(), fresh_user["beans"])
            try:
                cur = conn.execute(
                    """
                    INSERT INTO game_records (
                      game_id, user_id, started_at, ended_at, user_role, result, base_beans,
                      rob_count, human_double, left_ai_double, right_ai_double, bomb_count,
                      rocket_count, spring_type, raw_multiplier, capped_multiplier,
                      theoretical_delta, actual_delta, balance_before, balance_after, summary_json
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        game_id,
                        user["id"],
                        payload.startedAt,
                        payload.endedAt,
                        payload.userRole,
                        payload.result,
                        settlement["baseBeans"],
                        payload.robCount,
                        payload.doubling["human"],
                        payload.doubling["leftAi"],
                        payload.doubling["rightAi"],
                        payload.bombCount,
                        payload.rocketCount,
                        payload.springType,
                        settlement["rawMultiplier"],
                        settlement["cappedMultiplier"],
                        settlement["theoreticalDelta"],
                        settlement["actualDelta"],
                        settlement["balanceBefore"],
                        settlement["balanceAfter"],
                        json.dumps(payload.summary, ensure_ascii=False),
                    ),
                )
            except sqlite3.IntegrityError:
                conn.rollback()
                with connect(app.state.db_path) as lookup_conn:
                    existing = find_existing_settlement(lookup_conn, game_id, user["id"])
                if existing:
                    return settlement_response(game_id, existing)
                raise
            conn.execute("UPDATE users SET beans = ? WHERE id = ?", (settlement["balanceAfter"], user["id"]))
            tx = conn.execute(
                """
                INSERT INTO bean_transactions
                  (user_id, type, delta, balance_before, balance_after, related_game_id, created_at)
                VALUES (?, 'game_settlement', ?, ?, ?, ?, ?)
                """,
                (
                    user["id"],
                    settlement["actualDelta"],
                    settlement["balanceBefore"],
                    settlement["balanceAfter"],
                    game_id,
                    now_iso(),
                ),
            )
            conn.execute("UPDATE pending_games SET settled = 1 WHERE game_id = ?", (game_id,))
        return {
            "gameId": game_id,
            "recordId": cur.lastrowid,
            "transactionId": tx.lastrowid,
            "actualDelta": settlement["actualDelta"],
            "balanceBefore": settlement["balanceBefore"],
            "balanceAfter": settlement["balanceAfter"],
        }

    @app.get("/api/games/recent")
    def recent_games(limit: int = 20, user=Depends(current_user)):
        with connect(app.state.db_path) as conn:
            rows = conn.execute(
                "SELECT * FROM game_records WHERE user_id = ? ORDER BY id DESC LIMIT ?",
                (user["id"], min(limit, 100)),
            ).fetchall()
        return {"games": [dict(row) for row in rows]}

    @app.get("/api/beans/transactions")
    def bean_transactions(limit: int = 50, user=Depends(current_user)):
        with connect(app.state.db_path) as conn:
            rows = conn.execute(
                "SELECT * FROM bean_transactions WHERE user_id = ? ORDER BY id DESC LIMIT ?",
                (user["id"], min(limit, 100)),
            ).fetchall()
        return {"transactions": [dict(row) for row in rows]}

    @app.post("/api/beans/daily-grant")
    def daily_grant(user=Depends(current_user)):
        if user["role"] == "admin" or user["beans"] >= 2000:
            raise HTTPException(status_code=429, detail="DAILY_GRANT_NOT_AVAILABLE")
        grant_date = datetime.now(timezone.utc).date().isoformat()
        delta = 3000 - user["beans"]
        with connect(app.state.db_path) as conn:
            try:
                conn.execute(
                    "INSERT INTO daily_grants (user_id, grant_date, delta, created_at) VALUES (?, ?, ?, ?)",
                    (user["id"], grant_date, delta, now_iso()),
                )
            except Exception as exc:
                raise HTTPException(status_code=429, detail="DAILY_GRANT_NOT_AVAILABLE") from exc
            conn.execute("UPDATE users SET beans = ? WHERE id = ?", (3000, user["id"]))
            tx = conn.execute(
                """
                INSERT INTO bean_transactions
                  (user_id, type, delta, balance_before, balance_after, reason, created_at)
                VALUES (?, 'daily_grant', ?, ?, 3000, 'daily grant', ?)
                """,
                (user["id"], delta, user["beans"], now_iso()),
            )
        return {"delta": delta, "balanceBefore": user["beans"], "balanceAfter": 3000, "transactionId": tx.lastrowid}

    @app.get("/api/admin/users")
    def admin_users(_admin=Depends(admin_user)):
        with connect(app.state.db_path) as conn:
            rows = conn.execute("SELECT id, username, role, beans, disabled, created_at, last_login_at FROM users ORDER BY id").fetchall()
        return {"users": [dict(row) for row in rows]}

    @app.post("/api/admin/users")
    def admin_create_user(payload: CreateUserRequest, admin=Depends(admin_user)):
        user_id = create_user(app.state.db_path, payload.username, payload.password, "player", payload.beans)
        write_admin_action(app.state.db_path, admin["id"], "create_user", user_id, payload.model_dump(exclude={"password"}))
        return {"user": public_user(get_user_by_id(app.state.db_path, user_id))}

    @app.post("/api/admin/users/{user_id}/adjust-beans")
    def admin_adjust_beans(user_id: int, payload: AdjustBeansRequest, admin=Depends(admin_user)):
        with connect(app.state.db_path) as conn:
            target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            if not target:
                raise HTTPException(status_code=404, detail="NOT_FOUND")
            balance_before = target["beans"]
            balance_after = balance_before + payload.delta
            if balance_after < 0:
                raise HTTPException(status_code=422, detail="VALIDATION_ERROR")
            conn.execute("UPDATE users SET beans = ? WHERE id = ?", (balance_after, user_id))
            tx = conn.execute(
                """
                INSERT INTO bean_transactions
                  (user_id, type, delta, balance_before, balance_after, admin_user_id, reason, created_at)
                VALUES (?, 'admin_adjustment', ?, ?, ?, ?, ?, ?)
                """,
                (user_id, payload.delta, balance_before, balance_after, admin["id"], payload.reason, now_iso()),
            )
        write_admin_action(app.state.db_path, admin["id"], "adjust_beans", user_id, payload.model_dump())
        return {"transactionId": tx.lastrowid, "balanceBefore": balance_before, "balanceAfter": balance_after}

    return app


def public_user(user):
    return {
        "id": user["id"],
        "username": user["username"],
        "role": user["role"],
        "beans": user["beans"],
        "disabled": bool(user["disabled"]),
    }


def find_existing_settlement(conn, game_id: str, user_id: int):
    return conn.execute(
        """
        SELECT gr.*, bt.id AS transaction_id
        FROM game_records gr
        LEFT JOIN bean_transactions bt
          ON bt.related_game_id = gr.game_id AND bt.type = 'game_settlement'
        WHERE gr.game_id = ? AND gr.user_id = ?
        ORDER BY bt.id
        LIMIT 1
        """,
        (game_id, user_id),
    ).fetchone()


def settlement_response(game_id: str, record):
    return {
        "gameId": game_id,
        "recordId": record["id"],
        "transactionId": record["transaction_id"],
        "actualDelta": record["actual_delta"],
        "balanceBefore": record["balance_before"],
        "balanceAfter": record["balance_after"],
    }


def write_admin_action(db_path: str, admin_id: int, action: str, target_user_id: int | None, payload: dict):
    with connect(db_path) as conn:
        conn.execute(
            "INSERT INTO admin_actions (admin_user_id, action, target_user_id, payload_json, created_at) VALUES (?, ?, ?, ?, ?)",
            (admin_id, action, target_user_id, json.dumps(payload, ensure_ascii=False), now_iso()),
        )


app = create_app(os.environ.get("DOUDIZHU_DB", DEFAULT_DB_PATH))


if __name__ == "__main__":
    import argparse
    import uvicorn

    parser = argparse.ArgumentParser()
    parser.add_argument("--init-db", action="store_true")
    parser.add_argument("--create-admin", nargs=2, metavar=("USERNAME", "PASSWORD"))
    parser.add_argument("--create-player", nargs=2, metavar=("USERNAME", "PASSWORD"))
    args = parser.parse_args()

    db_path = os.environ.get("DOUDIZHU_DB", DEFAULT_DB_PATH)
    if args.init_db:
        init_db(db_path)
        if args.create_admin and not get_user_by_username(db_path, args.create_admin[0]):
            create_user(db_path, args.create_admin[0], args.create_admin[1], "admin", 10000)
        if args.create_player and not get_user_by_username(db_path, args.create_player[0]):
            create_user(db_path, args.create_player[0], args.create_player[1], "player", 10000)
    else:
        uvicorn.run(create_app(db_path), host="127.0.0.1", port=18793)
