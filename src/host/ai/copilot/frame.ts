import { z } from "#src/core/zod.ts";
import { knownItems, lenient } from "#src/host/ai/wire.ts";

import { Author, authorSchema, MessageType, RECORD_END, ResultValue, resultValueSchema } from "./protocol.ts";

// The shape of what the chat hub sends back, as far as a reply needs it. Every
// field is lenient: one the hub changes reads as missing, not as a broken frame

const meterSchema = z.object({
  hasAccess: lenient(z.boolean()),
  remainingAllowance: lenient(z.number()),
  /** When the allowance comes back; only a time that states its zone is believed */
  resetAt: lenient(z.iso.datetime({ offset: true }))
});

/** How much of the day's free allowance is left */
type Meter = z.infer<typeof meterSchema>;

const chatMessageSchema = z
  .object({
    author: lenient(authorSchema),
    text: lenient(z.string()),
    // A progress note, hint or other message that isn't the answer; any type but the chat's own marks one
    messageType: z.unknown().optional()
  })
  .transform(({ author, text, messageType }) => ({
    author,
    text,
    isTyped: messageType !== undefined && messageType !== null && messageType !== MessageType.CHAT
  }));

/** One message of a reply, with whether it is a note beside the answer */
type ChatMessage = z.infer<typeof chatMessageSchema>;

const itemSchema = z.object({
  result: lenient(
    z.object({
      value: lenient(resultValueSchema),
      meteringInformation: knownItems(meterSchema)
    })
  ),
  messages: knownItems(chatMessageSchema)
});

/** One SignalR message from the hub */
const frameSchema = z.object({
  type: lenient(z.number().int()),
  item: lenient(itemSchema)
});

export type Frame = z.infer<typeof frameSchema>;

const objectSchema = z.record(z.string(), z.unknown());

/** What one socket message holds: `{}` answers the handshake, the rest are frames; what isn't JSON is left out */
export function readFrames(text: string) {
  return text
    .split(RECORD_END)
    .filter(part => part !== "")
    .flatMap(part => {
      let json: unknown = undefined;
      try {
        json = JSON.parse(part);
      } catch {
        return [];
      }
      const parsed = objectSchema.safeParse(json);
      if (!parsed.success) {
        return [];
      }

      const fields = parsed.data;
      const isHandshakeAnswer = Object.keys(fields).length === 0;
      return [
        {
          isHandshakeAnswer,
          frame: frameSchema.safeParse(fields).data ?? null
        }
      ];
    });
}

/** Why a chat gave no reply */
export const ChatError = {
  /** The socket never opened: the token may be stale, or the hub out of reach */
  UNREACHED: "unreached",
  /** The day's free messages are used up, until the reset the hub names */
  ALLOWANCE_SPENT: "allowanceSpent",
  /** The chat was sent and no reply came of it */
  UNANSWERED: "unanswered",
  /** The chat never reached the hub */
  FAILED: "failed"
} as const;

export type ChatError = (typeof ChatError)[keyof typeof ChatError];

/** What each chat error carries beside its kind */
interface ChatErrorFields {
  [ChatError.UNREACHED]: object;
  [ChatError.ALLOWANCE_SPENT]: { readonly resetAt: string | undefined };
  [ChatError.UNANSWERED]: object;
  [ChatError.FAILED]: object;
}

/** Why a chat gave no reply; `ChatFailure<Error>` is one kind of it */
export type ChatFailure<Error extends ChatError = ChatError> = {
  [Each in Error]: { readonly error: Each } & ChatErrorFields[Each];
}[Error];

/** How a chat ended: the reply's text, or why there is none */
export type ChatResult = { readonly text: string } | ChatFailure;

/** Whether the hub says the day's free messages are used up */
function isSpent(meter: Meter) {
  return meter.hasAccess === false || meter.remainingAllowance === 0;
}

/** The chat's own answer: the last bot message that has text and isn't a progress note, hint or other typed message */
function answerIn(messages: readonly ChatMessage[]) {
  return messages
    .filter(message => message.author === Author.BOT && !message.isTyped)
    .flatMap(message => message.text?.trim() ?? [])
    .at(-1);
}

/** The reply in a finished `chat` call (SignalR's type 2 message), or why there isn't one */
export function replyOf(frame: Frame) {
  const result = frame.item?.result;
  const meter = result?.meteringInformation.at(0);
  const isAllowanceSpent = meter !== undefined && isSpent(meter);
  if (isAllowanceSpent) {
    return {
      error: ChatError.ALLOWANCE_SPENT,
      resetAt: meter.resetAt
    };
  }

  if (result?.value !== ResultValue.SUCCESS) {
    return { error: ChatError.UNANSWERED };
  }

  const text = answerIn(frame.item?.messages ?? []);
  return text === undefined || text === "" ? { error: ChatError.UNANSWERED } : { text };
}
