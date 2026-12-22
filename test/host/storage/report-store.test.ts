import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import { SummarySource } from "#src/core/insights/summary-source.ts";
import { writtenSummarySchema } from "#src/core/insights/summary.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { dataFolderSchema } from "#src/host/storage/data-folder.ts";
import { openDatabase } from "#src/host/storage/database.ts";
import { createReportStore } from "#src/host/storage/report-store.ts";
import { openTestDatabase } from "#test/support/database.ts";

const FIRST = dayKeySchema.parse("2026-12-01");
const SUMMARY = writtenSummarySchema.parse({
  headline: "A steady month",
  text: "Little changed.",
  source: SummarySource.COPILOT
});

test("keeps one report a period, apart for each span that starts on the same day", context => {
  const reports = createReportStore(openTestDatabase(context));
  reports.save({
    period: {
      span: Span.MONTH,
      first: FIRST
    },
    summary: SUMMARY
  });
  reports.save({
    period: {
      span: Span.DAY,
      first: FIRST
    },
    summary: null
  });

  assert.deepEqual(
    reports.find({
      span: Span.MONTH,
      first: FIRST
    })?.summary,
    SUMMARY
  );
  assert.equal(
    reports.find({
      span: Span.DAY,
      first: FIRST
    })?.summary,
    null
  );
  assert.equal(
    reports.find({
      span: Span.WEEK,
      first: FIRST
    }),
    undefined
  );
  assert.deepEqual(
    reports.ofSpan(Span.MONTH).map(({ first }) => first),
    [FIRST]
  );
});

test("moves the weekly reports of older versions over as the reports of their weeks", context => {
  const folder = dataFolderSchema.parse(mkdtempSync(path.join(tmpdir(), "pc-wellbeing-")));
  const legacy = new DatabaseSync(path.join(folder, "usage.db"));
  legacy.exec(
    `
    CREATE TABLE reports (week_start TEXT PRIMARY KEY, headline TEXT, summary TEXT) STRICT;
    INSERT INTO reports VALUES ('2026-12-07', 'A steady month', 'Little changed.');
  `
  );
  legacy.close();

  const database = openDatabase(folder);
  context.after(() => {
    database.close();
    rmSync(folder, { recursive: true });
  });
  assert.deepEqual(createReportStore(database).ofSpan(Span.WEEK), [
    {
      span: Span.WEEK,
      first: "2026-12-07",
      summary: {
        ...SUMMARY,
        source: null
      }
    }
  ]);
});

test("keeps the writer of each summary, unknown for the reports of versions that did not record it", context => {
  const folder = dataFolderSchema.parse(mkdtempSync(path.join(tmpdir(), "pc-wellbeing-")));
  const older = new DatabaseSync(path.join(folder, "usage.db"));
  older.exec(
    `
    CREATE TABLE period_reports (span TEXT NOT NULL, first TEXT NOT NULL, headline TEXT, summary TEXT, PRIMARY KEY (span, first)) STRICT;
    INSERT INTO period_reports VALUES ('${Span.MONTH}', '${FIRST}', 'A steady month', 'Little changed.');
  `
  );
  older.close();

  const database = openDatabase(folder);
  context.after(() => {
    database.close();
    rmSync(folder, { recursive: true });
  });
  const reports = createReportStore(database);
  const month = {
    span: Span.MONTH,
    first: FIRST
  };
  assert.equal(reports.find(month)?.summary?.source, null);

  reports.save({
    period: month,
    summary: {
      ...SUMMARY,
      source: SummarySource.LOCAL
    }
  });
  assert.equal(reports.find(month)?.summary?.source, SummarySource.LOCAL);
});
