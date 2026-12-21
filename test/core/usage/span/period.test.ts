import assert from "node:assert/strict";
import { test } from "node:test";

import { barsOf, measuredDaysOf, periodOf, shiftPeriod, Span } from "#src/core/usage/span/period.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { MONDAY_WEEK } from "#test/support/weeks.ts";

const MONDAY = dayKeySchema.parse("2026-12-21");
const DAYS_IN_DECEMBER = 31;
const MONTHS_PER_YEAR = 12;

function periodAt(span: Span) {
  return periodOf({
    span,
    day: MONDAY,
    rules: MONDAY_WEEK
  });
}

test("each span holds the day in its own period, a week from the region's first day", () => {
  assert.deepEqual(periodAt(Span.DAY), {
    span: Span.DAY,
    first: "2026-12-21",
    last: "2026-12-21"
  });
  assert.deepEqual(periodAt(Span.WEEK), {
    span: Span.WEEK,
    first: "2026-12-21",
    last: "2026-12-27"
  });
  assert.deepEqual(periodAt(Span.MONTH), {
    span: Span.MONTH,
    first: "2026-12-01",
    last: "2026-12-31"
  });
  assert.deepEqual(periodAt(Span.YEAR), {
    span: Span.YEAR,
    first: "2026-01-01",
    last: "2026-12-31"
  });
});

test("periods step back and on by their own span, over month and year ends", () => {
  const steps = [
    [Span.DAY, 1, "2026-12-22"],
    [Span.WEEK, -1, "2026-12-14"],
    [Span.MONTH, 1, "2027-01-01"],
    [Span.YEAR, -1, "2025-01-01"]
  ] as const;
  for (const [span, count, first] of steps) {
    assert.equal(
      shiftPeriod({
        period: periodAt(span),
        count,
        rules: MONDAY_WEEK
      }).first,
      first
    );
  }
});

test("a month has a bar a day, a year a bar a month, and a day none", () => {
  assert.equal(barsOf(periodAt(Span.DAY)).length, 0);
  assert.equal(barsOf(periodAt(Span.WEEK)).length, 7);
  assert.equal(barsOf(periodAt(Span.MONTH)).length, DAYS_IN_DECEMBER);
  const months = barsOf(periodAt(Span.YEAR));
  assert.equal(months.length, MONTHS_PER_YEAR);
  assert.deepEqual(months[1], {
    span: Span.MONTH,
    first: "2026-02-01",
    last: "2026-02-28"
  });
});

test("only the days between the first measured one and today count", () => {
  const measured = {
    from: dayKeySchema.parse("2026-12-10"),
    to: MONDAY
  };
  assert.deepEqual(
    measuredDaysOf({
      period: periodAt(Span.MONTH),
      measured
    }),
    {
      from: "2026-12-10",
      to: "2026-12-21",
      count: 12
    }
  );
  const lastYear = shiftPeriod({
    period: periodAt(Span.YEAR),
    count: -1,
    rules: MONDAY_WEEK
  });
  assert.equal(
    measuredDaysOf({
      period: lastYear,
      measured
    }),
    null
  );
});
