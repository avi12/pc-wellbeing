import { MINUTE_MS } from "#src/core/duration.ts";

const CHECK_INTERVAL_MS = 5 * MINUTE_MS;

/** Runs `check` at once and every few minutes, from `start` until `stop` */
export function createRepeatingCheck({ check, onError }: { check(): Promise<void>; onError(error: unknown): void }) {
  let timer: NodeJS.Timeout | undefined;

  function checkQuietly() {
    check().catch(onError);
  }

  return {
    start() {
      checkQuietly();
      // A short interval and not one long timer: timers stand still while the PC sleeps
      timer = setInterval(checkQuietly, CHECK_INTERVAL_MS);
    },
    stop() {
      clearInterval(timer);
    }
  };
}
