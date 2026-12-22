import assert from "node:assert/strict";
import { test } from "node:test";

import { createCacheRegistry } from "#src/app/usage/finished-days.ts";
import { createUsageHistory } from "#src/app/usage/usage-history.ts";
import { HOUR_MS, MINUTE_MS, timestampSchema } from "#src/core/duration.ts";
import { EventType } from "#src/core/usage/events.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { createEventStore } from "#src/host/storage/event-store.ts";
import { openTestDatabase } from "#test/support/database.ts";
import { eventAt, MIDNIGHT, momentAt } from "#test/support/events.ts";

test("an app that was in front when the app died ends at the last save, not at the next start", context => {
  const database = openTestDatabase(context);
  const events = createEventStore(database);
  events.append({
    events: [
      eventAt({
        minutes: 600,
        appId: "a"
      })
    ],
    measuredUntil: timestampSchema.parse(MIDNIGHT + 10 * HOUR_MS + 20 * MINUTE_MS)
  });
  events.closeOpenApp();
  events.closeOpenApp();

  const stored = events.between({
    from: MIDNIGHT,
    to: timestampSchema.parse(MIDNIGHT + 24 * HOUR_MS)
  });
  assert.deepEqual(
    stored.map(({ type }) => type),
    [EventType.RESUMED, EventType.PAUSED]
  );

  const history = createUsageHistory({
    events,
    caches: createCacheRegistry(),
    now: () => momentAt(MIDNIGHT + 20 * HOUR_MS)
  });
  assert.equal(history.day(dayKeySchema.parse("2026-12-07")).milliseconds, 20 * MINUTE_MS);
});

test("events read back in the order they were written, even after the clock was set back", context => {
  const events = createEventStore(openTestDatabase(context));
  const written = [
    eventAt({
      minutes: 60,
      appId: "a"
    }),
    // The clock went back half an hour
    eventAt({
      minutes: 30,
      type: EventType.PAUSED,
      appId: "a"
    }),
    eventAt({
      minutes: 45,
      type: EventType.UNLOCKED
    })
  ];
  events.append({
    events: written,
    measuredUntil: timestampSchema.parse(MIDNIGHT + HOUR_MS)
  });

  assert.deepEqual(
    events.between({
      from: MIDNIGHT,
      to: timestampSchema.parse(MIDNIGHT + 24 * HOUR_MS)
    }),
    written
  );
});

test("a row no event could be is refused, not read", context => {
  const database = openTestDatabase(context);
  const events = createEventStore(database);
  database.exec(`INSERT INTO events (type, timestamp, offset_minutes, app_id) VALUES (99, ${MIDNIGHT}, 0, NULL)`);

  assert.throws(() =>
    events.between({
      from: MIDNIGHT,
      to: timestampSchema.parse(MIDNIGHT + HOUR_MS)
    })
  );
});
