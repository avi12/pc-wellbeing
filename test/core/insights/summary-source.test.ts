import assert from "node:assert/strict";
import { test } from "node:test";

import { sourcesToTry, SummarySource } from "#src/core/insights/summary-source.ts";

test("Copilot goes first when chosen, with the local model behind it when it is on this PC", () => {
  assert.deepEqual(
    sourcesToTry({
      isOn: true,
      chosen: SummarySource.COPILOT,
      isLocalModelReady: true
    }),
    [SummarySource.COPILOT, SummarySource.LOCAL]
  );
  assert.deepEqual(
    sourcesToTry({
      isOn: true,
      chosen: SummarySource.COPILOT,
      isLocalModelReady: false
    }),
    [SummarySource.COPILOT]
  );
});

test("the local model alone writes when chosen, and nothing does without it", () => {
  assert.deepEqual(
    sourcesToTry({
      isOn: true,
      chosen: SummarySource.LOCAL,
      isLocalModelReady: true
    }),
    [SummarySource.LOCAL]
  );
  assert.deepEqual(
    sourcesToTry({
      isOn: true,
      chosen: SummarySource.LOCAL,
      isLocalModelReady: false
    }),
    []
  );
});

test("nothing writes while AI summaries are off, whatever is chosen", () => {
  for (const chosen of Object.values(SummarySource)) {
    assert.deepEqual(
      sourcesToTry({
        isOn: false,
        chosen,
        isLocalModelReady: true
      }),
      []
    );
  }
});
