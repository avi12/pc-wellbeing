import assert from "node:assert/strict";
import { test } from "node:test";

import { SummarySource } from "#src/core/insights/summary-source.ts";
import type { SummarySource as Source } from "#src/core/insights/summary-source.ts";
import { summarySchema } from "#src/core/insights/summary.ts";
import { createSummaryWriter } from "#src/host/ai/summary-writer.ts";

const GEMMA_SUMMARY = summarySchema.parse({
  headline: "From Gemma",
  text: "Written on this PC."
});

function writerWith({ chosen, reply, isGemmaReady }: { chosen: Source; reply: string | null; isGemmaReady: boolean }) {
  const asked: string[] = [];
  const writer = createSummaryWriter({
    setting: {
      isOn: () => true,
      set() {}
    },
    source: {
      get: () => chosen,
      set() {}
    },
    isGemmaReady: () => isGemmaReady,
    async gemma() {
      asked.push(SummarySource.GEMMA);
      return GEMMA_SUMMARY;
    },
    copilot: {
      async ask() {
        asked.push(SummarySource.COPILOT);
        return reply;
      }
    }
  });
  return {
    writer,
    asked
  };
}

test("Copilot's answer is the summary when it gives one", async () => {
  const { writer, asked } = writerWith({
    chosen: SummarySource.COPILOT,
    reply: "**A steady week**####Little changed.",
    isGemmaReady: true
  });
  assert.deepEqual(await writer.write([]), {
    headline: "A steady week",
    text: "Little changed."
  });
  assert.deepEqual(asked, [SummarySource.COPILOT]);
});

test("Gemma writes when Copilot gives nothing", async () => {
  const { writer, asked } = writerWith({
    chosen: SummarySource.COPILOT,
    reply: null,
    isGemmaReady: true
  });
  assert.equal(await writer.write([]), GEMMA_SUMMARY);
  assert.deepEqual(asked, [SummarySource.COPILOT, SummarySource.GEMMA]);
});

test("without Gemma, a Copilot that gives nothing fails the write, and Gemma alone can't write", async () => {
  const { writer } = writerWith({
    chosen: SummarySource.COPILOT,
    reply: "no separator here",
    isGemmaReady: false
  });
  assert.ok(writer.canWrite());
  await assert.rejects(writer.write([]));

  const { writer: gemmaOnly } = writerWith({
    chosen: SummarySource.GEMMA,
    reply: null,
    isGemmaReady: false
  });
  assert.ok(!gemmaOnly.canWrite());
});
