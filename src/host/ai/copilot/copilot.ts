import { MINUTE_MS } from "#src/core/duration.ts";
import { timestampSchema } from "#src/core/duration.ts";
import type { Prompt } from "#src/core/insights/prompt.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

import { isPaused, pauseEnd } from "./allowance.ts";
import { ChatError } from "./frame.ts";
import type { ChatFailure } from "./frame.ts";
import { chat, HUB } from "./hub.ts";
import { createTokenSource } from "./token.ts";

// Microsoft Copilot, as the Microsoft account Windows is already signed in to.
// Every call spends one of the day's free messages, so a spent allowance parks
// Copilot until the reset the hub names, and each call leaves a chat in the
// account's Copilot history. Best effort by design: every failure is "no
// reply", so the caller falls back to the model on this PC

const CHAT_TIME_LIMIT_MS = 2 * MINUTE_MS;

/** Asks Copilot one prompt at a time: the reply's text, or null when there is none */
export function createCopilot({ pause, now }: { pause: SettingsStore["copilotPause"]; now(): Temporal.ZonedDateTime }) {
  const tokens = createTokenSource(() => now().epochMilliseconds);

  function leaveAsIs() {
    // Nothing to change: the next call tries again
  }

  /** What each failure leaves behind for the next call */
  const recoveries: { [Error in ChatError]: (failure: ChatFailure<Error>) => void } = {
    [ChatError.ALLOWANCE_SPENT]({ resetAt }) {
      pause.set(
        timestampSchema.parse(
          pauseEnd({
            now: now().epochMilliseconds,
            resetAt
          })
        )
      );
    },
    // The hub turns away a stale token before the socket opens
    [ChatError.UNREACHED]: () => tokens.forget(),
    [ChatError.UNANSWERED]: leaveAsIs,
    [ChatError.FAILED]: leaveAsIs
  };

  function recover<Error extends ChatError>(failure: ChatFailure<Error>) {
    recoveries[failure.error](failure);
  }

  return {
    /** Aborting `signal` closes the chat and gives null */
    async ask({ prompt, signal }: { prompt: Prompt; signal: AbortSignal }) {
      const until = pause.get();
      const isParked =
        until !== null &&
        isPaused({
          now: now().epochMilliseconds,
          until
        });
      if (isParked) {
        return null;
      }

      const token = await tokens.get();
      const canChat = token !== null && !signal.aborted;
      if (!canChat) {
        return null;
      }

      const result = await chat({
        hub: HUB,
        token,
        prompt,
        timeLimitMs: CHAT_TIME_LIMIT_MS,
        signal
      });
      if ("text" in result) {
        return result.text;
      }

      // A cancelled chat says nothing about Copilot, so it leaves nothing to recover from
      if (signal.aborted) {
        return null;
      }

      recover(result);
      return null;
    }
  };
}

export type Copilot = ReturnType<typeof createCopilot>;
