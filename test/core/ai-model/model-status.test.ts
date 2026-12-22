import assert from "node:assert/strict";
import { test } from "node:test";

import { percentOf } from "#src/core/ai-model/model-status.ts";

test("a share is a whole percent, rounded down and never past the whole", () => {
  const cases = [
    {
      part: 0,
      whole: 200,
      percent: 0
    },
    {
      part: 199,
      whole: 200,
      percent: 99
    },
    {
      part: 200,
      whole: 200,
      percent: 100
    },
    {
      part: 300,
      whole: 200,
      percent: 100
    },
    {
      part: 50,
      whole: 0,
      percent: 0
    }
  ];
  for (const { part, whole, percent } of cases) {
    assert.equal(
      percentOf({
        part,
        whole
      }),
      percent,
      `${part} of ${whole}`
    );
  }
});
