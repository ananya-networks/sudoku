import type { SQLiteDatabase } from 'expo-sqlite';

const schemaVersion = 1;

const initialSchemaSql = `
  CREATE TABLE v1_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    mistake_limit_enabled INTEGER NOT NULL DEFAULT 1 CHECK (mistake_limit_enabled IN (0, 1)),
    mistake_limit INTEGER NOT NULL DEFAULT 5 CHECK (mistake_limit >= 1),
    sound_effects_enabled INTEGER NOT NULL DEFAULT 1 CHECK (sound_effects_enabled IN (0, 1)),
    theme_id TEXT NOT NULL DEFAULT 'default',
    board_number_size INTEGER NOT NULL DEFAULT 1 CHECK (board_number_size BETWEEN 0 AND 2)
  );

  INSERT INTO v1_settings (id) VALUES (1);

  CREATE TABLE v1_hint_inventory (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    balance INTEGER NOT NULL DEFAULT 0 CHECK (balance BETWEEN 0 AND 25),
    wins_toward_next_hint INTEGER NOT NULL DEFAULT 0 CHECK (wins_toward_next_hint BETWEEN 0 AND 2),
    daily_earned INTEGER NOT NULL DEFAULT 0 CHECK (daily_earned BETWEEN 0 AND 10),
    daily_earned_on TEXT
  );

  INSERT INTO v1_hint_inventory (id) VALUES (1);

  CREATE TABLE v1_mode_progress (
    mode TEXT PRIMARY KEY CHECK (mode IN ('beginner', 'easy', 'medium', 'hard', 'expert', 'extreme')),
    current_level INTEGER NOT NULL DEFAULT 1 CHECK (current_level BETWEEN 1 AND 75),
    wins_in_level INTEGER NOT NULL DEFAULT 0 CHECK (wins_in_level BETWEEN 0 AND 19),
    next_puzzle_index INTEGER NOT NULL DEFAULT 0 CHECK (next_puzzle_index BETWEEN 0 AND 1499),
    used_puzzle_ids_json TEXT NOT NULL DEFAULT '[]',
    assigned_puzzle_id TEXT,
    assigned_slot_index INTEGER CHECK (assigned_slot_index BETWEEN 0 AND 19)
  );

  INSERT INTO v1_mode_progress (mode) VALUES
    ('beginner'), ('easy'), ('medium'), ('hard'), ('expert'), ('extreme');

  CREATE TABLE v1_game_status (
    mode TEXT PRIMARY KEY CHECK (mode IN ('beginner', 'easy', 'medium', 'hard', 'expert', 'extreme')),
    games_won INTEGER NOT NULL DEFAULT 0 CHECK (games_won >= 0),
    perfect_wins INTEGER NOT NULL DEFAULT 0 CHECK (perfect_wins >= 0),
    best_time_seconds INTEGER CHECK (best_time_seconds >= 0)
  );

  INSERT INTO v1_game_status (mode) VALUES
    ('beginner'), ('easy'), ('medium'), ('hard'), ('expert'), ('extreme');

  CREATE TABLE v1_achievements (
    achievement_id TEXT PRIMARY KEY NOT NULL,
    unlocked_at TEXT,
    progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0)
  );

  CREATE TABLE v1_active_game (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    puzzle_id TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('beginner', 'easy', 'medium', 'hard', 'expert', 'extreme')),
    level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 75),
    entries_json TEXT NOT NULL,
    notes_json TEXT NOT NULL,
    selected_cell_index INTEGER CHECK (selected_cell_index BETWEEN 0 AND 80),
    input_mode TEXT NOT NULL DEFAULT 'cell_first' CHECK (input_mode IN ('cell_first', 'number_first')),
    pencil_enabled INTEGER NOT NULL DEFAULT 0 CHECK (pencil_enabled IN (0, 1)),
    elapsed_seconds INTEGER NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
    score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
    mistakes INTEGER NOT NULL DEFAULT 0 CHECK (mistakes >= 0),
    hints_used INTEGER NOT NULL DEFAULT 0 CHECK (hints_used >= 0),
    updated_at TEXT NOT NULL
  );
`;

export async function initializeDatabase(database: SQLiteDatabase): Promise<void> {
  await database.execAsync(
    'PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;',
  );

  const result = await database.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
  );
  const currentVersion = result?.user_version ?? 0;

  if (currentVersion === schemaVersion) {
    const expectedTable = await database.getFirstAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'v1_active_game'",
    );
    const oldAttemptTable = await database.getFirstAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'v1_game_attempts'",
    );
    if (expectedTable && !oldAttemptTable) return;
  }

  if (currentVersion !== 0) {
    throw new Error(
      `Found local database schema ${currentVersion}. Clear local app storage to initialize Version ${schemaVersion}.`,
    );
  }

  await database.withTransactionAsync(async () => {
    await database.execAsync(initialSchemaSql);
    await database.execAsync(`PRAGMA user_version = ${schemaVersion}`);
  });
}
