import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import type { MatchRecord } from './types.ts';

const configuredPath = process.env.SQLITE_PATH?.trim() || './data/krikbuzz.db';
const resolvedDbPath = path.resolve(configuredPath);

function ensureParentDir(filePath: string) {
  if (filePath === ':memory:') return;
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function createDatabase(filePath: string = resolvedDbPath): Database.Database {
  ensureParentDir(filePath);
  const db = new Database(filePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  initSchema(db);
  seedMatches(db);
  return db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('fan', 'admin')) DEFAULT 'fan',
      avatar_color TEXT NOT NULL DEFAULT '#84cc16',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      series TEXT NOT NULL,
      venue TEXT NOT NULL,
      format TEXT NOT NULL,
      team_a TEXT NOT NULL,
      team_a_code TEXT NOT NULL,
      team_b TEXT NOT NULL,
      team_b_code TEXT NOT NULL,
      batting_team TEXT NOT NULL,
      bowling_team TEXT NOT NULL,
      max_overs INTEGER NOT NULL DEFAULT 20,
      target_runs INTEGER,
      innings INTEGER NOT NULL DEFAULT 2,
      status TEXT NOT NULL CHECK(status IN ('live', 'upcoming', 'completed')) DEFAULT 'live',
      simulator_running INTEGER NOT NULL DEFAULT 1,
      toss_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS balls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      seq INTEGER NOT NULL,
      over_number INTEGER NOT NULL,
      ball_in_over INTEGER NOT NULL,
      display_over TEXT NOT NULL,
      innings INTEGER NOT NULL DEFAULT 2,
      batsman TEXT NOT NULL,
      non_striker TEXT NOT NULL,
      bowler TEXT NOT NULL,
      runs_off_bat INTEGER NOT NULL DEFAULT 0,
      extras INTEGER NOT NULL DEFAULT 0,
      extra_type TEXT NOT NULL CHECK(extra_type IN ('none', 'wide', 'noball')) DEFAULT 'none',
      total_runs INTEGER NOT NULL DEFAULT 0,
      is_legal INTEGER NOT NULL CHECK(is_legal IN (0, 1)) DEFAULT 1,
      is_wicket INTEGER NOT NULL CHECK(is_wicket IN (0, 1)) DEFAULT 0,
      wicket_type TEXT,
      dismissed_player TEXT,
      commentary TEXT NOT NULL DEFAULT '',
      commentary_source TEXT NOT NULL CHECK(commentary_source IN ('gemini', 'fallback', 'pending')) DEFAULT 'pending',
      event_label TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(match_id, seq),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);

    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      over_number INTEGER NOT NULL,
      predicted_bucket TEXT NOT NULL CHECK(predicted_bucket IN ('0-5', '6-10', '11+')),
      actual_runs INTEGER,
      actual_bucket TEXT CHECK(actual_bucket IN ('0-5', '6-10', '11+')),
      points_awarded INTEGER,
      status TEXT NOT NULL CHECK(status IN ('pending', 'scored')) DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      scored_at TEXT,
      UNIQUE(match_id, user_id, over_number),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_predictions_match_over ON predictions(match_id, over_number);

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_chat_match_created ON chat_messages(match_id, id DESC);

    CREATE TABLE IF NOT EXISTS moderation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      message TEXT NOT NULL,
      reason TEXT NOT NULL,
      provider TEXT NOT NULL,
      action TEXT NOT NULL CHECK(action IN ('rejected', 'allowed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      user_id INTEGER,
      type TEXT NOT NULL CHECK(type IN ('wicket', 'boundary', 'prediction', 'leaderboard', 'match')),
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(id DESC);

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function seedMatches(db: Database.Database) {
  const upsertMatch = db.prepare(`
    INSERT OR IGNORE INTO matches (
      id, title, series, venue, format,
      team_a, team_a_code, team_b, team_b_code,
      batting_team, bowling_team, max_overs, target_runs,
      innings, status, simulator_running, toss_note
    ) VALUES (
      @id, @title, @series, @venue, @format,
      @team_a, @team_a_code, @team_b, @team_b_code,
      @batting_team, @bowling_team, @max_overs, @target_runs,
      @innings, @status, @simulator_running, @toss_note
    )
  `);

  const matches: Array<Omit<MatchRecord, 'created_at'>> = [
    {
      id: 'demo',
      title: 'India vs Australia',
      series: 'Border-Gavaskar T20 Series · 3rd T20I (Demo Simulation)',
      venue: 'M. Chinnaswamy Stadium, Bengaluru',
      format: 'T20I',
      team_a: 'India',
      team_a_code: 'IND',
      team_b: 'Australia',
      team_b_code: 'AUS',
      batting_team: 'India',
      bowling_team: 'Australia',
      max_overs: 20,
      target_runs: 189,
      innings: 2,
      status: 'live',
      simulator_running: 1,
      toss_note: 'Australia posted 188/6 in 20 overs · India need 189 to win',
    },
    {
      id: 'eng-sa-demo',
      title: 'England vs South Africa',
      series: 'Champions Trophy Warm-Up · Demo Fixture',
      venue: "Lord's Cricket Ground, London",
      format: 'ODI',
      team_a: 'England',
      team_a_code: 'ENG',
      team_b: 'South Africa',
      team_b_code: 'RSA',
      batting_team: 'England',
      bowling_team: 'South Africa',
      max_overs: 50,
      target_runs: null,
      innings: 1,
      status: 'upcoming',
      simulator_running: 0,
      toss_note: 'Scheduled demo fixture · Starts after toss',
    },
    {
      id: 'nz-pak-demo',
      title: 'New Zealand vs Pakistan',
      series: 'Tri-Series Night Match · Demo Fixture',
      venue: 'Eden Park, Auckland',
      format: 'T20I',
      team_a: 'New Zealand',
      team_a_code: 'NZ',
      team_b: 'Pakistan',
      team_b_code: 'PAK',
      batting_team: 'New Zealand',
      bowling_team: 'Pakistan',
      max_overs: 20,
      target_runs: 174,
      innings: 2,
      status: 'upcoming',
      simulator_running: 0,
      toss_note: 'Scheduled demo fixture · Floodlight chase',
    },
  ];

  const tx = db.transaction(() => {
    for (const m of matches) {
      upsertMatch.run(m);
    }
  });
  tx();
}

export const db = createDatabase();
export const DB_PATH = resolvedDbPath;
