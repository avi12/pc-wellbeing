import { HOUR_MS, MINUTE_MS } from "#src/core/duration.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";

import { offsetMinutesOf } from "#src/core/usage/events.ts";

const HOURS_PER_DAY = 24;

/** The local calendar day that holds `timestamp` in `timeZone`, with where it starts and ends */
function localDayAt({ timestamp, timeZone }: { timestamp: number; timeZone: string }) {
  const date = Temporal.Instant.fromEpochMilliseconds(timestamp).toZonedDateTimeISO(timeZone).toPlainDate();
  const start = date.toZonedDateTime(timeZone);
  const end = date.add({ days: 1 }).toZonedDateTime(timeZone);
  const transition = start.getTimeZoneTransition("next");
  const isClockSteady = transition === null || transition.epochMilliseconds >= end.epochMilliseconds;
  return {
    day: dayKeyOf(date),
    start: start.epochMilliseconds,
    end: end.epochMilliseconds,
    /** Minutes the clock is ahead of UTC all day, or null on a day the clock changes */
    offsetMinutes: isClockSteady ? offsetMinutesOf(start) : null
  };
}

export type LocalDay = ReturnType<typeof localDayAt>;

/** The local hour of a moment on a day the clock does not change, 0 to 23 */
export function steadyHourOf({ timestamp, offsetMinutes }: { timestamp: number; offsetMinutes: number }) {
  return Math.floor((timestamp + offsetMinutes * MINUTE_MS) / HOUR_MS) % HOURS_PER_DAY;
}

/** The moment the local hour of a moment ends, on a day the clock does not change */
export function steadyHourEndOf({ timestamp, offsetMinutes }: { timestamp: number; offsetMinutes: number }) {
  const offset = offsetMinutes * MINUTE_MS;
  return (Math.floor((timestamp + offset) / HOUR_MS) + 1) * HOUR_MS - offset;
}

/**
 * Finds the local day of a moment, remembering the last day found per time zone: moments in order then cost
 * plain arithmetic, and Temporal runs once per day crossed
 */
export function createLocalDays() {
  const lastDays = new Map<string, LocalDay>();
  return function localDayOf({ timestamp, timeZone }: { timestamp: number; timeZone: string }) {
    const last = lastDays.get(timeZone);
    const isInLast = last !== undefined && timestamp >= last.start && timestamp < last.end;
    if (isInLast) {
      return last;
    }

    const found = localDayAt({
      timestamp,
      timeZone
    });
    lastDays.set(timeZone, found);
    return found;
  };
}

export type LocalDays = ReturnType<typeof createLocalDays>;
