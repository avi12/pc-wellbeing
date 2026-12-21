import assert from "node:assert/strict";
import { test } from "node:test";

import { HEAT_STOPS, heatOf } from "#src/core/usage/calendar/heat.ts";

const LONGEST = 100;

test("an unused cell has no heat, and the longest the top level", () => {
  assert.deepEqual(
    heatOf({
      amount: 0,
      longest: LONGEST
    }),
    {
      level: 0,
      isHighHeat: false
    }
  );
  assert.deepEqual(
    heatOf({
      amount: LONGEST,
      longest: LONGEST
    }),
    {
      level: HEAT_STOPS.length,
      isHighHeat: true
    }
  );
});

test("a little use still shows, and heat rises with time", () => {
  const levels = [1, 10, 40, 70].map(
    amount =>
      heatOf({
        amount,
        longest: LONGEST
      }).level
  );
  assert.ok(levels.every(level => level > 0));
  assert.deepEqual(levels, levels.toSorted());
  assert.equal(
    heatOf({
      amount: 1,
      longest: LONGEST
    }).isHighHeat,
    false
  );
});
