import assert from "node:assert/strict";
import { test } from "node:test";

import { HOUR_MS } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import { monthStartOf } from "#src/core/usage/calendar/month.ts";
import { figuresOf } from "#src/core/usage/span/period-summary.ts";
import { barsOf, periodOf, shiftPeriod, spanToolsOf, totalsByBar } from "#src/core/usage/span/span-tools.ts";
import { Span, SPANS } from "#src/core/usage/span/spans.ts";
import type { SpanDefinition } from "#src/core/usage/span/spans.ts";
import { dayKeyOf, dayKeySchema, plainDateOf } from "#src/core/usage/week.ts";
import { MONDAY_WEEK } from "#test/support/weeks.ts";

const MONDAY = dayKeySchema.parse("2026-12-21");
const DAYS_IN_DECEMBER = 31;
const MONTHS_PER_YEAR = 12;
const YEARS_PER_BLOCK = 12;
const DAYS_PER_WEEK = 7;

const ROWS = ["2015-12-31", "2016-03-02", "2025-12-31", "2026-01-15", "2026-12-01", "2026-12-21", "2026-12-22"].map(
  day => ({
    day: dayKeySchema.parse(day),
    appId: appIdSchema.parse("a"),
    milliseconds: HOUR_MS,
    opens: 1
  })
);

function periodAt(span: Span) {
  return periodOf({
    span,
    day: MONDAY,
    rules: MONDAY_WEEK
  });
}

function hoursByBar(span: Span) {
  return totalsByBar({
    period: periodAt(span),
    rows: ROWS,
    rules: MONDAY_WEEK
  }).map(milliseconds => milliseconds / HOUR_MS);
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
  assert.equal(
    barsOf({
      period: periodAt(Span.DAY),
      rules: MONDAY_WEEK
    }).length,
    0
  );
  assert.equal(
    barsOf({
      period: periodAt(Span.WEEK),
      rules: MONDAY_WEEK
    }).length,
    7
  );
  assert.equal(
    barsOf({
      period: periodAt(Span.MONTH),
      rules: MONDAY_WEEK
    }).length,
    DAYS_IN_DECEMBER
  );
  const months = barsOf({
    period: periodAt(Span.YEAR),
    rules: MONDAY_WEEK
  });
  assert.equal(months.length, MONTHS_PER_YEAR);
  assert.deepEqual(months[1], {
    span: Span.MONTH,
    first: "2026-02-01",
    last: "2026-02-28"
  });
});

test("a block of years starts on a multiple of its size, and has a bar a year", () => {
  assert.deepEqual(periodAt(Span.YEAR_BLOCK), {
    span: Span.YEAR_BLOCK,
    first: "2016-01-01",
    last: "2027-12-31"
  });
  const years = barsOf({
    period: periodAt(Span.YEAR_BLOCK),
    rules: MONDAY_WEEK
  });
  assert.equal(years.length, YEARS_PER_BLOCK);
  assert.equal(years.at(-1)?.first, "2027-01-01");
});

test("every span's bars fill its period end to end, with no gap or overlap", () => {
  for (const span of Object.values(Span)) {
    const period = periodAt(span);
    const bars = barsOf({
      period,
      rules: MONDAY_WEEK
    });
    const isDrawnApart = SPANS[span].bar === null;
    if (isDrawnApart) {
      assert.equal(bars.length, 0);
      continue;
    }

    assert.equal(bars.at(0)?.first, period.first);
    assert.equal(bars.at(-1)?.last, period.last);
    for (const [i, bar] of bars.entries()) {
      const next = bars[i + 1];
      if (next !== undefined) {
        assert.equal(dayKeyOf(plainDateOf(bar.last).add({ days: 1 })), next.first);
      }
    }
  }
});

test("each span adds its rows up into its bars, and leaves out rows outside the period", () => {
  assert.deepEqual(hoursByBar(Span.DAY), []);
  assert.deepEqual(hoursByBar(Span.WEEK), [1, 1, 0, 0, 0, 0, 0]);
  const december = hoursByBar(Span.MONTH);
  assert.equal(december.length, DAYS_IN_DECEMBER);
  assert.equal(december[0], 1);
  assert.equal(december[20], 1);
  assert.equal(december[21], 1);
  assert.equal(december[30], 0);
  const months = hoursByBar(Span.YEAR);
  assert.equal(months.length, MONTHS_PER_YEAR);
  assert.deepEqual([months[0], months[1], months[11]], [1, 0, 3]);
  assert.deepEqual(hoursByBar(Span.YEAR_BLOCK), [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 4, 0]);
});

const Quarter = {
  ...Span,
  QUARTER: "quarter"
} as const;
type Quarter = (typeof Quarter)[keyof typeof Quarter];
const MONTHS_PER_QUARTER = 3;

test("a span added only to the table steps, bars and adds up like the others", () => {
  const withQuarter: Record<Quarter, SpanDefinition<Quarter>> = {
    ...SPANS,
    [Quarter.QUARTER]: {
      ...SPANS[Span.MONTH],
      step: {
        unit: "months",
        size: MONTHS_PER_QUARTER
      },
      startOf({ day }) {
        const date = plainDateOf(monthStartOf(day));
        return dayKeyOf(date.with({ month: date.month - ((date.month - 1) % MONTHS_PER_QUARTER) }));
      },
      bar: Span.WEEK,
      keyLength: null
    }
  };
  const tools = spanToolsOf(withQuarter);
  const quarter = tools.periodOf({
    span: Quarter.QUARTER,
    day: MONDAY,
    rules: MONDAY_WEEK
  });
  assert.deepEqual(quarter, {
    span: Quarter.QUARTER,
    first: "2026-10-01",
    last: "2026-12-31"
  });
  assert.equal(
    tools.shiftPeriod({
      period: quarter,
      count: 1,
      rules: MONDAY_WEEK
    }).first,
    "2027-01-01"
  );

  const weeks = tools.barsOf({
    period: quarter,
    rules: MONDAY_WEEK
  });
  assert.equal(weeks.at(0)?.first, "2026-09-28");
  assert.equal(weeks.at(-1)?.first, "2026-12-28");
  const totals = tools.totalsByBar({
    period: quarter,
    rows: ROWS,
    rules: MONDAY_WEEK
  });
  assert.equal(totals.length, weeks.length);
  assert.equal(totals.at(-2), 2 * HOUR_MS);
  assert.equal(
    figuresOf({
      period: quarter,
      rows: ROWS,
      counts: [],
      measured: {
        from: quarter.first,
        to: MONDAY
      }
    })?.milliseconds,
    3 * HOUR_MS
  );
  assert.equal(weeks.length > DAYS_PER_WEEK, true);
});
