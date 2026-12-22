import { randomUUID } from "node:crypto";

import { z } from "#src/core/zod.ts";

import { ChatError, readFrames, record, replyOf, SignalrType, signalrTypeSchema } from "./frame.ts";
import type { ChatResult, Frame } from "./frame.ts";

// The chat is the SignalR socket on substrate.office.com that Microsoft's
// Copilot opens: a handshake, then one `chat` call whose reply comes back as
// the call's result. The request is the one Edge's Copilot sidebar sends, whose
// free allowance is far larger than the Office-web consumer scenario's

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
/** The Edge Copilot side-panel host's origin, which the hub checks; it goes with the sidebar scenario below */
const ORIGIN = "https://cr.m365copilotapp.svc.cloud.microsoft";
// These four name the sidebar scenario to the hub and travel together (`source` also tags the `chat` call)
const SOURCE = "edgeweb";
const PRODUCT = "Edge";
const AGENT_HOST = "Bizchat.Sidepane";
const SCENARIO = "EdgeWebFreeConsumerCopilot";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36 Edg/155.0.0.0";

/** The chat hub address; `source` goes wrapped in the literal quotes the hub expects */
function chatUrl({ hub, token, id }: { hub: string; token: string; id: string }) {
  const url = new URL(CHAT_HUB_PATH, hub);
  // Pairs and not an object: the hub's own names are not this code's casing
  const query = [
    ["chatsessionid", id],
    ["clientrequestid", id],
    ["X-SessionId", randomUUID()],
    ["ConversationId", randomUUID()],
    ["access_token", token],
    ["source", `"${SOURCE}"`],
    ["product", PRODUCT],
    ["agentHost", AGENT_HOST],
    ["licenseType", "Free"],
    ["isEdu", "false"],
    ["agent", "web"],
    ["scenario", SCENARIO]
  ] as const;
  for (const [name, value] of query) {
    url.searchParams.append(name, value);
  }
  return url;
}

/** The `chat` call, with the least the hub accepts: no web search, no plugins, and a new conversation every time */
function chatCall({ id, prompt }: { id: string; prompt: string }) {
  return {
    arguments: [
      {
        source: SOURCE,
        clientCorrelationId: id,
        sessionId: id,
        requestId: id,
        traceId: id,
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
          text: prompt,
          requestId: id,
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
    type: SignalrType.INVOCATION
  };
}

/** A socket to `url` with the origin and user agent the hub checks */
function openSocket(url: URL) {
  return new HeaderedWebSocket(url, {
    headers: {
      origin: ORIGIN,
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
  token: string;
  prompt: string;
  timeLimitMs: number;
  /** Aborting it closes the socket and ends the chat with no reply */
  signal: AbortSignal;
}) {
  const { promise, resolve } = Promise.withResolvers<ChatResult>();
  const id = randomUUID().replaceAll("-", "");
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

  function answer(text: string) {
    for (const { isHandshakeAnswer, frame } of readFrames(text)) {
      // `{}` answers the handshake: now the chat can be asked
      if (isHandshakeAnswer && !isAsked) {
        isAsked = true;
        socket.send(
          record(
            chatCall({
              id,
              prompt
            })
          )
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
    socket.send(
      record({
        protocol: "json",
        version: 1
      })
    );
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
