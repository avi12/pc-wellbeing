import { instantOf } from "#src/core/duration.ts";
import type { Timestamp } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

import { EventType, localTimeOf, offsetMinutesOf, offsetZoneOf, usageEventSchema } from "./events.ts";
import type { UsageEvent } from "./events.ts";
import type { UsageRow } from "./week-usage.ts";

/** An app that returns sooner never really left; Android allows 250 ms, but here the front window is read once a second */
const MIN_AWAY_MS = 2000;

const { timestamp, offsetMinutes } = usageEventSchema.unwrap().shape;

/** One app, in front without a break */
const usagePeriodSchema = z
  .object({
    appId: appIdSchema,
    start: timestamp,
    end: timestamp,
    offsetMinutes
  })
  .readonly();

export type UsagePeriod = z.infer<typeof usagePeriodSchema>;

/** Pairs the events, in the order they happened, into periods; an app still in front stays there `until` */
export function buildPeriods({ events, until }: { events: readonly UsageEvent[]; until: Timestamp }) {
  const periods: UsagePeriod[] = [];
  let open: Omit<UsagePeriod, "end"> | null = null;

  function close(end: Timestamp) {
    // A clock set back can end a period before its start
    const isRealPeriod = open !== null && end > open.start;
    if (open !== null && isRealPeriod) {
      periods.push({
        ...open,
        end
      });
    }

    open = null;
  }

  for (const { type, timestamp, offsetMinutes, appId } of events) {
    const isFrontChange = type === EventType.RESUMED || type === EventType.PAUSED;
    if (!isFrontChange) {
      continue;
    }

    close(timestamp);

    const isOpening = type === EventType.RESUMED && appId !== null;
    if (isOpening) {
      open = {
        appId,
        start: timestamp,
        offsetMinutes
      };
    }
  }
  close(until);
  return periods;
}

/** Where a period is cut: at the end of each local hour or day */
export const SliceUnit = {
  HOUR: "hour",
  DAY: "day"
} as const;

export type SliceUnit = (typeof SliceUnit)[keyof typeof SliceUnit];

/**
 * The time zone a period is cut in: this PC's `timeZone` when it had the period's offset at the start, so a
 * daylight-saving change inside the period moves the hours, else the offset itself, as on a trip
 */
function zoneOfPeriod({ period, timeZone }: { period: UsagePeriod; timeZone: string }) {
  const isHere = offsetMinutesOf(instantOf(period.start).toZonedDateTimeISO(timeZone)) === period.offsetMinutes;
  if (isHere) {
    return timeZone;
  }

  return offsetZoneOf(period.offsetMinutes);
}

/** The moment the local hour or day of `time` ends */
function unitEnd({ time, unit }: { time: Temporal.ZonedDateTime; unit: SliceUnit }) {
  if (unit === SliceUnit.DAY) {
    return time.toPlainDate().add({ days: 1 }).toZonedDateTime(time.timeZoneId);
  }

  return time
    .round({
      smallestUnit: "hour",
      roundingMode: "floor"
    })
    .add({ hours: 1 });
}

/** Cuts a period where a local hour or day ends, in `timeZone` (see `zoneOfPeriod`) */
function slicePeriod({ period, unit, timeZone }: { period: UsagePeriod; unit: SliceUnit; timeZone: string }) {
  const zone = zoneOfPeriod({
    period,
    timeZone
  });
  const slices: {
    start: Temporal.ZonedDateTime;
    milliseconds: number;
  }[] = [];
  let start = instantOf(period.start).toZonedDateTimeISO(zone);
  while (start.epochMilliseconds < period.end) {
    const sliceEnd = Math.min(
      unitEnd({
        time: start,
        unit
      }).epochMilliseconds,
      period.end
    );
    slices.push({
      start,
      milliseconds: sliceEnd - start.epochMilliseconds
    });
    start = Temporal.Instant.fromEpochMilliseconds(sliceEnd).toZonedDateTimeISO(zone);
  }
  return slices;
}

/** The day key of an event, in its own time zone */
export function dayKeyOfEvent(event: UsageEvent) {
  return dayKeyOf(localTimeOf(event));
}

/**
 * Each period cut where a local hour or day ends, with its app. An app opens when it comes back after being
 * away longer than `MIN_AWAY_MS`, and the open counts in the slice it happened in: the period's first
 */
export function appSlicesOf({
  periods,
  unit,
  timeZone
}: {
  periods: readonly UsagePeriod[];
  unit: SliceUnit;
  timeZone: string;
}) {
  const lastEnds = new Map<AppId, number>();
  return periods.flatMap(period => {
    const { appId, start, end } = period;
    const lastEnd = lastEnds.get(appId);
    const isOpen = lastEnd === undefined || start - lastEnd > MIN_AWAY_MS;
    lastEnds.set(appId, end);

    return slicePeriod({
      period,
      unit,
      timeZone
    }).map(({ start: sliceStart, milliseconds }, i) => {
      const isOpening = isOpen && i === 0;
      return {
        start: sliceStart,
        appId,
        milliseconds,
        opens: isOpening ? 1 : 0
      };
    });
  });
}

/** Time and opens per app and day; an open counts on the day it happened */
export function usageRowsOf({ periods, timeZone }: { periods: readonly UsagePeriod[]; timeZone: string }) {
  const rows = new Map<string, UsageRow>();
  for (const { start, appId, milliseconds, opens } of appSlicesOf({
    periods,
    unit: SliceUnit.DAY,
    timeZone
  })) {
    const day = dayKeyOf(start);
    const key = `${day} ${appId}`;
    const row = rows.get(key);
    rows.set(key, {
      day,
      appId,
      milliseconds: (row?.milliseconds ?? 0) + milliseconds,
      opens: (row?.opens ?? 0) + opens
    });
  }
  return [...rows.values()];
}
