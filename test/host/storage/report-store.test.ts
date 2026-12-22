import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import { summarySchema } from "#src/core/insights/summary.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { dataFolderSchema } from "#src/host/storage/data-folder.ts";
import { openDatabase } from "#src/host/storage/database.ts";
import { createReportStore } from "#src/host/storage/report-store.ts";
import { openTestDatabase } from "#test/support/database.ts";

const FIRST = dayKeySchema.parse("2026-12-01");
const SUMMARY = summarySchema.parse({
  headline: "A steady month",
  text: "Little changed."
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
      summary: SUMMARY
    }
  ]);
});
