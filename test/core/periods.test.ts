import assert from "node:assert/strict";
import { test } from "node:test";

import { HOUR_MS, MINUTE_MS, timestampSchema } from "#src/core/duration.ts";
import { summarizeDay } from "#src/core/usage/day-usage.ts";
import { EventType } from "#src/core/usage/events.ts";
import { buildPeriods, usageRowsOf } from "#src/core/usage/periods.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { eventAt, eventAtTime, MIDNIGHT, TEST_TIME_ZONE } from "#test/support/events.ts";

const { PAUSED } = EventType;

function rowsOf({
  events,
  until = MIDNIGHT
}: {
  events: Parameters<typeof buildPeriods>[0]["events"];
  until?: number;
}) {
  return usageRowsOf({
    periods: buildPeriods({
      events,
      until: timestampSchema.parse(until)
    }),
    timeZone: TEST_TIME_ZONE
  });
}

test("a resume and a pause make a period, and a return makes a second open", () => {
  const rows = rowsOf({
    events: [
      eventAt({
        minutes: 60,
        appId: "a"
      }),
      eventAt({
        minutes: 70,
        type: PAUSED,
        appId: "a"
      }),
      eventAt({
        minutes: 70,
        appId: "b"
      }),
      eventAt({
        minutes: 75,
        type: PAUSED,
        appId: "b"
      }),
      eventAt({
        minutes: 75,
        appId: "a"
      }),
      eventAt({
        minutes: 80,
        type: PAUSED,
        appId: "a"
      })
    ]
  });
  assert.deepEqual(rows, [
    {
      day: dayKeySchema.parse("2026-12-07"),
      appId: "a",
      milliseconds: 15 * MINUTE_MS,
      opens: 2
    },
    {
      day: dayKeySchema.parse("2026-12-07"),
      appId: "b",
      milliseconds: 5 * MINUTE_MS,
      opens: 1
    }
  ]);
});

test("coming back within a moment is not another open", () => {
  const [row] = rowsOf({
    events: [
      eventAt({
        minutes: 0,
        appId: "a"
      }),
      eventAt({
        minutes: 10,
        type: PAUSED,
        appId: "a"
      }),
      eventAt({
        minutes: 10.01,
        appId: "a"
      }),
      eventAt({
        minutes: 20,
        type: PAUSED,
        appId: "a"
      })
    ]
  });
  assert.equal(row?.opens, 1);
});

test("a period over midnight counts on both days, and its open on the first", () => {
  const rows = rowsOf({
    events: [
      eventAt({
        minutes: 23 * 60 + 30,
        appId: "a"
      }),
      eventAt({
        minutes: 25 * 60,
        type: PAUSED,
        appId: "a"
      })
    ]
  });
  assert.deepEqual(rows, [
    {
      day: dayKeySchema.parse("2026-12-07"),
      appId: "a",
      milliseconds: 30 * MINUTE_MS,
      opens: 1
    },
    {
      day: "2026-12-08",
      appId: "a",
      milliseconds: HOUR_MS,
      opens: 0
    }
  ]);
});

test("a day is the day it was where the PC was", () => {
  const [row] = rowsOf({
    events: [
      eventAt({
        minutes: 23 * 60,
        appId: "a",
        offsetMinutes: 120
      }),
      eventAt({
        minutes: 23 * 60 + 10,
        type: PAUSED,
        appId: "a",
        offsetMinutes: 120
      })
    ]
  });
  assert.equal(row?.day, "2026-12-08");
});

test("an app still in front counts until now, and a clock set back counts nothing", () => {
  const open = rowsOf({
    events: [
      eventAt({
        minutes: 0,
        appId: "a"
      })
    ],
    until: MIDNIGHT + HOUR_MS
  });
  assert.equal(open[0]?.milliseconds, HOUR_MS);

  const setBack = rowsOf({
    events: [
      eventAt({
        minutes: 30,
        appId: "a"
      }),
      eventAt({
        minutes: 10,
        type: PAUSED,
        appId: "a"
      })
    ]
  });
  assert.deepEqual(setBack, []);
});

test("a day adds up its hours, unlocks and notifications", () => {
  const events = [
    eventAt({
      minutes: 50,
      type: EventType.UNLOCKED
    }),
    eventAt({
      minutes: 50,
      appId: "a"
    }),
    eventAt({
      minutes: 55,
      type: EventType.NOTIFICATION
    }),
    eventAt({
      minutes: 80,
      type: PAUSED,
      appId: "a"
    }),
    eventAt({
      minutes: 24 * 60 + 1,
      type: EventType.UNLOCKED
    })
  ];
  const day = summarizeDay({
    day: dayKeySchema.parse("2026-12-07"),
    events,
    timeZone: TEST_TIME_ZONE,
    periods: buildPeriods({
      events,
      until: MIDNIGHT
    })
  });
  assert.equal(day.milliseconds, 30 * MINUTE_MS);
  assert.deepEqual(day.hours.slice(0, 3), [10 * MINUTE_MS, 20 * MINUTE_MS, 0]);
  assert.equal(day.unlocks, 1);
  assert.equal(day.notifications, 1);
});

const NEW_YORK = "America/New_York";
const LORD_HOWE = "Australia/Lord_Howe";

/** The hours of a day in `zone` with one app in front from `from` to `to`, local times of that day */
function zoneHours({ zone = NEW_YORK, day, from, to }: { zone?: string; day: string; from: string; to: string }) {
  const events = [
    eventAtTime({
      time: `${day}T${from}[${zone}]`,
      appId: "a"
    }),
    eventAtTime({
      time: `${day}T${to}[${zone}]`,
      type: PAUSED,
      appId: "a"
    })
  ];
  return summarizeDay({
    day: dayKeySchema.parse(day),
    events,
    timeZone: zone,
    periods: buildPeriods({
      events,
      until: MIDNIGHT
    })
  });
}

test("a day that sets the clock forward skips the hour that never was", () => {
  // At 2:00 the clock jumps to 3:00: 1:30 to 3:30 is one hour
  const day = zoneHours({
    day: "2026-03-08",
    from: "01:30",
    to: "03:30"
  });
  assert.equal(day.milliseconds, HOUR_MS);
  assert.deepEqual(day.hours.slice(1, 4), [30 * MINUTE_MS, 0, 30 * MINUTE_MS]);
});

test("a day that sets the clock back counts the hour it lives twice", () => {
  // At 2:00 the clock goes back to 1:00: 0:30 to the second 1:30 is two hours
  const day = zoneHours({
    day: "2026-11-01",
    from: "00:30",
    to: "01:30-05:00"
  });
  assert.equal(day.milliseconds, 2 * HOUR_MS);
  assert.deepEqual(day.hours.slice(0, 3), [30 * MINUTE_MS, 90 * MINUTE_MS, 0]);
  assert.deepEqual(day.hourApps.slice(0, 3), [
    [
      {
        appId: "a",
        milliseconds: 30 * MINUTE_MS,
        opens: 1
      }
    ],
    [
      {
        appId: "a",
        milliseconds: 90 * MINUTE_MS,
        opens: 0
      }
    ],
    []
  ]);
});

test("a day that sets the clock back half an hour ends its hours", () => {
  // At 2:00 the clock goes back to 1:30: 1:00 to the second 1:45 is 75 minutes, all in hour 1
  const day = zoneHours({
    zone: LORD_HOWE,
    day: "2026-04-05",
    from: "01:00",
    to: "01:45+10:30"
  });
  assert.equal(day.milliseconds, 75 * MINUTE_MS);
  assert.deepEqual(day.hours.slice(0, 3), [0, 75 * MINUTE_MS, 0]);
});
