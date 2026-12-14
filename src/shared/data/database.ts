import type { SQLiteDatabase } from 'expo-sqlite';

type Migration = {
  version: number;
  sql: string;
};

const migrations: Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        mistake_limit_enabled INTEGER NOT NULL DEFAULT 1 CHECK (mistake_limit_enabled IN (0, 1)),
        mistake_limit INTEGER NOT NULL DEFAULT 5 CHECK (mistake_limit >= 1),
        sound_effects_enabled INTEGER NOT NULL DEFAULT 1 CHECK (sound_effects_enabled IN (0, 1)),
        theme_id TEXT NOT NULL DEFAULT 'default',
        board_number_size INTEGER NOT NULL DEFAULT 1 CHECK (board_number_size BETWEEN 0 AND 2)
      );

      INSERT INTO settings (id) VALUES (1);

      CREATE TABLE hint_inventory (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        balance INTEGER NOT NULL DEFAULT 0 CHECK (balance BETWEEN 0 AND 25),
        wins_toward_next_hint INTEGER NOT NULL DEFAULT 0 CHECK (wins_toward_next_hint BETWEEN 0 AND 2),
        daily_earned INTEGER NOT NULL DEFAULT 0 CHECK (daily_earned BETWEEN 0 AND 10),
        daily_earned_on TEXT
      );

      INSERT INTO hint_inventory (id) VALUES (1);

      CREATE TABLE mode_progress (
        mode TEXT PRIMARY KEY CHECK (mode IN ('beginner', 'easy', 'medium', 'hard', 'expert', 'extreme')),
        current_level INTEGER NOT NULL DEFAULT 1 CHECK (current_level BETWEEN 1 AND 75),
        wins_in_level INTEGER NOT NULL DEFAULT 0 CHECK (wins_in_level BETWEEN 0 AND 19),
        next_puzzle_index INTEGER NOT NULL DEFAULT 0 CHECK (next_puzzle_index BETWEEN 0 AND 1499),
        used_puzzle_ids_json TEXT NOT NULL DEFAULT '[]',
        assigned_puzzle_id TEXT,
        assigned_slot_index INTEGER CHECK (assigned_slot_index BETWEEN 0 AND 19)
      );

      INSERT INTO mode_progress (mode) VALUES
        ('beginner'), ('easy'), ('medium'), ('hard'), ('expert'), ('extreme');

      CREATE TABLE game_stats (
        mode TEXT PRIMARY KEY CHECK (mode IN ('beginner', 'easy', 'medium', 'hard', 'expert', 'extreme')),
        games_started INTEGER NOT NULL DEFAULT 0 CHECK (games_started >= 0),
        games_completed INTEGER NOT NULL DEFAULT 0 CHECK (games_completed >= 0),
        wins INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0),
        perfect_wins INTEGER NOT NULL DEFAULT 0 CHECK (perfect_wins >= 0),
        best_time_seconds INTEGER CHECK (best_time_seconds >= 0),
        total_win_time_seconds INTEGER NOT NULL DEFAULT 0 CHECK (total_win_time_seconds >= 0),
        best_score INTEGER CHECK (best_score >= 0),
        mistake_free_wins INTEGER NOT NULL DEFAULT 0 CHECK (mistake_free_wins >= 0),
        hint_free_wins INTEGER NOT NULL DEFAULT 0 CHECK (hint_free_wins >= 0),
        best_win_streak INTEGER NOT NULL DEFAULT 0 CHECK (best_win_streak >= 0),
        current_win_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_win_streak >= 0)
      );

      INSERT INTO game_stats (mode) VALUES
        ('beginner'), ('easy'), ('medium'), ('hard'), ('expert'), ('extreme');

      CREATE TABLE game_attempts (
        attempt_id TEXT PRIMARY KEY NOT NULL,
        puzzle_id TEXT NOT NULL,
        mode TEXT NOT NULL CHECK (mode IN ('beginner', 'easy', 'medium', 'hard', 'expert', 'extreme')),
        level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 75),
        outcome TEXT NOT NULL CHECK (outcome IN ('in_progress', 'won', 'lost', 'abandoned')),
        started_at TEXT NOT NULL,
        ended_at TEXT,
        elapsed_seconds INTEGER NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
        score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
        mistakes INTEGER NOT NULL DEFAULT 0 CHECK (mistakes >= 0),
        hints_used INTEGER NOT NULL DEFAULT 0 CHECK (hints_used >= 0),
        auto_completed INTEGER NOT NULL DEFAULT 0 CHECK (auto_completed IN (0, 1))
      );

      CREATE INDEX game_attempts_by_mode_outcome ON game_attempts(mode, outcome);
      CREATE INDEX game_attempts_by_started_at ON game_attempts(started_at DESC);

      CREATE VIEW win_history AS
        SELECT attempt_id, puzzle_id, mode, level, started_at, ended_at,
               elapsed_seconds, score, mistakes, hints_used, auto_completed
        FROM game_attempts
        WHERE outcome = 'won';

      CREATE TABLE achievements (
        achievement_id TEXT PRIMARY KEY NOT NULL,
        unlocked_at TEXT,
        progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0)
      );

      CREATE TABLE active_game (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        attempt_id TEXT NOT NULL UNIQUE REFERENCES game_attempts(attempt_id) ON DELETE CASCADE,
        puzzle_json TEXT NOT NULL,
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
    `,
  },
];

const latestSchemaVersion = migrations.at(-1)?.version ?? 0;

export async function migrateDatabase(database: SQLiteDatabase): Promise<void> {
  await database.execAsync(
    'PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;',
  );

  const result = await database.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
  );
  const currentVersion = result?.user_version ?? 0;

  if (currentVersion > latestSchemaVersion) {
    throw new Error(
      `Database schema ${currentVersion} is newer than supported schema ${latestSchemaVersion}.`,
    );
  }

  if (currentVersion === latestSchemaVersion) {
    return;
  }

  await database.withTransactionAsync(async () => {
    for (const migration of migrations) {
      if (migration.version <= currentVersion) continue;
      await database.execAsync(migration.sql);
      await database.execAsync(`PRAGMA user_version = ${migration.version}`);
    }
  });
}
