import assert from "node:assert/strict";
import { test } from "node:test";

import { MINUTE_MS } from "#src/core/duration.ts";
import { summarizeDay } from "#src/core/usage/day-usage.ts";
import { EventType } from "#src/core/usage/events.ts";
import { buildPeriods } from "#src/core/usage/periods.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { eventAt, MIDNIGHT, TEST_TIME_ZONE } from "#test/support/events.ts";

const { PAUSED } = EventType;
const MINUTES_PER_HOUR = 60;
const LAST_HOUR = 23;

/** An app in front from `from` to `to`, in minutes after `MIDNIGHT` */
function inFront({ appId, from, to }: { appId: string; from: number; to: number }) {
  return [
    eventAt({
      minutes: from,
      appId
    }),
    eventAt({
      minutes: to,
      type: PAUSED,
      appId
    })
  ];
}

function dayOf(events: ReturnType<typeof inFront>) {
  return summarizeDay({
    day: dayKeySchema.parse("2026-12-07"),
    events,
    timeZone: TEST_TIME_ZONE,
    periods: buildPeriods({
      events,
      until: MIDNIGHT
    })
  });
}

const day = dayOf([
  ...inFront({
    appId: "a",
    from: 50,
    to: 80
  }),
  ...inFront({
    appId: "b",
    from: 80,
    to: 90
  }),
  // Back after ten minutes away: a new open
  ...inFront({
    appId: "a",
    from: 90,
    to: 130
  }),
  // Back at once: the same visit
  ...inFront({
    appId: "a",
    from: 130,
    to: 150
  }),
  // Runs past midnight, into a day of its own
  ...inFront({
    appId: "c",
    from: LAST_HOUR * MINUTES_PER_HOUR + 50,
    to: 24 * MINUTES_PER_HOUR + 10
  })
]);

test("each hour lists its apps, the longest first, with opens in the hour they happened", () => {
  assert.equal(day.hourApps.length, 24);
  assert.deepEqual(day.hourApps.slice(0, 4), [
    [
      {
        appId: "a",
        milliseconds: 10 * MINUTE_MS,
        opens: 1
      }
    ],
    [
      {
        appId: "a",
        milliseconds: 50 * MINUTE_MS,
        opens: 1
      },
      {
        appId: "b",
        milliseconds: 10 * MINUTE_MS,
        opens: 1
      }
    ],
    [
      {
        appId: "a",
        milliseconds: 30 * MINUTE_MS,
        opens: 0
      }
    ],
    []
  ]);
  assert.deepEqual(day.hourApps[LAST_HOUR], [
    {
      appId: "c",
      milliseconds: 10 * MINUTE_MS,
      opens: 1
    }
  ]);
});

test("each hour's apps add up to the hour, and their opens to the day's", () => {
  for (const [hour, apps] of day.hourApps.entries()) {
    assert.equal(
      apps.reduce((sum, { milliseconds }) => sum + milliseconds, 0),
      day.hours[hour]
    );
  }

  const hourlyOpens = new Map<string, number>();
  for (const { appId, opens } of day.hourApps.flat()) {
    hourlyOpens.set(appId, (hourlyOpens.get(appId) ?? 0) + opens);
  }
  assert.deepEqual(new Map(day.apps.map(({ appId, opens }) => [appId, opens])), hourlyOpens);
});
