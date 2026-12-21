import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import type { DataFolder } from "./data-folder.ts";

const FILE_NAME = "usage.db";

// Which app came to the front and when: no window titles, no web addresses, no text of a notification
const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  CREATE TABLE IF NOT EXISTS apps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    path TEXT NOT NULL,
    icon TEXT,
    category TEXT,
    limit_minutes INTEGER,
    is_distracting INTEGER NOT NULL DEFAULT 0,
    has_reminders INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY,
    timestamp INTEGER NOT NULL,
    offset_minutes INTEGER NOT NULL,
    type INTEGER NOT NULL,
    app_id TEXT REFERENCES apps (id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS events_by_time ON events (timestamp);
  CREATE TABLE IF NOT EXISTS measured (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    until INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS reports (
    week_start TEXT PRIMARY KEY,
    headline TEXT,
    summary TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS settings (
    name TEXT PRIMARY KEY,
    value TEXT NOT NULL
  ) STRICT;
`;

/** Opens the app's one database in `folder`, and creates it the first time */
export function openDatabase(folder: DataFolder) {
  mkdirSync(folder, { recursive: true });
  const database = new DatabaseSync(path.join(folder, FILE_NAME));
  database.exec(SCHEMA);
  return database;
}
