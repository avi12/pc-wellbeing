import assert from "node:assert/strict";
import { test } from "node:test";

import { SummarySource } from "#src/core/insights/summary-source.ts";
import type { SummarySource as Source } from "#src/core/insights/summary-source.ts";
import { summarySchema } from "#src/core/insights/summary.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { createSummaryWriter } from "#src/host/ai/summary-writer.ts";

const BRIEF = {
  span: Span.DAY,
  signals: []
};

const LOCAL_SUMMARY = summarySchema.parse({
  headline: "From the local model",
  text: "Written on this PC."
});

function writerWith({
  chosen,
  reply,
  isLocalModelReady
}: {
  chosen: Source;
  reply: string | null;
  isLocalModelReady: boolean;
}) {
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
    isLocalModelReady: () => isLocalModelReady,
    async local() {
      asked.push(SummarySource.LOCAL);
      return LOCAL_SUMMARY;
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
    isLocalModelReady: true
  });
  assert.deepEqual(await writer.write(BRIEF), {
    headline: "A steady week",
    text: "Little changed."
  });
  assert.deepEqual(asked, [SummarySource.COPILOT]);
});

test("the local model writes when Copilot gives nothing", async () => {
  const { writer, asked } = writerWith({
    chosen: SummarySource.COPILOT,
    reply: null,
    isLocalModelReady: true
  });
  assert.equal(await writer.write(BRIEF), LOCAL_SUMMARY);
  assert.deepEqual(asked, [SummarySource.COPILOT, SummarySource.LOCAL]);
});

test("without a local model, a Copilot that gives nothing fails the write, and the local choice can't write", async () => {
  const { writer } = writerWith({
    chosen: SummarySource.COPILOT,
    reply: "no separator here",
    isLocalModelReady: false
  });
  assert.ok(writer.canWrite());
  await assert.rejects(writer.write(BRIEF));

  const { writer: localOnly } = writerWith({
    chosen: SummarySource.LOCAL,
    reply: null,
    isLocalModelReady: false
  });
  assert.ok(!localOnly.canWrite());
});
