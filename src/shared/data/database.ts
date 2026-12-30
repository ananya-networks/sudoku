import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'classic-sudoku.db';

const schemaVersion = 1;

const initialSchemaSql = `
  CREATE TABLE v1_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    mistake_limit_enabled INTEGER NOT NULL DEFAULT 1 CHECK (mistake_limit_enabled IN (0, 1)),
    mistake_limit INTEGER NOT NULL DEFAULT 5 CHECK (mistake_limit >= 1),
    sound_effects_enabled INTEGER NOT NULL DEFAULT 1 CHECK (sound_effects_enabled IN (0, 1)),
    input_mode TEXT NOT NULL DEFAULT 'cell_first' CHECK (input_mode IN ('cell_first', 'number_first')),
    theme_id TEXT NOT NULL DEFAULT 'default'
  );

  INSERT INTO v1_settings (id) VALUES (1);

  CREATE TABLE v1_hint_inventory (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    balance INTEGER NOT NULL DEFAULT 5 CHECK (balance BETWEEN 0 AND 25),
    wins_toward_next_hint INTEGER NOT NULL DEFAULT 0 CHECK (wins_toward_next_hint BETWEEN 0 AND 2),
    daily_earned INTEGER NOT NULL DEFAULT 0 CHECK (daily_earned BETWEEN 0 AND 10),
    daily_earned_on TEXT
  );

  INSERT INTO v1_hint_inventory (id) VALUES (1);

  CREATE TABLE v1_mode_progress (
    mode TEXT PRIMARY KEY CHECK (mode IN ('beginner', 'easy', 'medium', 'hard', 'expert', 'extreme')),
    used_puzzle_ids_json TEXT NOT NULL DEFAULT '[]',
    assigned_puzzle_id TEXT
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

  CREATE TABLE v1_active_game (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    puzzle_id TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('beginner', 'easy', 'medium', 'hard', 'expert', 'extreme')),
    entries_json TEXT NOT NULL,
    notes_json TEXT NOT NULL,
    selected_cell_index INTEGER CHECK (selected_cell_index BETWEEN 0 AND 80),
    pencil_enabled INTEGER NOT NULL DEFAULT 0 CHECK (pencil_enabled IN (0, 1)),
    elapsed_seconds INTEGER NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
    score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
    bonus_score INTEGER NOT NULL DEFAULT 0 CHECK (bonus_score >= 0),
    streak_count INTEGER NOT NULL DEFAULT 0 CHECK (streak_count >= 0),
    last_correct_elapsed_seconds INTEGER CHECK (last_correct_elapsed_seconds >= 0),
    credited_streak_cell_keys_json TEXT NOT NULL DEFAULT '[]',
    mistakes INTEGER NOT NULL DEFAULT 0 CHECK (mistakes >= 0),
    hints_used INTEGER NOT NULL DEFAULT 0 CHECK (hints_used >= 0),
    updated_at TEXT NOT NULL
  );
`;

export async function initializeDatabase(database: SQLiteDatabase): Promise<void> {
  await database.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const result = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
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
