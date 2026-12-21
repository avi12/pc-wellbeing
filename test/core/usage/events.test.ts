import assert from "node:assert/strict";
import { test } from "node:test";

import { COUNTED_TYPES, EVENT_TYPES, EventType, FRONT_TYPES } from "#src/core/usage/events.ts";

test("only resumes and pauses change the app in front, and only a resume brings one there", () => {
  assert.deepEqual(FRONT_TYPES, [EventType.RESUMED, EventType.PAUSED]);
  const openers = Object.values(EventType).filter(type => EVENT_TYPES[type].opensApp);
  assert.deepEqual(openers, [EventType.RESUMED]);
});

test("notifications and unlocks are counted per day, each into its own field", () => {
  assert.deepEqual(COUNTED_TYPES, [
    {
      type: EventType.NOTIFICATION,
      countedAs: "notifications"
    },
    {
      type: EventType.UNLOCKED,
      countedAs: "unlocks"
    }
  ]);
});
