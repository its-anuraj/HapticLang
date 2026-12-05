import * as SQLite from 'expo-sqlite';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS local_translation_history (
      id TEXT PRIMARY KEY NOT NULL,
      original_message TEXT NOT NULL,
      event_type TEXT NOT NULL,
      direction TEXT NOT NULL,
      urgency TEXT NOT NULL,
      distance TEXT NOT NULL,
      confidence REAL,
      pattern_id TEXT NOT NULL,
      codebook_version TEXT NOT NULL DEFAULT '1.0',
      created_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending'
    );

    CREATE INDEX IF NOT EXISTS idx_local_history_created
      ON local_translation_history(created_at DESC);

    CREATE TABLE IF NOT EXISTS local_custom_patterns (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      segments_json TEXT NOT NULL,
      total_duration_ms INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending'
    );

    CREATE INDEX IF NOT EXISTS idx_local_custom_updated
      ON local_custom_patterns(updated_at DESC);

    CREATE TABLE IF NOT EXISTS local_favorites (
      pattern_id TEXT PRIMARY KEY NOT NULL,
      created_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending'
    );

    CREATE TABLE IF NOT EXISTS local_learning_sessions (
      id TEXT PRIMARY KEY NOT NULL,
      difficulty TEXT NOT NULL,
      total_questions INTEGER NOT NULL,
      correct_answers INTEGER NOT NULL,
      incorrect_answers INTEGER NOT NULL,
      accuracy REAL NOT NULL,
      duration_seconds INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending'
    );

    CREATE INDEX IF NOT EXISTS idx_local_sessions_created
      ON local_learning_sessions(created_at DESC);

    CREATE TABLE IF NOT EXISTS local_learning_answers (
      id TEXT PRIMARY KEY NOT NULL,
      session_id TEXT NOT NULL REFERENCES local_learning_sessions(id) ON DELETE CASCADE,
      pattern_id TEXT NOT NULL,
      category TEXT NOT NULL,
      selected_answer TEXT NOT NULL,
      correct_answer TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      response_time_ms INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_local_answers_session
      ON local_learning_answers(session_id);

    CREATE TABLE IF NOT EXISTS sync_tombstones (
      id TEXT PRIMARY KEY NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_notification_events (
      id TEXT PRIMARY KEY NOT NULL,
      notification_key TEXT NOT NULL,
      package_name TEXT NOT NULL,
      app_name TEXT NOT NULL,
      title TEXT NOT NULL,
      body_preview TEXT NOT NULL,
      category TEXT NOT NULL,
      signal_id TEXT,
      confidence REAL NOT NULL,
      delivery_status TEXT NOT NULL,
      accessible_summary TEXT NOT NULL,
      received_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_local_notifications_received
      ON local_notification_events(received_at DESC);

    CREATE TABLE IF NOT EXISTS local_lesson_progress (
      lesson_id TEXT PRIMARY KEY NOT NULL,
      level_id TEXT NOT NULL,
      status TEXT NOT NULL,
      best_score INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_local_lesson_progress_level
      ON local_lesson_progress(level_id);
  `);
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('hapticlang.db');
      await runMigrations(db);
      return db;
    })();
  }
  return dbPromise;
}

export async function resetDatabaseForTesting(): Promise<void> {
  dbPromise = null;
}
