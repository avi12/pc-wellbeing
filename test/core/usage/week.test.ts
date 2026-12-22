import assert from "node:assert/strict";
import { test } from "node:test";

import { addDays, dayKeySchema, weekdayOf, weekRulesOf, weekStartOf } from "#src/core/usage/week.ts";
import { MONDAY_WEEK } from "#test/support/weeks.ts";

/** A Wednesday */
const WEDNESDAY = dayKeySchema.parse("2026-12-23");
const SUNDAY = 0;
const FRIDAY = 5;
const SATURDAY = 6;

test("a week starts on the day the region's rules say", () => {
  assert.equal(
    weekStartOf({
      date: Temporal.PlainDate.from(WEDNESDAY),
      rules: MONDAY_WEEK
    }),
    "2026-12-21"
  );
  assert.equal(
    weekStartOf({
      date: Temporal.PlainDate.from(WEDNESDAY),
      rules: weekRulesOf("he-IL")
    }),
    "2026-12-20"
  );
});

test("a week's first day starts its own week", () => {
  const monday = Temporal.PlainDate.from("2026-12-21");
  assert.equal(
    weekStartOf({
      date: monday,
      rules: MONDAY_WEEK
    }),
    "2026-12-21"
  );
});

test("a region's week names its first day and its weekend", () => {
  assert.deepEqual(weekRulesOf("he-IL"), {
    firstDay: SUNDAY,
    weekendDays: [FRIDAY, SATURDAY]
  });
});

test("days are counted on the calendar, so a daylight saving change moves no day", () => {
  assert.equal(
    addDays({
      dayKey: dayKeySchema.parse("2026-03-28"),
      count: 2
    }),
    "2026-03-30"
  );
  assert.equal(weekdayOf(WEDNESDAY), 3);
});
