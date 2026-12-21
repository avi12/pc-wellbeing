import assert from "node:assert/strict";
import { test } from "node:test";

import { sourcesToTry, SummarySource } from "#src/core/insights/summary-source.ts";

test("Copilot goes first when chosen, with Gemma behind it when it is on this PC", () => {
  assert.deepEqual(
    sourcesToTry({
      isOn: true,
      chosen: SummarySource.COPILOT,
      isGemmaReady: true
    }),
    [SummarySource.COPILOT, SummarySource.GEMMA]
  );
  assert.deepEqual(
    sourcesToTry({
      isOn: true,
      chosen: SummarySource.COPILOT,
      isGemmaReady: false
    }),
    [SummarySource.COPILOT]
  );
});

test("Gemma alone writes when chosen, and nothing does without it", () => {
  assert.deepEqual(
    sourcesToTry({
      isOn: true,
      chosen: SummarySource.GEMMA,
      isGemmaReady: true
    }),
    [SummarySource.GEMMA]
  );
  assert.deepEqual(
    sourcesToTry({
      isOn: true,
      chosen: SummarySource.GEMMA,
      isGemmaReady: false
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
        isGemmaReady: true
      }),
      []
    );
  }
});
