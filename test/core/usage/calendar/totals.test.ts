import assert from "node:assert/strict";
import { test } from "node:test";

import { HOUR_MS } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import { monthTotalsOf, yearBlockStartOf, yearTotalsOf } from "#src/core/usage/calendar/totals.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";

const ROWS = ["2025-12-31", "2026-01-15", "2026-12-21", "2026-12-22"].map(day => ({
  day: dayKeySchema.parse(day),
  appId: appIdSchema.parse("a"),
  milliseconds: HOUR_MS,
  opens: 1
}));

test("months of a year and years of a block add up their days", () => {
  const months = monthTotalsOf({
    rows: ROWS,
    year: 2026
  });
  assert.equal(months[0], HOUR_MS);
  assert.equal(months[11], 2 * HOUR_MS);
  assert.equal(months[5], 0);

  const blockStart = yearBlockStartOf(2026);
  assert.equal(blockStart, 2016);
  const years = yearTotalsOf({
    rows: ROWS,
    blockStart
  });
  assert.equal(years[9], HOUR_MS);
  assert.equal(years[10], 3 * HOUR_MS);
});
