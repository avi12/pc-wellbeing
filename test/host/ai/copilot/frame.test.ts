import assert from "node:assert/strict";
import { test } from "node:test";

import { ChatError, readFrames, record, replyOf } from "#src/host/ai/copilot/frame.ts";

function onlyFrame(value: unknown) {
  const [read] = readFrames(record(value));
  assert.ok(read?.frame);
  return read.frame;
}

function answered({ messages, metering }: { messages: unknown; metering: unknown }) {
  return onlyFrame({
    type: 2,
    invocationId: "0",
    item: {
      messages,
      result: {
        value: "Success",
        meteringInformation: metering
      }
    }
  });
}

test("a socket message splits into its records, and {} answers the handshake", () => {
  const read = readFrames(`${record({})}${record({ type: 1 })}not json\u001E[1]\u001E`);
  assert.deepEqual(
    read.map(({ isHandshakeAnswer, frame }) => [isHandshakeAnswer, frame?.type]),
    [
      [true, undefined],
      [false, 1]
    ]
  );
});

test("a chat answers with the last untyped bot text", () => {
  const frame = answered({
    messages: [
      {
        author: "user",
        text: "Name it"
      },
      {
        author: "bot",
        messageType: "HintInvocation",
        text: "respond_language()"
      },
      {
        author: "bot",
        text: "A steady week####Little changed\n"
      },
      "not a message"
    ],
    metering: [
      {
        hasAccess: true,
        remainingAllowance: 40
      }
    ]
  });
  assert.deepEqual(replyOf(frame), { text: "A steady week####Little changed" });
});

test("a spent allowance is reported with the reset the hub names", () => {
  const frame = answered({
    messages: [
      {
        author: "bot",
        text: "late"
      }
    ],
    metering: [
      {
        hasAccess: false,
        remainingAllowance: 0,
        resetAt: "2026-10-22T00:00:00+00:00"
      }
    ]
  });
  assert.deepEqual(replyOf(frame), {
    error: ChatError.ALLOWANCE_SPENT,
    resetAt: "2026-10-22T00:00:00+00:00"
  });
});

test("a reset that states no zone is not believed", () => {
  const frame = answered({
    messages: [],
    metering: [
      {
        remainingAllowance: 0,
        resetAt: "2026-10-22T00:00:00"
      }
    ]
  });
  assert.deepEqual(replyOf(frame), {
    error: ChatError.ALLOWANCE_SPENT,
    resetAt: undefined
  });
});

test("a refused result, or one with no bot text, is unanswered", () => {
  const refused = onlyFrame({
    type: 2,
    item: {
      result: {
        value: "Throttled"
      }
    }
  });
  const hintsOnly = answered({
    messages: [
      {
        author: "bot",
        messageType: "Progress",
        text: "Just a sec"
      }
    ],
    metering: []
  });
  for (const frame of [refused, hintsOnly]) {
    assert.deepEqual(replyOf(frame), { error: ChatError.UNANSWERED });
  }
});
