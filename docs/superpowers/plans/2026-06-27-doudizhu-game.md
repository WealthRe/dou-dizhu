# Dou Dizhu Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy a mobile-landscape-only single-player Dou Dizhu web game with AI opponents, account login, bean balances, admin bean adjustment, game records, and nginx deployment at `/doudizhu/`.

**Architecture:** Static Vite React TypeScript frontend under `/doudizhu/`, FastAPI backend proxied under `/doudizhu/api/`, SQLite database stored at `/var/lib/doudizhu/doudizhu.sqlite3`. Browser owns local card play and AI; backend owns accounts, beans, records, admin actions, settlement validation, and idempotency.

**Tech Stack:** Node 20, pnpm, Vite, React, TypeScript, Vitest, Playwright, Python 3.11, FastAPI, Uvicorn, SQLite, nginx, systemd.

## Global Constraints

- Deploy to `root@43.133.55.55`.
- Public URL is `http://43.133.55.55/doudizhu/`.
- API listens only on `127.0.0.1:18793`.
- Frontend build uses `base: "/doudizhu/"`.
- Primary and only play target is mobile landscape: 667x375, 740x390, 844x390, 932x430. The app does not gate portrait orientation or show a rotate prompt; users rotate the phone themselves. Desktop is not an acceptance target.
- SQLite database path is `/var/lib/doudizhu/doudizhu.sqlite3`.
- No real-money payment, no multiplayer rooms, no external public API port.
- Rules, scoring, AI, and API behavior must have automated tests before production behavior is considered complete.

---

### Task 1: Scaffold Project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src/main.tsx`
- Create: `src/app/App.tsx`
- Create: `src/styles/theme.css`
- Create: `server/requirements.txt`
- Create: `server/app.py`

**Interfaces:**
- Produces runnable frontend shell with `pnpm dev`.
- Produces backend health endpoint `GET /api/health`.

- [ ] Write scaffold files.
- [ ] Run `pnpm install`.
- [ ] Run `pnpm build`.
- [ ] Create Python venv and install `server/requirements.txt`.
- [ ] Run backend health endpoint locally.

### Task 2: Game Rules, Scoring, AI, Simulation

**Files:**
- Create: `src/game/card.ts`
- Create: `src/game/deck.ts`
- Create: `src/game/handTypes.ts`
- Create: `src/game/compareHands.ts`
- Create: `src/game/scoring.ts`
- Create: `src/game/state.ts`
- Create: `src/ai/landlordAi.ts`
- Create: `src/ai/doublingAi.ts`
- Create: `src/ai/playAi.ts`
- Create: `src/sim/simulate.ts`
- Create: `tests/game/*.test.ts`
- Create: `tests/ai/*.test.ts`

**Interfaces:**
- Produces `createDeck()`, `shuffleDeck()`, `deal()`, `analyzeHand()`, `compareHands()`, `calculateSettlement()`, `chooseLandlordAction()`, `chooseDoublingAction()`, `choosePlay()`, `simulateGame()`.

- [ ] Write failing tests for deck, hand detection, comparison, scoring, and AI legality.
- [ ] Implement rules and AI.
- [ ] Run `pnpm test`.
- [ ] Run `pnpm simulate:1000`.

### Task 3: FastAPI, SQLite, Auth, Beans, Admin

**Files:**
- Create: `server/db.py`
- Create: `server/auth.py`
- Create: `server/models.py`
- Create: `server/scoring.py`
- Create: `server/routes_auth.py`
- Create: `server/routes_games.py`
- Create: `server/routes_beans.py`
- Create: `server/routes_admin.py`
- Create: `server/migrations/001_initial.sql`
- Create: `server_tests/*.py`

**Interfaces:**
- Produces auth, me, games, settlement, bean, and admin endpoints from the design doc.

- [ ] Write failing pytest tests for login, admin access, bean adjustment, daily grant, and idempotent settlement.
- [ ] Implement SQLite schema and API.
- [ ] Run `pytest -q` in `server/`.

### Task 4: Mobile Landscape React Game UI

**Files:**
- Modify: `src/app/App.tsx`
- Create: `src/app/LoginPage.tsx`
- Create: `src/app/HomePage.tsx`
- Create: `src/app/GameTable.tsx`
- Create: `src/app/AdminPage.tsx`
- Create: `src/api/client.ts`
- Create: `src/ui/*.tsx`
- Modify: `src/styles/theme.css`
- Create: `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces mobile-landscape login, home, game table, result modal, and admin screens.

- [ ] Implement API client.
- [ ] Implement login and home.
- [ ] Implement playable game table with AI opponents.
- [ ] Implement admin user and bean management.
- [ ] Verify 667x375, 740x390, and 932x430 mobile landscape sizes.
- [ ] Run `pnpm build`.
- [ ] Run Playwright smoke test where feasible.

### Task 5: Deployment

**Files:**
- Create: `deploy/doudizhu-api.service`
- Create: `deploy/nginx-doudizhu.conf`
- Create: `deploy/deploy.sh`

**Interfaces:**
- Produces deployed URL `http://43.133.55.55/doudizhu/`.

- [ ] Build frontend.
- [ ] Upload frontend release and backend service.
- [ ] Initialize server database and admin/player accounts.
- [ ] Configure systemd and nginx.
- [ ] Verify `/doudizhu/` and `/doudizhu/api/health`.
