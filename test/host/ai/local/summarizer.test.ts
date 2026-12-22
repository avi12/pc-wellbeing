import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { CURRENT_LOCAL_MODEL } from "#src/core/ai-model/local-models.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { modelPathsIn } from "#src/host/ai/local/model-assets.ts";
import { createSummarizer } from "#src/host/ai/local/summarizer.ts";

test("the summarizer receives the abort and starts no runner", async () => {
  const controller = new AbortController();
  controller.abort();
  const summarize = createSummarizer({
    paths: modelPathsIn(path.join(tmpdir(), "no-model-here")),
    installed: () => CURRENT_LOCAL_MODEL
  });
  await assert.rejects(
    summarize({
      brief: {
        span: Span.DAY,
        isOver: true,
        signals: []
      },
      signal: controller.signal
    }),
    { name: "AbortError" }
  );
});
