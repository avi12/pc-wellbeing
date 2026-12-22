import { randomUUID } from "node:crypto";

import type { Prompt } from "#src/core/insights/prompt.ts";
import { z } from "#src/core/zod.ts";

import { ChatError, readFrames, replyOf } from "./frame.ts";
import type { ChatResult, Frame } from "./frame.ts";
import { chatCall, HANDSHAKE, newChatId, record, SIDEBAR } from "./outgoing.ts";
import type { ChatId, Outgoing } from "./outgoing.ts";
import { SignalrType, signalrTypeSchema } from "./protocol.ts";
import type { CopilotToken } from "./token.ts";

// The chat is the SignalR socket on substrate.office.com that Microsoft's
// Copilot opens: a handshake, then one `chat` call whose reply comes back as
// the call's result. The request is the one Edge's Copilot sidebar sends

export const HUB = "wss://substrate.office.com";
/**
 * Node's own WebSocket, which takes the headers the hub checks where a
 * browser's doesn't; the types know only the browser's, so this checks it is
 * the global one and names what Node's accepts
 */
const HeaderedWebSocket = z
  .custom<new (url: URL, init: { headers: Readonly<Record<string, string>> }) => WebSocket>(
    value => value === WebSocket
  )
  .parse(WebSocket);
/** The hub path the chat socket connects to, under the hub */
const CHAT_HUB_PATH = "/m365Copilot/Chathub/";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36 Edg/155.0.0.0";

/** The chat hub address; `source` goes wrapped in the literal quotes the hub expects */
function chatUrl({ hub, token, id }: { hub: string; token: CopilotToken; id: ChatId }) {
  const url = new URL(CHAT_HUB_PATH, hub);
  // Pairs and not an object: the hub's own names are not this code's casing
  const query = [
    ["chatsessionid", id],
    ["clientrequestid", id],
    ["X-SessionId", randomUUID()],
    ["ConversationId", randomUUID()],
    ["access_token", token],
    ["source", `"${SIDEBAR.SOURCE}"`],
    ["product", SIDEBAR.PRODUCT],
    ["agentHost", SIDEBAR.AGENT_HOST],
    ["licenseType", "Free"],
    ["isEdu", "false"],
    ["agent", "web"],
    ["scenario", SIDEBAR.SCENARIO]
  ] as const;
  for (const [name, value] of query) {
    url.searchParams.append(name, value);
  }
  return url;
}

/** A socket to `url` with the origin and user agent the hub checks */
function openSocket(url: URL) {
  return new HeaderedWebSocket(url, {
    headers: {
      origin: SIDEBAR.ORIGIN,
      "user-agent": USER_AGENT
    }
  });
}

/** One chat against `hub`: the handshake, the `chat` call, and the wait for its result */
export function chat({
  hub,
  token,
  prompt,
  timeLimitMs,
  signal
}: {
  hub: string;
  token: CopilotToken;
  prompt: Prompt;
  timeLimitMs: number;
  /** Aborting it closes the socket and ends the chat with no reply */
  signal: AbortSignal;
}) {
  const { promise, resolve } = Promise.withResolvers<ChatResult>();
  const id = newChatId();
  let isOpen = false;
  let isAsked = false;
  const socket = openSocket(
    chatUrl({
      hub,
      token,
      id
    })
  );

  function lost() {
    if (isAsked) {
      return { error: ChatError.UNANSWERED };
    }

    return { error: isOpen ? ChatError.FAILED : ChatError.UNREACHED };
  }

  /** How each frame type ends the chat; null for one that leaves it running */
  const frameEnds = {
    [SignalrType.INVOCATION]: null,
    [SignalrType.RESULT]: replyOf,
    [SignalrType.COMPLETION]: lost,
    [SignalrType.CLOSE]: lost
  } satisfies Record<SignalrType, ((frame: Frame) => ChatResult) | null>;

  const timer = setTimeout(() => finish(lost()), timeLimitMs);
  function cancel() {
    finish(lost());
  }

  function finish(result: ChatResult) {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
    resolve(result);
    socket.close();
  }

  signal.addEventListener("abort", cancel);

  /** Sends one message; one the outgoing schema refuses ends the chat, never the host */
  function send(message: Outgoing) {
    try {
      socket.send(record(message));
    } catch {
      finish({ error: ChatError.FAILED });
    }
  }

  function answer(text: string) {
    for (const { isHandshakeAnswer, frame } of readFrames(text)) {
      // `{}` answers the handshake: now the chat can be asked
      if (isHandshakeAnswer && !isAsked) {
        isAsked = true;
        send(
          chatCall({
            id,
            prompt
          })
        );
        continue;
      }

      const parsed = signalrTypeSchema.safeParse(frame?.type);
      const end = parsed.success ? frameEnds[parsed.data] : null;
      if (frame !== null && end !== null) {
        finish(end(frame));
        return;
      }
    }
  }

  socket.addEventListener("open", () => {
    isOpen = true;
    send(HANDSHAKE);
  });
  socket.addEventListener("message", ({ data }) => {
    if (typeof data === "string") {
      answer(data);
    }
  });
  socket.addEventListener("error", () => finish(lost()));
  socket.addEventListener("close", () => finish(lost()));

  if (signal.aborted) {
    cancel();
  }

  return promise;
}
