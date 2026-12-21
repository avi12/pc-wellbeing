import { HOUR_MS } from "#src/core/duration.ts";

// When Copilot's spent allowance is asked again: at the reset time the hub's
// metering reports, kept in the settings so a restart spends no message relearning it

/** How long Copilot is left alone when the hub names no believable reset */
const SPENT_ALLOWANCE_PAUSE_MS = HOUR_MS;
/** The allowance is a daily one, so a reset more than a day away is not believed; the extra hour absorbs a clock that runs behind */
const LONGEST_BELIEVABLE_WAIT_MS = 25 * HOUR_MS;

/** Whether a pause until `until` still holds at `now`; one further off than any believable one is dropped, so a clock set back can't switch Copilot off for good */
export function isPaused({ now, until }: { now: number; until: number }) {
  return until > now && until <= now + LONGEST_BELIEVABLE_WAIT_MS;
}

/** The moment an ISO 8601 date and time names, or NaN when it names none */
function epochMillisecondsOf(isoTime: string) {
  try {
    return Temporal.Instant.from(isoTime).epochMilliseconds;
  } catch {
    return Number.NaN;
  }
}

/** Until when a spent allowance parks Copilot: the hub's reset when it is believable, else an hour */
export function pauseEnd({ now, resetAt }: { now: number; resetAt: string | undefined }) {
  const reset = resetAt === undefined ? Number.NaN : epochMillisecondsOf(resetAt);
  const isBelievable =
    Number.isFinite(reset) &&
    isPaused({
      now,
      until: reset
    });
  return isBelievable ? reset : now + SPENT_ALLOWANCE_PAUSE_MS;
}
