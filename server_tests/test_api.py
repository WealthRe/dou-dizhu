from fastapi.testclient import TestClient

from app import create_app
from db import create_user, init_db


def make_client(tmp_path):
    db_path = tmp_path / "test.sqlite3"
    init_db(str(db_path))
    create_user(str(db_path), "admin", "adminpass", "admin", 10000)
    create_user(str(db_path), "player1", "playerpass", "player", 10000)
    return TestClient(create_app(str(db_path)))


def login(client, username="player1", password="playerpass"):
    response = client.post("/api/auth/login", json={"username": username, "password": password})
    assert response.status_code == 200
    return response.json()["token"]


def test_login_and_me(tmp_path):
    client = make_client(tmp_path)
    token = login(client)
    response = client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert response.json()["user"]["username"] == "player1"
    assert response.json()["user"]["beans"] == 10000


def test_admin_adjusts_beans_and_player_cannot(tmp_path):
    client = make_client(tmp_path)
    player_token = login(client)
    forbidden = client.post(
        "/api/admin/users/2/adjust-beans",
        headers={"Authorization": f"Bearer {player_token}"},
        json={"delta": 5000, "reason": "test"},
    )
    assert forbidden.status_code == 403

    admin_token = login(client, "admin", "adminpass")
    adjusted = client.post(
        "/api/admin/users/2/adjust-beans",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"delta": 5000, "reason": "test"},
    )
    assert adjusted.status_code == 200
    assert adjusted.json()["balanceAfter"] == 15000


def test_daily_grant_and_idempotent_settlement(tmp_path):
    client = make_client(tmp_path)
    admin_token = login(client, "admin", "adminpass")
    client.post(
        "/api/admin/users/2/adjust-beans",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"delta": -9000, "reason": "low balance"},
    )
    player_token = login(client)
    grant = client.post("/api/beans/daily-grant", headers={"Authorization": f"Bearer {player_token}"})
    assert grant.status_code == 200
    assert grant.json()["balanceAfter"] == 3000
    second = client.post("/api/beans/daily-grant", headers={"Authorization": f"Bearer {player_token}"})
    assert second.status_code == 429

    game = client.post("/api/games", headers={"Authorization": f"Bearer {player_token}"}).json()
    payload = {
        "userRole": "farmer",
        "result": "win",
        "robCount": 0,
        "doubling": {"human": "none", "leftAi": "none", "rightAi": "none"},
        "bombCount": 0,
        "rocketCount": 0,
        "springType": "none",
        "startedAt": "2026-06-27T20:00:00+08:00",
        "endedAt": "2026-06-27T20:05:00+08:00",
        "summary": {"winnerSide": "farmer"},
    }
    settled = client.post(
        f"/api/games/{game['gameId']}/settle",
        headers={"Authorization": f"Bearer {player_token}"},
        json=payload,
    )
    assert settled.status_code == 200
    assert settled.json()["actualDelta"] == 100
    duplicate = client.post(
        f"/api/games/{game['gameId']}/settle",
        headers={"Authorization": f"Bearer {player_token}"},
        json=payload,
    )
    assert duplicate.status_code == 200
    assert duplicate.json()["recordId"] == settled.json()["recordId"]
    assert duplicate.json()["transactionId"] == settled.json()["transactionId"]
    assert duplicate.json()["balanceAfter"] == settled.json()["balanceAfter"]


def test_create_game_ids_do_not_collide_under_rapid_requests(tmp_path):
    client = make_client(tmp_path)
    player_token = login(client)
    ids = set()
    for _ in range(20):
        response = client.post("/api/games", headers={"Authorization": f"Bearer {player_token}"})
        assert response.status_code == 200
        game_id = response.json()["gameId"]
        assert game_id not in ids
        ids.add(game_id)
