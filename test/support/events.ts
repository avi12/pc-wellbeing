import { instantOf, MINUTE_MS, timestampOf, timestampSchema } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import { EventType, offsetMinutesOf } from "#src/core/usage/events.ts";
import type { UsageEvent } from "#src/core/usage/events.ts";

/** Midnight at the start of Monday, 7 December 2026, in UTC */
export const MIDNIGHT = timestampOf(Temporal.Instant.from("2026-12-07T00:00:00Z"));

/** The time zone tests read their clock in, so no test depends on the machine's */
export const TEST_TIME_ZONE = "UTC";

/** A moment on the clock of `TEST_TIME_ZONE`, as the host's `now` gives it */
export function momentAt(timestamp: number) {
  return instantOf(timestampSchema.parse(timestamp)).toZonedDateTimeISO(TEST_TIME_ZONE);
}

/** An event at a local time in a named time zone, such as "2026-03-08T01:30[America/New_York]", with that moment's offset */
export function eventAtTime({
  time,
  type = EventType.RESUMED,
  appId = null
}: {
  time: string;
  type?: EventType;
  appId?: string | null;
}) {
  const moment = Temporal.ZonedDateTime.from(time);
  return {
    type,
    timestamp: timestampOf(moment),
    offsetMinutes: offsetMinutesOf(moment),
    appId: appId === null ? null : appIdSchema.parse(appId)
  } satisfies UsageEvent;
}

/** An event a number of minutes after `MIDNIGHT`, in UTC unless an offset is given */
export function eventAt({
  minutes,
  type = EventType.RESUMED,
  appId = null,
  offsetMinutes = 0
}: {
  minutes: number;
  type?: EventType;
  appId?: string | null;
  offsetMinutes?: number;
}) {
  return {
    type,
    timestamp: timestampSchema.parse(MIDNIGHT + minutes * MINUTE_MS),
    offsetMinutes,
    appId: appId === null ? null : appIdSchema.parse(appId)
  } satisfies UsageEvent;
}
