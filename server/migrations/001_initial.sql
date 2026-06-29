CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'player')),
  beans INTEGER NOT NULL DEFAULT 10000 CHECK (beans >= 0),
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS pending_games (
  game_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  settled INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS game_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  started_at TEXT NOT NULL,
  ended_at TEXT NOT NULL,
  user_role TEXT NOT NULL CHECK (user_role IN ('landlord', 'farmer')),
  result TEXT NOT NULL CHECK (result IN ('win', 'lose')),
  base_beans INTEGER NOT NULL,
  rob_count INTEGER NOT NULL,
  human_double TEXT NOT NULL,
  left_ai_double TEXT NOT NULL,
  right_ai_double TEXT NOT NULL,
  bomb_count INTEGER NOT NULL,
  rocket_count INTEGER NOT NULL,
  spring_type TEXT NOT NULL,
  raw_multiplier INTEGER NOT NULL,
  capped_multiplier INTEGER NOT NULL,
  theoretical_delta INTEGER NOT NULL,
  actual_delta INTEGER NOT NULL,
  balance_before INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  summary_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bean_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('game_settlement', 'admin_adjustment', 'daily_grant')),
  delta INTEGER NOT NULL,
  balance_before INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  related_game_id TEXT,
  admin_user_id INTEGER REFERENCES users(id),
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_user_id INTEGER NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  target_user_id INTEGER REFERENCES users(id),
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_grants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  grant_date TEXT NOT NULL,
  delta INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, grant_date)
);
