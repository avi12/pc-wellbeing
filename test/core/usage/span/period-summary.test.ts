import assert from "node:assert/strict";
import { test } from "node:test";

import { HOUR_MS } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import { changesOf, figuresOf, summarizePeriod } from "#src/core/usage/span/period-summary.ts";
import { periodOf } from "#src/core/usage/span/span-tools.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import type { UsageRow } from "#src/core/usage/week-usage.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { MONDAY_WEEK } from "#test/support/weeks.ts";

const YEAR = periodOf({
  span: Span.YEAR,
  day: dayKeySchema.parse("2026-12-21"),
  rules: MONDAY_WEEK
});
const MEASURED = {
  from: dayKeySchema.parse("2026-11-30"),
  to: dayKeySchema.parse("2026-12-21")
};

function rowOf({ day, appId, hours }: { day: string; appId: string; hours: number }) {
  return {
    day: dayKeySchema.parse(day),
    appId: appIdSchema.parse(appId),
    milliseconds: hours * HOUR_MS,
    opens: 1
  } satisfies UsageRow;
}

const ROWS = [
  rowOf({
    day: "2026-11-30",
    appId: "a",
    hours: 2
  }),
  rowOf({
    day: "2026-12-01",
    appId: "a",
    hours: 1
  }),
  rowOf({
    day: "2026-12-01",
    appId: "b",
    hours: 3
  })
];

test("a year sums its apps and puts each month's apps on its bar", () => {
  const summary = summarizePeriod({
    period: YEAR,
    rows: ROWS,
    rules: MONDAY_WEEK
  });
  assert.deepEqual(
    summary.apps.map(({ appId, milliseconds }) => [appId, milliseconds / HOUR_MS]),
    [
      ["a", 3],
      ["b", 3]
    ]
  );
  const [november, december] = summary.bars.slice(10);
  assert.equal(november?.milliseconds, 2 * HOUR_MS);
  assert.deepEqual(
    december?.apps.map(({ appId }) => appId),
    ["b", "a"]
  );
});

test("figures average over the measured days only, and changes compare with the period before", () => {
  const figures = figuresOf({
    period: YEAR,
    rows: ROWS,
    counts: [
      {
        day: dayKeySchema.parse("2026-12-01"),
        unlocks: 4,
        notifications: 2
      }
    ],
    measured: MEASURED
  });
  assert.deepEqual(figures, {
    milliseconds: 6 * HOUR_MS,
    average: (6 * HOUR_MS) / 22,
    unlocks: 4,
    notifications: 2
  });
  assert.equal(
    figuresOf({
      period: periodOf({
        span: Span.YEAR,
        day: dayKeySchema.parse("2025-06-01"),
        rules: MONDAY_WEEK
      }),
      rows: [],
      counts: [],
      measured: MEASURED
    }),
    null
  );
  const changes = changesOf({
    now: {
      milliseconds: 3,
      average: 1,
      unlocks: 0,
      notifications: 5
    },
    before: {
      milliseconds: 2,
      average: 1,
      unlocks: 0,
      notifications: 10
    }
  });
  assert.deepEqual(changes?.milliseconds, {
    difference: 1,
    share: 0.5
  });
  assert.equal(changes?.unlocks.share, null);
  assert.equal(changes?.notifications.share, -0.5);
});
