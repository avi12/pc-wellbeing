import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { Span } from "#src/core/usage/span/spans.ts";

import type { DataFolder } from "./data-folder.ts";

const FILE_NAME = "usage.db";

/** The name sqlite knows each table by; each store here owns one table's queries */
export const Table = {
  APPS: "apps",
  EVENTS: "events",
  MEASURED: "measured",
  REPORTS: "period_reports",
  SETTINGS: "settings"
} as const;

/** The one row of the measured table, which holds how far measuring got */
export const MEASURED_ROW = 1;

// Which app came to the front and when: no window titles, no web addresses, no text of a notification
const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  CREATE TABLE IF NOT EXISTS ${Table.APPS} (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    path TEXT NOT NULL,
    icon TEXT,
    category TEXT,
    limit_minutes INTEGER,
    is_distracting INTEGER NOT NULL DEFAULT 0,
    has_reminders INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ${Table.EVENTS} (
    id INTEGER PRIMARY KEY,
    timestamp INTEGER NOT NULL,
    offset_minutes INTEGER NOT NULL,
    type INTEGER NOT NULL,
    app_id TEXT REFERENCES ${Table.APPS} (id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS events_by_time ON ${Table.EVENTS} (timestamp);
  CREATE TABLE IF NOT EXISTS ${Table.MEASURED} (
    id INTEGER PRIMARY KEY CHECK (id = ${MEASURED_ROW}),
    until INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ${Table.REPORTS} (
    span TEXT NOT NULL,
    first TEXT NOT NULL,
    headline TEXT,
    summary TEXT,
    source TEXT,
    written_at TEXT,
    PRIMARY KEY (span, first)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ${Table.SETTINGS} (
    name TEXT PRIMARY KEY,
    value TEXT NOT NULL
  ) STRICT;
`;

/** The reports' columns older versions lack: the writer that wrote each summary, and when */
const LATER_REPORT_COLUMNS = ["source", "written_at"] as const;

/** The table of weekly reports before reports were kept for a period of any span */
const LEGACY_REPORTS = "reports";

/** Moves the weekly reports of older versions into the reports of any span, once */
function moveLegacyReports(database: DatabaseSync) {
  const legacy = database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = :name")
    .get({ name: LEGACY_REPORTS });
  if (legacy === undefined) {
    return;
  }

  database.exec(
    `
    INSERT OR IGNORE INTO ${Table.REPORTS} (span, first, headline, summary)
      SELECT '${Span.WEEK}', week_start, headline, summary FROM ${LEGACY_REPORTS};
    DROP TABLE ${LEGACY_REPORTS};
  `
  );
}

/** Gives the reports of older versions the columns they lack, unknown for them */
function addLaterReportColumns(database: DatabaseSync) {
  const select = database.prepare(`SELECT name FROM pragma_table_info('${Table.REPORTS}') WHERE name = :name`);
  for (const name of LATER_REPORT_COLUMNS) {
    const isMissing = select.get({ name }) === undefined;
    if (isMissing) {
      database.exec(`ALTER TABLE ${Table.REPORTS} ADD COLUMN ${name} TEXT`);
    }
  }
}

/** Opens the app's one database in `folder`, and creates it the first time */
export function openDatabase(folder: DataFolder) {
  mkdirSync(folder, { recursive: true });
  const database = new DatabaseSync(path.join(folder, FILE_NAME));
  database.exec(SCHEMA);
  addLaterReportColumns(database);
  moveLegacyReports(database);
  return database;
}
