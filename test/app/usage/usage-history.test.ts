import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { test } from "node:test";

import { createCacheRegistry } from "#src/app/usage/finished-days.ts";
import { createUsageHistory } from "#src/app/usage/usage-history.ts";
import { DAY_MS, HOUR_MS, MINUTE_MS, timestampSchema } from "#src/core/duration.ts";
import { CacheAction } from "#src/core/system/memory-pressure.ts";
import { EventType } from "#src/core/usage/events.ts";
import { addDays } from "#src/core/usage/week.ts";
import { createEventStore } from "#src/host/storage/event-store.ts";
import type { EventStore } from "#src/host/storage/event-store.ts";
import { openTestDatabase } from "#test/support/database.ts";
import { eventAt, MIDNIGHT, momentAt } from "#test/support/events.ts";
import { WEEK_START } from "#test/support/weeks.ts";

const USED_DAYS = 14;
const MINUTES_PER_DAY = 24 * 60;
const USED_FROM_MINUTE = 60;
const USED_MINUTES = 30;
/** Today, in the tests: the last day with usage */
const TODAY_MS = MIDNIGHT + (USED_DAYS - 1) * DAY_MS + 12 * HOUR_MS;

/** Events of half an hour of "a" every day for two weeks from `MIDNIGHT`, and a store that counts its loads */
function storeWithUsage(context: TestContext) {
  const store = createEventStore(openTestDatabase(context));
  for (let day = 0; day < USED_DAYS; day++) {
    const start = day * MINUTES_PER_DAY + USED_FROM_MINUTE;
    store.append({
      events: [
        eventAt({
          minutes: start,
          appId: "a"
        }),
        eventAt({
          minutes: start + USED_MINUTES,
          type: EventType.PAUSED,
          appId: "a"
        })
      ],
      measuredUntil: timestampSchema.parse(MIDNIGHT + (start + USED_MINUTES) * MINUTE_MS)
    });
  }
  const counted = {
    loads: 0
  };
  const events: EventStore = {
    ...store,
    between(range) {
      counted.loads++;
      return store.between(range);
    }
  };
  return {
    events,
    counted
  };
}

function dayOf(count: number) {
  return addDays({
    dayKey: WEEK_START,
    count
  });
}

test("a finished day is worked out once, and reads the same as worked out afresh", context => {
  const { events, counted } = storeWithUsage(context);
  let time = momentAt(TODAY_MS);
  function now() {
    return time;
  }
  const history = createUsageHistory({
    events,
    caches: createCacheRegistry(),
    now
  });
  const fresh = createUsageHistory({
    events,
    caches: createCacheRegistry(),
    now,
    cachedDays: 0
  });
  const range = {
    from: dayOf(0),
    to: dayOf(USED_DAYS - 1)
  };

  const first = history.between(range);
  const loadsFirst = counted.loads;
  assert.deepEqual(history.between(range), first);
  assert.equal(counted.loads - loadsFirst, 1, "only the open days load again");
  assert.deepEqual(fresh.between(range), first);
  assert.equal(first.length, USED_DAYS);

  // A new day starts over
  const beforeMidnight = counted.loads;
  time = momentAt(TODAY_MS + DAY_MS);
  history.between(range);
  assert.equal(counted.loads - beforeMidnight, 2, "the finished days and the open days");

  // So does another time zone
  const beforeTrip = counted.loads;
  time = time.withTimeZone("Asia/Tokyo");
  history.between(range);
  assert.equal(counted.loads - beforeTrip, 2);
});

test("no more finished days are kept than asked, the oldest going first", context => {
  const { events, counted } = storeWithUsage(context);
  const history = createUsageHistory({
    events,
    caches: createCacheRegistry(),
    now: () => momentAt(TODAY_MS),
    cachedDays: 3
  });
  history.between({
    from: dayOf(0),
    to: dayOf(USED_DAYS - 1)
  });

  const beforeNewest = counted.loads;
  const newest = dayOf(USED_DAYS - 3);
  history.between({
    from: newest,
    to: newest
  });
  assert.equal(counted.loads, beforeNewest, "the newest finished day is kept");

  const oldest = dayOf(0);
  history.between({
    from: oldest,
    to: oldest
  });
  assert.equal(counted.loads, beforeNewest + 1, "the oldest is gone");
});

test("a publish loads each range of days once", context => {
  const { events, counted } = storeWithUsage(context);
  const history = createUsageHistory({
    events,
    caches: createCacheRegistry(),
    now: () => momentAt(TODAY_MS)
  });
  const today = dayOf(USED_DAYS - 1);
  history.sharing(() => {
    history.day(today);
    history.between({
      from: today,
      to: today
    });
    history.day(today);
  });
  assert.equal(counted.loads, 1);
});

test("unlocks and notifications count on the local day they happened", context => {
  const store = createEventStore(openTestDatabase(context));
  const lateEvening = 23 * 60 + 30;
  store.append({
    events: [
      eventAt({
        minutes: 10,
        type: EventType.UNLOCKED
      }),
      eventAt({
        minutes: 20,
        type: EventType.NOTIFICATION
      }),
      // Half past eleven at night in UTC, already the next day two hours ahead
      eventAt({
        minutes: lateEvening,
        type: EventType.UNLOCKED,
        offsetMinutes: 120
      })
    ],
    measuredUntil: timestampSchema.parse(MIDNIGHT + lateEvening * MINUTE_MS)
  });
  const history = createUsageHistory({
    events: store,
    caches: createCacheRegistry(),
    now: () => momentAt(TODAY_MS)
  });
  const counts = history.countsBetween({
    from: dayOf(0),
    to: dayOf(USED_DAYS - 1)
  });
  assert.deepEqual(counts, [
    {
      day: dayOf(0),
      unlocks: 1,
      notifications: 1
    },
    {
      day: dayOf(1),
      unlocks: 1,
      notifications: 0
    }
  ]);
  assert.deepEqual(
    history.countsBetween({
      from: dayOf(1),
      to: dayOf(1)
    }),
    counts.slice(1)
  );
});

test("memory running low drops the kept days and keeps no more until it recovers", context => {
  const { events, counted } = storeWithUsage(context);
  const caches = createCacheRegistry();
  const history = createUsageHistory({
    events,
    caches,
    now: () => momentAt(TODAY_MS)
  });
  const day = dayOf(0);
  const range = {
    from: day,
    to: day
  };
  function loadsOf() {
    const before = counted.loads;
    history.between(range);
    return counted.loads - before;
  }

  assert.equal(loadsOf(), 1, "worked out the first time");
  assert.equal(loadsOf(), 0, "then kept");

  caches.apply(CacheAction.DROP);
  assert.equal(loadsOf(), 1, "dropped");
  assert.equal(loadsOf(), 1, "and not kept while memory stays low");

  caches.apply(CacheAction.PAUSE);
  assert.equal(loadsOf(), 1);

  caches.apply(CacheAction.KEEP);
  assert.equal(loadsOf(), 1, "worked out once more");
  assert.equal(loadsOf(), 0, "then kept again");
});
