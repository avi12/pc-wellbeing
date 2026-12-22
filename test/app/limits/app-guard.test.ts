import assert from "node:assert/strict";
import { test } from "node:test";

import { createAppGuard } from "#src/app/limits/app-guard.ts";
import { createFocus } from "#src/app/limits/focus.ts";
import { createCacheRegistry } from "#src/app/usage/finished-days.ts";
import { createUsageHistory } from "#src/app/usage/usage-history.ts";
import { MINUTE_MS, SECOND_MS, timestampSchema } from "#src/core/duration.ts";
import { minutesSchema } from "#src/core/limits/app-rules.ts";
import { EventType } from "#src/core/usage/events.ts";
import { createAppStore } from "#src/host/storage/app-store.ts";
import { createEventStore } from "#src/host/storage/event-store.ts";
import { createSettingsStore } from "#src/host/storage/settings-store.ts";
import { windowHandleSchema } from "#src/host/tracking/front-window.ts";
import { APP_A, openTestDatabase } from "#test/support/database.ts";
import { eventAt, MIDNIGHT, momentAt } from "#test/support/events.ts";

test("a timer counts what was used before the start, pauses the app, and lets it back after midnight", context => {
  const database = openTestDatabase(context);
  const apps = createAppStore(database);
  const events = createEventStore(database);
  const clock = { time: MIDNIGHT + 12 * 60 * MINUTE_MS };
  function now() {
    return momentAt(clock.time);
  }

  apps.changeRules({
    appId: APP_A,
    changes: {
      limitMinutes: minutesSchema.parse(15)
    }
  });
  events.append({
    events: [
      eventAt({
        minutes: 600,
        appId: APP_A
      }),
      eventAt({
        minutes: 614,
        type: EventType.PAUSED,
        appId: APP_A
      })
    ],
    measuredUntil: timestampSchema.parse(clock.time)
  });

  const minimized: bigint[] = [];
  const told: string[] = [];
  const watch = createAppGuard({
    apps,
    history: createUsageHistory({
      events,
      caches: createCacheRegistry(),
      now
    }),
    focus: createFocus({
      setting: createSettingsStore(database).focus,
      now
    }),
    minimize: handle => minimized.push(handle),
    tell: ({ notice }) => told.push(notice.kind),
    now
  });
  const app = {
    id: APP_A,
    handle: windowHandleSchema.parse(7n)
  };

  watch({
    app,
    milliseconds: SECOND_MS
  });
  assert.deepEqual(minimized, []);
  watch({
    app,
    milliseconds: MINUTE_MS
  });
  assert.deepEqual(minimized, [7n]);
  assert.deepEqual(told, ["limitReached"]);

  clock.time += 24 * 60 * MINUTE_MS;
  watch({
    app,
    milliseconds: SECOND_MS
  });
  assert.deepEqual(minimized, [7n]);
});
