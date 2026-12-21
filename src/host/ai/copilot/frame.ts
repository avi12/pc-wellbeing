import { z } from "#src/core/zod.ts";

// The shape of what the chat hub sends back, as far as a reply needs it. Every
// field is lenient: one the hub changes reads as missing, not as a broken frame

/** What the hub expects after each SignalR message */
const RECORD_END = "\u001E";

/** SignalR message types this client reacts to */
export const SignalrType = {
  INVOCATION: 4,
  RESULT: 2,
  COMPLETION: 3,
  CLOSE: 7
} as const;

export type SignalrType = (typeof SignalrType)[keyof typeof SignalrType];

/** A frame's type, when it is one this client reacts to */
export const signalrTypeSchema = z.enum(SignalrType);

function lenient<T extends z.ZodType>(schema: T) {
  return schema.optional().catch(undefined);
}

/** A list whose items that do not fit `schema` are left out */
function knownItems<T extends z.ZodType>(schema: T) {
  return z
    .array(z.unknown())
    .catch([])
    .transform(items => items.flatMap(item => schema.safeParse(item).data ?? []));
}

const meterSchema = z.object({
  hasAccess: lenient(z.boolean()),
  remainingAllowance: lenient(z.number()),
  /** When the allowance comes back; only a time that states its zone is believed */
  resetAt: lenient(z.iso.datetime({ offset: true }))
});

const chatMessageSchema = z
  .object({
    author: lenient(z.string()),
    text: lenient(z.string()),
    // A progress note, hint or other message that isn't the answer
    messageType: z.unknown().optional()
  })
  .transform(({ author, text, messageType }) => ({
    author,
    text,
    isTyped: messageType !== undefined && messageType !== null
  }));

const itemSchema = z.object({
  result: lenient(
    z.object({
      value: lenient(z.string()),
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

/** One SignalR message: its JSON and the record separator */
export function record(value: unknown) {
  return `${JSON.stringify(value)}${RECORD_END}`;
}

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

/** The reply in a finished `chat` call (SignalR's type 2 message), or why there isn't one */
export function replyOf(frame: Frame) {
  const result = frame.item?.result;
  const meter = result?.meteringInformation.at(0);
  const isAllowanceSpent = meter !== undefined && (meter.hasAccess === false || meter.remainingAllowance === 0);
  if (isAllowanceSpent) {
    return {
      error: ChatError.ALLOWANCE_SPENT,
      resetAt: meter.resetAt
    };
  }

  if (result?.value !== "Success") {
    return { error: ChatError.UNANSWERED };
  }

  // The chat's own answer is the last bot message that has text and isn't a progress note, hint or other typed message
  const text = frame.item?.messages
    .filter(message => message.author === "bot" && !message.isTyped)
    .flatMap(message => message.text?.trim() ?? [])
    .at(-1);
  return text === undefined || text === "" ? { error: ChatError.UNANSWERED } : { text };
}
