import assert from "node:assert/strict";
import { test } from "node:test";

import { promptSchema } from "#src/core/insights/prompt.ts";
import { answerOf, completionBody, completionRequestSchema, isHealthy } from "#src/host/ai/local/llama-api.ts";

const PROMPT = promptSchema.parse("Sum up my day");

/** The request as it goes to llama-server, every fixed value filled in */
const WIRE_REQUEST = {
  temperature: 0.5,
  top_k: 3,
  top_p: 1,
  max_tokens: 400,
  messages: [
    {
      role: "user",
      content: PROMPT
    }
  ],
  chat_template_kwargs: {
    enable_thinking: false
  }
};

test("a completion request goes out with the sampling and no thinking", () => {
  assert.deepEqual(JSON.parse(completionBody(PROMPT)), WIRE_REQUEST);
  assert.equal(completionRequestSchema.safeParse(WIRE_REQUEST).success, true);
});

test("an extra or misspelled field, a changed fixed value or an empty prompt is refused", () => {
  const [message] = WIRE_REQUEST.messages;
  const refused = [
    {
      ...WIRE_REQUEST,
      stream: true
    },
    {
      ...WIRE_REQUEST,
      maxTokens: 400
    },
    {
      ...WIRE_REQUEST,
      temperature: 1
    },
    {
      ...WIRE_REQUEST,
      messages: [
        {
          ...message,
          role: "assistant"
        }
      ]
    },
    {
      ...WIRE_REQUEST,
      messages: [
        {
          ...message,
          content: ""
        }
      ]
    },
    {
      ...WIRE_REQUEST,
      chat_template_kwargs: {
        enable_thinking: true
      }
    }
  ];
  for (const value of refused) {
    assert.equal(completionRequestSchema.safeParse(value).success, false, JSON.stringify(value).slice(0, 80));
  }
});

test("a completion answer gives the first choice's text", () => {
  const answer = {
    id: "chatcmpl-1",
    object: "chat.completion",
    choices: [
      {
        index: 0,
        message: {
          role: "assistant",
          content: "A steady day####Little changed"
        }
      }
    ]
  };
  assert.equal(answerOf(answer), "A steady day####Little changed");
});

test("an answer that changed shape reads as no answer", () => {
  const shapes = [
    null,
    "text",
    {},
    { choices: [] },
    { choices: "none" },
    {
      choices: [
        {
          message: {
            content: 7
          }
        }
      ]
    }
  ];
  for (const shape of shapes) {
    assert.equal(answerOf(shape), null);
  }
  assert.equal(
    answerOf({
      choices: [
        "junk",
        {
          message: {
            content: "kept"
          }
        }
      ]
    }),
    "kept"
  );
});

test("health is ok only once the model is loaded", () => {
  assert.equal(isHealthy({ status: "ok" }), true);
  const loading = {
    error: {
      code: 503,
      message: "Loading model",
      type: "unavailable_error"
    }
  };
  for (const body of [loading, { status: "loading" }, null, "ok"]) {
    assert.equal(isHealthy(body), false);
  }
});
