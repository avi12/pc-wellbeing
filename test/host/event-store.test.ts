import assert from "node:assert/strict";
import { test } from "node:test";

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
    now: () => momentAt(MIDNIGHT + 20 * HOUR_MS)
  });
  assert.equal(history.day(dayKeySchema.parse("2026-12-07")).milliseconds, 20 * MINUTE_MS);
});
