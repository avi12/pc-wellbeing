import assert from "node:assert/strict";
import { test } from "node:test";

import { promptSchema } from "#src/core/insights/prompt.ts";
import { chatCall, chatIdSchema, HANDSHAKE, newChatId, outgoingSchema, record } from "#src/host/ai/copilot/outgoing.ts";
import { RECORD_END } from "#src/host/ai/copilot/protocol.ts";

const CHAT_ID = chatIdSchema.parse("0123456789abcdef0123456789abcdef");
const PROMPT = promptSchema.parse("Sum up my week");

/** The `chat` call as it goes on the wire, every fixed value filled in */
const WIRE_CALL = {
  arguments: [
    {
      source: "edgeweb",
      clientCorrelationId: CHAT_ID,
      sessionId: CHAT_ID,
      requestId: CHAT_ID,
      traceId: CHAT_ID,
      isStartOfSession: true,
      optionsSets: ["enable_msa_user"],
      streamingMode: "ConciseWithPadding",
      options: {},
      extraExtensionParameters: {},
      allowedMessageTypes: ["Chat", "Progress", "EndOfRequest"],
      sliceIds: [],
      threadLevelGptId: {},
      message: {
        author: "user",
        inputMethod: "Keyboard",
        text: PROMPT,
        requestId: CHAT_ID,
        locale: "en-us",
        messageType: "Chat",
        experienceType: "Default",
        adaptiveCards: []
      },
      plugins: [],
      tone: "Magic",
      disconnectBehavior: "continue"
    }
  ],
  invocationId: "0",
  target: "chat",
  type: 4
};

test("the handshake asks for JSON, version 1", () => {
  assert.equal(record(HANDSHAKE), `{"protocol":"json","version":1}${RECORD_END}`);
});

test("a chat call goes out with every fixed value filled in", () => {
  const sent = record(
    chatCall({
      id: CHAT_ID,
      prompt: PROMPT
    })
  );
  assert.ok(sent.endsWith(RECORD_END));
  assert.deepEqual(JSON.parse(sent.slice(0, -RECORD_END.length)), WIRE_CALL);
  assert.equal(outgoingSchema.safeParse(WIRE_CALL).success, true);
});

test("an extra or misspelled field, or a changed fixed value, is refused", () => {
  const [argument] = WIRE_CALL.arguments;
  const refused = [
    {
      ...WIRE_CALL,
      extra: true
    },
    {
      ...WIRE_CALL,
      arguments: [
        {
          ...argument,
          tonne: "Magic"
        }
      ]
    },
    {
      ...WIRE_CALL,
      arguments: [
        {
          ...argument,
          tone: "Creative"
        }
      ]
    },
    {
      ...WIRE_CALL,
      arguments: [
        {
          ...argument,
          message: {
            ...argument?.message,
            author: "bot"
          }
        }
      ]
    },
    {
      ...WIRE_CALL,
      arguments: [
        {
          ...argument,
          requestId: "not-an-id"
        }
      ]
    },
    {
      protocol: "json",
      version: 2
    },
    {
      protocol: "json",
      version: 1,
      extra: true
    }
  ];
  for (const value of refused) {
    assert.equal(outgoingSchema.safeParse(value).success, false, JSON.stringify(value).slice(0, 80));
  }
  // Types let a stored object with an extra field through; the schema still stops it
  const handshakeWithExtra = {
    ...HANDSHAKE,
    extra: true
  };
  assert.throws(() => record(handshakeWithExtra));
});

test("a chat id is a UUID's 32 hex digits", () => {
  assert.match(newChatId(), /^[\da-f]{32}$/u);
});
