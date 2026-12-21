import assert from "node:assert/strict";
import { test } from "node:test";

import { SECOND_MS } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import { EventType } from "#src/core/usage/events.ts";
import { createTracker } from "#src/host/tracking/tracker.ts";
import { MIDNIGHT } from "#test/support/events.ts";

/** A tracker with a clock the test moves */
function trackerAt() {
  const clock: { time: number } = { time: MIDNIGHT };
  const tracker = createTracker({ now: () => clock.time });
  return {
    tracker,
    look({ after, appId, isLocked = false }: { after: number; appId: string | null; isLocked?: boolean }) {
      clock.time += after;
      return tracker.look({
        appId: appId === null ? null : appIdSchema.parse(appId),
        isLocked
      });
    },
    events: () => tracker.take().events.map(({ type, appId, timestamp }) => [type, appId, timestamp - MIDNIGHT])
  };
}

test("only changes become events", () => {
  const { look, events } = trackerAt();
  look({
    after: SECOND_MS,
    appId: "a"
  });
  assert.equal(
    look({
      after: SECOND_MS,
      appId: "a"
    }),
    SECOND_MS
  );
  assert.equal(
    look({
      after: SECOND_MS,
      appId: "b"
    }),
    0
  );
  assert.deepEqual(events(), [
    [EventType.RESUMED, "a", 1000],
    [EventType.PAUSED, "a", 3000],
    [EventType.RESUMED, "b", 3000]
  ]);
});

test("time asleep belongs to no app", () => {
  const { look, events } = trackerAt();
  look({
    after: 0,
    appId: "a"
  });
  assert.equal(
    look({
      after: 60 * SECOND_MS,
      appId: "a"
    }),
    0
  );
  assert.deepEqual(events(), [
    [EventType.RESUMED, "a", 0],
    [EventType.PAUSED, "a", 0],
    [EventType.RESUMED, "a", 60_000]
  ]);
});

test("leaving the lock screen is an unlock, once", () => {
  const { look, events } = trackerAt();
  look({
    after: SECOND_MS,
    appId: null,
    isLocked: true
  });
  look({
    after: SECOND_MS,
    appId: null,
    isLocked: true
  });
  look({
    after: SECOND_MS,
    appId: null
  });
  look({
    after: SECOND_MS,
    appId: null
  });
  assert.deepEqual(events(), [[EventType.UNLOCKED, null, 3000]]);
});
