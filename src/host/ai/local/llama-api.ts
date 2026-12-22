import { promptSchema } from "#src/core/insights/prompt.ts";
import type { Prompt } from "#src/core/insights/prompt.ts";
import { z } from "#src/core/zod.ts";
import { fixed, knownItems, lenient } from "#src/host/ai/wire.ts";

// What the summarizer sends llama-server, strict, with its fixed values here
// only, and what it reads back, lenient: a field a newer runner changes reads
// as missing, so the answer counts as one more broken try, not a crash

/** Who speaks a message of the chat */
const Role = {
  SYSTEM: "system",
  USER: "user",
  ASSISTANT: "assistant"
} as const;

const roleSchema = z.enum(Role);

/** What `/health` says once the model is loaded */
const HealthStatus = {
  OK: "ok"
} as const;

const healthStatusSchema = z.enum(HealthStatus);

/** How long an answer may run; a summary takes far fewer */
const MAX_ANSWER_TOKENS = 400;

/** One `/v1/chat/completions` request: the prompt as the user's one message, with the sampling Android asks of Gemini Nano and no thinking */
export const completionRequestSchema = z.strictObject({
  temperature: fixed(0.5),
  top_k: fixed(3),
  top_p: fixed(1),
  max_tokens: fixed(MAX_ANSWER_TOKENS),
  messages: z.tuple([
    z.strictObject({
      role: fixed(Role.USER),
      content: promptSchema
    })
  ]),
  chat_template_kwargs: z
    .strictObject({
      enable_thinking: fixed(false)
    })
    .prefault({})
});

type CompletionRequest = z.input<typeof completionRequestSchema>;

/** The request body that asks `prompt`, checked and filled in */
export function completionBody(prompt: Prompt) {
  return JSON.stringify(completionRequestSchema.parse({ messages: [{ content: prompt }] } satisfies CompletionRequest));
}

const choiceSchema = z.object({
  message: lenient(
    z.object({
      role: lenient(roleSchema),
      content: lenient(z.string())
    })
  )
});

/** A `/v1/chat/completions` answer, as far as the summarizer reads it */
const completionSchema = z.object({
  choices: knownItems(choiceSchema)
});

/** The first choice's text, or null when the answer holds none */
export function answerOf(body: unknown) {
  const parsed = completionSchema.safeParse(body);
  return parsed.data?.choices.at(0)?.message?.content ?? null;
}

/** A `/health` answer */
const healthSchema = z.object({
  status: lenient(healthStatusSchema)
});

/** Whether a `/health` answer says the model is loaded */
export function isHealthy(body: unknown) {
  return healthSchema.safeParse(body).data?.status === HealthStatus.OK;
}
