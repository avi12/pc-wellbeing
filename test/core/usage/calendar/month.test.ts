import assert from "node:assert/strict";
import { test } from "node:test";

import { addMonths, busiestDay, monthGrid, monthStartOf } from "#src/core/usage/calendar/month.ts";
import { dayKeySchema, weekdaySchema } from "#src/core/usage/week.ts";

const MONDAY = weekdaySchema.parse(1);
const DAYS_IN_GRID = 35;

test("a month's calendar runs in whole weeks from the region's first day", () => {
  const days = monthGrid({
    monthStart: dayKeySchema.parse("2026-12-01"),
    rules: {
      firstDay: MONDAY,
      weekendDays: []
    }
  });
  assert.equal(days.length, DAYS_IN_GRID);
  assert.equal(days[0], "2026-11-30");
  assert.equal(days.at(-1), "2027-01-03");
});

test("months step over year ends, and the busiest day is the one with most time", () => {
  assert.equal(monthStartOf(dayKeySchema.parse("2026-12-21")), "2026-12-01");
  assert.equal(
    addMonths({
      monthStart: dayKeySchema.parse("2026-12-01"),
      count: 1
    }),
    "2027-01-01"
  );
  const totals = new Map([
    [dayKeySchema.parse("2026-12-20"), 180_000],
    [dayKeySchema.parse("2026-12-21"), 3_960_000]
  ]);
  assert.equal(busiestDay(totals), "2026-12-21");
  assert.equal(busiestDay(new Map()), null);
});
