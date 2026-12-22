import { z } from "#src/core/zod.ts";

// The closed sets the chat hub and this client share: what a chat call sends
// and what its reply is read by come from these, never from loose literals

/** What the hub expects after each SignalR message, both ways */
export const RECORD_END = "\u001E";

/** SignalR message types this client sends or reacts to */
export const SignalrType = {
  INVOCATION: 4,
  RESULT: 2,
  COMPLETION: 3,
  CLOSE: 7
} as const;

export type SignalrType = (typeof SignalrType)[keyof typeof SignalrType];

/** A frame's type, when it is one this client reacts to */
export const signalrTypeSchema = z.enum(SignalrType);

/** Who wrote a chat message */
export const Author = {
  USER: "user",
  BOT: "bot"
} as const;

export const authorSchema = z.enum(Author);

/** The message types a chat asks for; the chat's own answer is the only one the reply reads */
export const MessageType = {
  CHAT: "Chat",
  PROGRESS: "Progress",
  END_OF_REQUEST: "EndOfRequest"
} as const;

export const messageTypeSchema = z.enum(MessageType);

/** How a chat call ended, as far as this client tells them apart */
export const ResultValue = {
  SUCCESS: "Success"
} as const;

export const resultValueSchema = z.enum(ResultValue);
