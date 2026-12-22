import assert from "node:assert/strict";
import { test } from "node:test";

import { SummarySource } from "#src/core/insights/summary-source.ts";
import type { SummarySource as Source } from "#src/core/insights/summary-source.ts";
import { summarySchema } from "#src/core/insights/summary.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { createSummaryWriter } from "#src/host/ai/summary-writer.ts";

const BRIEF = {
  span: Span.DAY,
  isOver: true,
  signals: []
};

/** A writing nobody cancels */
const WRITING = {
  brief: BRIEF,
  signal: new AbortController().signal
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
  assert.deepEqual(await writer.write(WRITING), {
    headline: "A steady week",
    text: "Little changed.",
    source: SummarySource.COPILOT
  });
  assert.deepEqual(asked, [SummarySource.COPILOT]);
});

test("the local model writes when Copilot gives nothing, and is recorded as the writer", async () => {
  const { writer, asked } = writerWith({
    chosen: SummarySource.COPILOT,
    reply: null,
    isLocalModelReady: true
  });
  assert.deepEqual(await writer.write(WRITING), {
    ...LOCAL_SUMMARY,
    source: SummarySource.LOCAL
  });
  assert.deepEqual(asked, [SummarySource.COPILOT, SummarySource.LOCAL]);
});

test("without a local model, a Copilot that gives nothing fails the write, and the local choice can't write", async () => {
  const { writer } = writerWith({
    chosen: SummarySource.COPILOT,
    reply: "no separator here",
    isLocalModelReady: false
  });
  assert.ok(writer.canWrite());
  await assert.rejects(writer.write(WRITING));

  const { writer: localOnly } = writerWith({
    chosen: SummarySource.LOCAL,
    reply: null,
    isLocalModelReady: false
  });
  assert.ok(!localOnly.canWrite());
});

test("cancelling stops the writer at work, rejects, and tries no other writer", async () => {
  const controller = new AbortController();
  const asked: string[] = [];
  let seen: AbortSignal | null = null;
  const writer = createSummaryWriter({
    setting: {
      isOn: () => true,
      set() {}
    },
    source: {
      get: () => SummarySource.COPILOT,
      set() {}
    },
    isLocalModelReady: () => true,
    async local() {
      asked.push(SummarySource.LOCAL);
      return LOCAL_SUMMARY;
    },
    copilot: {
      async ask({ signal }) {
        asked.push(SummarySource.COPILOT);
        seen = signal;
        controller.abort();
        return null;
      }
    }
  });
  await assert.rejects(
    writer.write({
      brief: BRIEF,
      signal: controller.signal
    }),
    { name: "AbortError" }
  );
  assert.equal(seen, controller.signal);
  assert.deepEqual(asked, [SummarySource.COPILOT]);
});
