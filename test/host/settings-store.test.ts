import assert from "node:assert/strict";
import { test } from "node:test";

import { timestampSchema } from "#src/core/duration.ts";
import { SummarySource } from "#src/core/insights/summary-source.ts";
import { createSettingsStore } from "#src/host/storage/settings-store.ts";
import { openTestDatabase } from "#test/support/database.ts";

test("settings read their first value until set, then what was set", context => {
  const settings = createSettingsStore(openTestDatabase(context));
  assert.equal(settings.insights.isOn(), true);
  assert.equal(settings.summarySource.get(), SummarySource.LOCAL);
  assert.equal(settings.copilotPause.get(), null);

  const until = timestampSchema.parse(Temporal.Instant.from("2026-10-22T00:00:00Z").epochMilliseconds);
  settings.insights.set(false);
  settings.summarySource.set(SummarySource.COPILOT);
  settings.copilotPause.set(until);
  assert.equal(settings.insights.isOn(), false);
  assert.equal(settings.summarySource.get(), SummarySource.COPILOT);
  assert.equal(settings.copilotPause.get(), until);
});

test("the writer older versions stored as gemma loads as the model on this PC", context => {
  const database = openTestDatabase(context);
  database.prepare("INSERT INTO settings (name, value) VALUES ('summarySource', 'gemma')").run();
  assert.equal(createSettingsStore(database).summarySource.get(), SummarySource.LOCAL);
});
