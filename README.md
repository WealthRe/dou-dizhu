# Dou Dizhu

Mobile-landscape single-player Dou Dizhu web game with AI opponents, account login, bean balance, admin bean adjustment, game records, and simple nginx/systemd deployment.

## Stack

- Frontend: Vite, React, TypeScript, Vitest, Playwright
- Backend: FastAPI, Uvicorn, SQLite
- Deployment: nginx static site under `/doudizhu/`, API proxy under `/doudizhu/api/`

## Local Development

```bash
pnpm install
pnpm dev -- --port 5173
```

Run the API locally:

```bash
python3 -m venv server/.venv
server/.venv/bin/pip install -r server/requirements.txt
DOUDIZHU_DB=tmp/e2e.sqlite3 server/.venv/bin/python server/app.py --init-db --create-admin admin adminpass --create-player player1 playerpass
DOUDIZHU_DB=tmp/e2e.sqlite3 server/.venv/bin/python server/app.py
```

## Verification

```bash
pnpm verify
PYTHONPATH=server server/.venv/bin/python -m pytest server_tests -q
pnpm e2e
```

The project rules and acceptance criteria live in `AGENTS.md`.
