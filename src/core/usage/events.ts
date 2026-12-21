import { instantOf, MINUTE_MS, timestampSchema } from "#src/core/duration.ts";
import type { Timestamp } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import { z } from "#src/core/zod.ts";

/** What can happen; the numbers are Android's `UsageEvents.Event` ones, and they are stored */
export const EventType = {
  /** An app came to the front */
  RESUMED: 1,
  /** The app in front left it */
  PAUSED: 2,
  /** A notification popped up */
  NOTIFICATION: 12,
  /** Someone unlocked the PC */
  UNLOCKED: 18
} as const;

export type EventType = (typeof EventType)[keyof typeof EventType];

/** One thing that happened, at a moment and in the time zone of that moment, so an old day stays the day it was after a trip */
export const usageEventSchema = z
  .object({
    type: z.enum(EventType),
    timestamp: timestampSchema,
    /** Minutes the local clock was ahead of UTC */
    offsetMinutes: z.number().int(),
    /** The app of a `RESUMED` or `PAUSED`, null for the rest */
    appId: appIdSchema.nullable()
  })
  .readonly();

export type UsageEvent = z.infer<typeof usageEventSchema>;

const NANOSECONDS_PER_MILLISECOND = 1_000_000;
const NANOSECONDS_PER_MINUTE = MINUTE_MS * NANOSECONDS_PER_MILLISECOND;
const MINUTES_PER_HOUR = 60;
const OFFSET_PART_DIGITS = 2;

function twoDigits(part: number) {
  return String(part).padStart(OFFSET_PART_DIGITS, "0");
}

/** Minutes the clock of a moment is ahead of UTC */
export function offsetMinutesOf(time: Temporal.ZonedDateTime) {
  return Math.round(time.offsetNanoseconds / NANOSECONDS_PER_MINUTE);
}

/** Minutes the clock is ahead of UTC at a moment, in this PC's time zone */
export function offsetMinutesAt(timestamp: Timestamp) {
  return offsetMinutesOf(instantOf(timestamp).toZonedDateTimeISO(Temporal.Now.timeZoneId()));
}

/** The time zone that is always `offsetMinutes` ahead of UTC, such as "+05:30" */
export function offsetZoneOf(offsetMinutes: number) {
  const isBehindUtc = offsetMinutes < 0;
  const minutes = Math.abs(offsetMinutes);
  return `${isBehindUtc ? "-" : "+"}${twoDigits(Math.floor(minutes / MINUTES_PER_HOUR))}:${twoDigits(minutes % MINUTES_PER_HOUR)}`;
}

/** The local date and time a moment had where it happened */
export function localTimeOf({ timestamp, offsetMinutes }: { timestamp: Timestamp; offsetMinutes: number }) {
  return instantOf(timestamp).toZonedDateTimeISO(offsetZoneOf(offsetMinutes));
}
