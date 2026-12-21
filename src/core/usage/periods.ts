import { instantOf } from "#src/core/duration.ts";
import type { Timestamp } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

import { createLocalDays, steadyHourEndOf, steadyHourOf } from "./calendar/local-days.ts";
import type { LocalDay, LocalDays } from "./calendar/local-days.ts";
import { EVENT_TYPES, localTimeOf, offsetMinutesOf, offsetZoneOf, usageEventSchema } from "./events.ts";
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
    const { isFrontChange, opensApp } = EVENT_TYPES[type];
    if (!isFrontChange) {
      continue;
    }

    close(timestamp);

    const isOpening = opensApp && appId !== null;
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
function zoneOfPeriod({
  period,
  timeZone,
  localDayOf
}: {
  period: UsagePeriod;
  timeZone: string;
  localDayOf: LocalDays;
}) {
  const offsetHere =
    localDayOf({
      timestamp: period.start,
      timeZone
    }).offsetMinutes ?? offsetMinutesOf(instantOf(period.start).toZonedDateTimeISO(timeZone));
  const isHere = offsetHere === period.offsetMinutes;
  if (isHere) {
    return timeZone;
  }

  return offsetZoneOf(period.offsetMinutes);
}

/** The start of the hour `time` is in */
function hourStartOf(time: Temporal.ZonedDateTime) {
  return time.round({
    smallestUnit: "hour",
    roundingMode: "floor"
  });
}

/** Where a slice that starts at `timestamp` ends */
interface SliceStart {
  timestamp: number;
  local: LocalDay;
}

/** Where each unit ends a slice: with a steady offset worked out by sum, else in Temporal on a day the clock changes */
const SLICE_ENDS = {
  [SliceUnit.HOUR]: {
    steady: ({ timestamp, offsetMinutes }: SliceStart & { offsetMinutes: number }) =>
      steadyHourEndOf({
        timestamp,
        offsetMinutes
      }),
    zoned({ timestamp, time }: SliceStart & { time: Temporal.ZonedDateTime }) {
      const nextHour = hourStartOf(time).add({ hours: 1 }).epochMilliseconds;
      // A half-hour clock change (Lord Howe Island) can floor into the earlier offset and land back on the start
      const isAheadOfStart = nextHour > timestamp;
      return isAheadOfStart ? nextHour : hourStartOf(time.add({ hours: 1 })).epochMilliseconds;
    }
  },
  [SliceUnit.DAY]: {
    steady: ({ local }: SliceStart) => local.end,
    zoned: ({ local }: SliceStart) => local.end
  }
} as const satisfies Record<
  SliceUnit,
  {
    steady(start: SliceStart & { offsetMinutes: number }): number;
    zoned(start: SliceStart & { time: Temporal.ZonedDateTime }): number;
  }
>;

/** Where the slice that starts at `timestamp` ends, and its local hour; Temporal only on a day the clock changes */
function cutOf({
  timestamp,
  unit,
  zone,
  local
}: {
  timestamp: number;
  unit: SliceUnit;
  zone: string;
  local: LocalDay;
}) {
  const { offsetMinutes } = local;
  if (offsetMinutes !== null) {
    return {
      hour: steadyHourOf({
        timestamp,
        offsetMinutes
      }),
      end: SLICE_ENDS[unit].steady({
        timestamp,
        local,
        offsetMinutes
      })
    };
  }

  const time = Temporal.Instant.fromEpochMilliseconds(timestamp).toZonedDateTimeISO(zone);
  return {
    hour: time.hour,
    end: SLICE_ENDS[unit].zoned({
      timestamp,
      local,
      time
    })
  };
}

/** Cuts a period where a local hour or day ends, in `timeZone` (see `zoneOfPeriod`) */
function slicePeriod({
  period,
  unit,
  timeZone,
  localDayOf
}: {
  period: UsagePeriod;
  unit: SliceUnit;
  timeZone: string;
  localDayOf: LocalDays;
}) {
  const zone = zoneOfPeriod({
    period,
    timeZone,
    localDayOf
  });
  const slices: {
    day: DayKey;
    hour: number;
    milliseconds: number;
  }[] = [];
  let start: number = period.start;
  while (start < period.end) {
    const local = localDayOf({
      timestamp: start,
      timeZone: zone
    });
    const { hour, end } = cutOf({
      timestamp: start,
      unit,
      zone,
      local
    });
    const sliceEnd = Math.min(end, period.end);
    slices.push({
      day: local.day,
      hour,
      milliseconds: sliceEnd - start
    });
    start = sliceEnd;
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
  const localDayOf = createLocalDays();
  return periods.flatMap(period => {
    const { appId, start, end } = period;
    const lastEnd = lastEnds.get(appId);
    const isOpen = lastEnd === undefined || start - lastEnd > MIN_AWAY_MS;
    lastEnds.set(appId, end);

    return slicePeriod({
      period,
      unit,
      timeZone,
      localDayOf
    }).map(({ day, hour, milliseconds }, i) => {
      const isOpening = isOpen && i === 0;
      return {
        day,
        hour,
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
  for (const { day, appId, milliseconds, opens } of appSlicesOf({
    periods,
    unit: SliceUnit.DAY,
    timeZone
  })) {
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
