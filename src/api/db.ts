import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

/**
 * SQLite persistence for the MVP. Single file, zero infra, synchronous.
 * Schema mirrors the spec (reels / reel_assets / render_jobs / music_tracks).
 * Swap the connection for Postgres later without touching the store API.
 */
const DB_PATH = process.env.DATABASE_URL ?? "./data/reel.db";
fs.mkdirSync(path.dirname(path.resolve(DB_PATH)), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS reels (
    id            TEXT PRIMARY KEY,
    user_id       TEXT NOT NULL,
    title         TEXT,
    style         TEXT NOT NULL DEFAULT 'romantic',
    overlay       TEXT,                 -- JSON {names,date,caption}
    music_track_id TEXT,
    music_key     TEXT,
    status        TEXT NOT NULL DEFAULT 'draft',
    progress      INTEGER NOT NULL DEFAULT 0,
    video_key     TEXT,
    thumbnail_key TEXT,
    duration_sec  REAL,
    error         TEXT,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reel_assets (
    id         TEXT PRIMARY KEY,
    reel_id    TEXT NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    object_key TEXT NOT NULL,
    width      INTEGER,
    height     INTEGER,
    crop       TEXT,                    -- JSON {x,y,w,h}
    motion     TEXT,
    UNIQUE (reel_id, position)
  );

  CREATE TABLE IF NOT EXISTS render_jobs (
    id          TEXT PRIMARY KEY,
    reel_id     TEXT NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
    status      TEXT NOT NULL DEFAULT 'queued',
    progress    INTEGER NOT NULL DEFAULT 0,
    engine      TEXT NOT NULL DEFAULT 'remotion',
    render_ref  TEXT,
    error       TEXT,
    created_at  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS music_tracks (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,
    mood         TEXT,
    object_key   TEXT NOT NULL,
    duration_sec REAL NOT NULL,
    license      TEXT NOT NULL
  );
`);
