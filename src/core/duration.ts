import { z } from "#src/core/zod.ts";

/** A moment as an ISO 8601 date and time in UTC */
export const isoTimeSchema = z.iso.datetime().brand("IsoTime");
export type IsoTime = z.infer<typeof isoTimeSchema>;

/** Digits after the second in an `IsoTime`: milliseconds, as it has always been written */
const ISO_TIME_FRACTION_DIGITS = 3;

/** A moment as an `IsoTime`, such as "2026-12-21T09:00:00.000Z" */
export function isoTimeOf(moment: Temporal.Instant | Temporal.ZonedDateTime) {
  return isoTimeSchema.parse(
    Temporal.Instant.fromEpochNanoseconds(moment.epochNanoseconds).toString({
      fractionalSecondDigits: ISO_TIME_FRACTION_DIGITS
    })
  );
}

/** A moment as milliseconds since 1970 in UTC, as `epochMilliseconds` gives it; not to be mixed up with a duration */
export const timestampSchema = z.number().int().nonnegative().brand("Timestamp");
export type Timestamp = z.infer<typeof timestampSchema>;

/** A moment as a `Timestamp` */
export function timestampOf(moment: Temporal.Instant | Temporal.ZonedDateTime) {
  return timestampSchema.parse(moment.epochMilliseconds);
}

/** The moment of a `Timestamp` */
export function instantOf(timestamp: Timestamp) {
  return Temporal.Instant.fromEpochMilliseconds(timestamp);
}

/** The total of some amounts, such as times */
export function sumOf(amounts: Iterable<number>) {
  let total = 0;
  for (const amount of amounts) {
    total += amount;
  }
  return total;
}

/** One second, in milliseconds */
export const SECOND_MS = 1000;
/** One minute, in milliseconds */
export const MINUTE_MS = 60 * SECOND_MS;
/** One hour, in milliseconds */
export const HOUR_MS = 60 * MINUTE_MS;
/** Hours in a day as a clock counts them; a day the clock changes on may live 23 or 25 */
export const HOURS_PER_DAY = 24;
/** One day of 24 hours, in milliseconds */
export const DAY_MS = HOURS_PER_DAY * HOUR_MS;

const MINUTES_PER_HOUR = 60;

function splitDuration(milliseconds: number) {
  const minutes = Math.floor(milliseconds / MINUTE_MS);
  return {
    hours: Math.floor(minutes / MINUTES_PER_HOUR),
    minutes: minutes % MINUTES_PER_HOUR
  };
}

function counted({ count, unit }: { count: number; unit: string }) {
  return count === 0 ? [] : [`${count} ${unit}${count === 1 ? "" : "s"}`];
}

/** A duration in words, as a sentence says it: "2 hours, 10 minutes", "less than 1 minute" */
export function durationInWords(milliseconds: number) {
  if (milliseconds === 0) {
    return "no time";
  }

  const { hours, minutes } = splitDuration(milliseconds);
  const parts = [
    ...counted({
      count: hours,
      unit: "hour"
    }),
    ...counted({
      count: minutes,
      unit: "minute"
    })
  ];
  return parts.length === 0 ? "less than 1 minute" : parts.join(", ");
}

/** A duration for a label: "2h 10m", "45m", "<1m" */
export function shortDuration(milliseconds: number) {
  if (milliseconds === 0) {
    return "0m";
  }

  const { hours, minutes } = splitDuration(milliseconds);
  const parts = [...(hours === 0 ? [] : [`${hours}h`]), ...(minutes === 0 ? [] : [`${minutes}m`])];
  return parts.length === 0 ? "<1m" : parts.join(" ");
}
