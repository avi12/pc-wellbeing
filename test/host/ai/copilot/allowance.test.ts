import assert from "node:assert/strict";
import { test } from "node:test";

import { HOUR_MS } from "#src/core/duration.ts";
import { isPaused, pauseEnd } from "#src/host/ai/copilot/allowance.ts";

const NOW = Temporal.Instant.from("2026-10-21T15:00:00Z").epochMilliseconds;

test("a stated reset is waited for", () => {
  const until = pauseEnd({
    now: NOW,
    resetAt: "2026-10-22T00:00:00+00:00"
  });
  assert.equal(until, Temporal.Instant.from("2026-10-22T00:00:00Z").epochMilliseconds);
  assert.ok(
    isPaused({
      now: Temporal.Instant.from("2026-10-21T23:59:00Z").epochMilliseconds,
      until
    })
  );
  assert.ok(
    !isPaused({
      now: until,
      until
    })
  );
});

test("no reset, or an implausible one, parks Copilot for an hour", () => {
  for (const resetAt of [undefined, "soon", "2026-10-21T14:00:00Z", "2026-11-01T00:00:00Z"]) {
    assert.equal(
      pauseEnd({
        now: NOW,
        resetAt
      }),
      NOW + HOUR_MS,
      resetAt
    );
  }
});

test("a pause further off than a day is dropped", () => {
  assert.ok(
    !isPaused({
      now: NOW,
      until: Temporal.Instant.from("2026-11-01T00:00:00Z").epochMilliseconds
    })
  );
});
