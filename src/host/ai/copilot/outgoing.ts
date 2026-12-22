import { randomUUID } from "node:crypto";

import { promptSchema } from "#src/core/insights/prompt.ts";
import type { Prompt } from "#src/core/insights/prompt.ts";
import { z } from "#src/core/zod.ts";
import { fixed } from "#src/host/ai/wire.ts";

import { Author, MessageType, messageTypeSchema, RECORD_END, SignalrType } from "./protocol.ts";

// Everything this client sends the chat hub, as strict schemas: a field the
// hub does not know, or a fixed value changed, is refused before it goes out.
// Fixed values live here only; a caller fills in what differs per chat

/** The Edge Copilot sidebar scenario, whose free allowance is far larger than the Office-web consumer one; its values travel together */
export const SIDEBAR = {
  /** The side-panel host's origin, which the hub checks */
  ORIGIN: "https://cr.m365copilotapp.svc.cloud.microsoft",
  /** Names the scenario in the hub address, and tags the `chat` call */
  SOURCE: "edgeweb",
  PRODUCT: "Edge",
  AGENT_HOST: "Bizchat.Sidepane",
  SCENARIO: "EdgeWebFreeConsumerCopilot"
} as const;

/** The option set a personal Microsoft account's chat needs */
const MSA_OPTION_SET = "enable_msa_user";

/** One chat's id: a UUID's 32 hex digits, which the hub takes for the session, request and trace alike */
export const chatIdSchema = z
  .string()
  .regex(/^[\da-f]{32}$/u)
  .brand<"ChatId">();

export type ChatId = z.infer<typeof chatIdSchema>;

/** A new chat's id */
export function newChatId() {
  return chatIdSchema.parse(randomUUID().replaceAll("-", ""));
}

/** An object sent empty */
const EMPTY = z.strictObject({}).default({});
/** A list sent empty */
const NONE = z.tuple([]).default([]);

/** The SignalR handshake: JSON, version 1 */
const handshakeSchema = z.strictObject({
  protocol: fixed("json"),
  version: fixed(1)
});

/** The user's message in a `chat` call */
const userMessageSchema = z.strictObject({
  author: fixed(Author.USER),
  inputMethod: fixed("Keyboard"),
  text: promptSchema,
  requestId: chatIdSchema,
  locale: fixed("en-us"),
  messageType: fixed(MessageType.CHAT),
  experienceType: fixed("Default"),
  adaptiveCards: NONE
});

/** The `chat` call's one argument, with the least the hub accepts: no web search, no plugins, and a new conversation every time */
const chatArgumentsSchema = z.strictObject({
  source: fixed(SIDEBAR.SOURCE),
  clientCorrelationId: chatIdSchema,
  sessionId: chatIdSchema,
  requestId: chatIdSchema,
  traceId: chatIdSchema,
  isStartOfSession: fixed(true),
  optionsSets: z.tuple([fixed(MSA_OPTION_SET)]).default([MSA_OPTION_SET]),
  streamingMode: fixed("ConciseWithPadding"),
  options: EMPTY,
  extraExtensionParameters: EMPTY,
  allowedMessageTypes: z.array(messageTypeSchema).default(Object.values(MessageType)),
  sliceIds: NONE,
  threadLevelGptId: EMPTY,
  message: userMessageSchema,
  plugins: NONE,
  tone: fixed("Magic"),
  disconnectBehavior: fixed("continue")
});

/** The `chat` invocation, the only call this client makes */
const chatInvocationSchema = z.strictObject({
  arguments: z.tuple([chatArgumentsSchema]),
  invocationId: fixed("0"),
  target: fixed("chat"),
  type: fixed(SignalrType.INVOCATION)
});

/** Every message this client sends the hub */
export const outgoingSchema = z.union([handshakeSchema, chatInvocationSchema]);

/** A message to send, before its fixed values are filled in */
export type Outgoing = z.input<typeof outgoingSchema>;

/** The handshake that opens every chat */
export const HANDSHAKE = handshakeSchema.parse({});

/** The `chat` call that asks `prompt`, under one id throughout */
export function chatCall({ id, prompt }: { id: ChatId; prompt: Prompt }) {
  return {
    arguments: [
      {
        clientCorrelationId: id,
        sessionId: id,
        requestId: id,
        traceId: id,
        message: {
          text: prompt,
          requestId: id
        }
      }
    ]
  } satisfies Outgoing;
}

/** One SignalR message: its JSON, checked and filled in, and the record separator */
export function record(value: Outgoing) {
  return `${JSON.stringify(outgoingSchema.parse(value))}${RECORD_END}`;
}
