import { MINUTE_MS } from "#src/core/duration.ts";
import { timestampSchema } from "#src/core/duration.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

import { isPaused, pauseEnd } from "./allowance.ts";
import { ChatError } from "./frame.ts";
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

  return {
    async ask(prompt: string) {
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
      if (token === null) {
        return null;
      }

      const result = await chat({
        hub: HUB,
        token,
        prompt,
        timeLimitMs: CHAT_TIME_LIMIT_MS
      });
      if ("text" in result) {
        return result.text;
      }

      switch (result.error) {
        case ChatError.ALLOWANCE_SPENT:
          pause.set(
            timestampSchema.parse(
              pauseEnd({
                now: now().epochMilliseconds,
                resetAt: result.resetAt
              })
            )
          );
          break;
        case ChatError.UNREACHED:
          // The hub turns away a stale token before the socket opens
          tokens.forget();
          break;
      }
      return null;
    }
  };
}

export type Copilot = ReturnType<typeof createCopilot>;
