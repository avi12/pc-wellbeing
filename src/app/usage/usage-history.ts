import { timestampOf, timestampSchema } from "#src/core/duration.ts";
import { summarizeDay } from "#src/core/usage/day-usage.ts";
import { buildPeriods, dayKeyOfEvent, usageRowsOf } from "#src/core/usage/periods.ts";
import type { DayCounts } from "#src/core/usage/span/period-summary.ts";
import type { UsageRow } from "#src/core/usage/week-usage.ts";
import { addDays, dayKeyOf, plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { EventStore } from "#src/host/storage/event-store.ts";
import { KEPT_DAYS } from "#src/host/storage/event-store.ts";

import { createFinishedDays } from "./finished-days.ts";
import type { CacheRegistry, DayRange } from "./finished-days.ts";

/** Days back from today that can still change: yesterday's last period may still be running into today */
const OPEN_DAYS = 1;

/** Works out days and apps from the stored events; nothing it says is stored anywhere */
export function createUsageHistory({
  events,
  caches,
  now,
  cachedDays = KEPT_DAYS
}: {
  events: EventStore;
  /** Where its caches register, to be emptied when memory runs low */
  caches: CacheRegistry;
  now(): Temporal.ZonedDateTime;
  /** Finished days kept worked out in memory; the oldest goes first */
  cachedDays?: number;
}) {
  // Loads shared by everything one `sharing` call reads, or null outside one
  let sharedLoads: Map<string, ReturnType<typeof loadFresh>> | null = null;

  // A day more on both sides: a period can run over midnight, and a day can have been lived in another time zone
  function momentsAround({ from, to }: DayRange) {
    const { timeZoneId } = now();
    return {
      from: timestampOf(plainDateOf(from).subtract({ days: 1 }).toZonedDateTime(timeZoneId)),
      to: timestampOf(plainDateOf(to).add({ days: 2 }).toZonedDateTime(timeZoneId))
    };
  }

  function loadFresh(range: DayRange) {
    const moments = momentsAround(range);
    const loaded = events.between(moments);
    return {
      events: loaded,
      periods: buildPeriods({
        events: loaded,
        until: timestampSchema.parse(Math.min(timestampOf(now()), moments.to))
      })
    };
  }

  function load(range: { from: DayKey; to: DayKey }) {
    const key = `${range.from} ${range.to}`;
    const shared = sharedLoads?.get(key);
    if (shared !== undefined) {
      return shared;
    }

    const loaded = loadFresh(range);
    sharedLoads?.set(key, loaded);
    return loaded;
  }

  function rowsOf({ from, to }: { from: DayKey; to: DayKey }) {
    const { periods } = load({
      from,
      to
    });
    return usageRowsOf({
      periods,
      timeZone: now().timeZoneId
    }).filter(({ day }) => day >= from && day <= to);
  }

  /** The days that can still change, as one range every reader of them shares */
  function openRange() {
    const today = dayKeyOf(now());
    return {
      from: addDays({
        dayKey: today,
        count: -OPEN_DAYS
      }),
      to: today
    };
  }

  const finishedRows = createFinishedDays<readonly UsageRow[]>({
    caches,
    cachedDays,
    empty: [],
    workOut: range => Map.groupBy(rowsOf(range), ({ day }) => day),
    now
  });

  function isIn({ day, range }: { day: DayKey; range: DayRange }) {
    return day >= range.from && day <= range.to;
  }

  function countsOf(range: DayRange) {
    return events.countsBetween(momentsAround(range)).filter(({ day }) =>
      isIn({
        day,
        range
      })
    );
  }

  const finishedCounts = createFinishedDays<DayCounts | null>({
    caches,
    cachedDays,
    empty: null,
    workOut: range => new Map(countsOf(range).map(counts => [counts.day, counts])),
    now
  });

  /** A range split where the days that can still change start */
  function splitAtOpen({ from, to }: DayRange) {
    const open = openRange();
    const lastFinished = addDays({
      dayKey: open.from,
      count: -1
    });
    const isAnyOpen = to >= open.from;
    return {
      finished: {
        from,
        to: to < lastFinished ? to : lastFinished
      },
      open: isAnyOpen ? open : null
    };
  }

  return {
    /** Time and opens per app and day, for the days `from` to `to` */
    between(range: DayRange) {
      const { finished, open } = splitAtOpen(range);
      return [
        ...finishedRows(finished).flat(),
        ...(open === null
          ? []
          : rowsOf(open).filter(({ day }) =>
              isIn({
                day,
                range
              })
            ))
      ];
    },
    /** Unlocks and notifications of the days `from` to `to` that had any */
    countsBetween(range: DayRange) {
      const { finished, open } = splitAtOpen(range);
      return [
        ...finishedCounts(finished).filter(counts => counts !== null),
        ...(open === null
          ? []
          : countsOf(open).filter(({ day }) =>
              isIn({
                day,
                range
              })
            ))
      ];
    },
    day(day: DayKey) {
      const open = openRange();
      const isOpen = day >= open.from && day <= open.to;
      return summarizeDay({
        day,
        timeZone: now().timeZoneId,
        ...load(
          isOpen
            ? open
            : {
                from: day,
                to: day
              }
        )
      });
    },
    /** The first day anything was measured, or null before that */
    firstDay() {
      const first = events.first();
      return first === undefined ? null : dayKeyOfEvent(first);
    },
    /** Runs `work` with the events it loads read once, as one publish reads the same days several times */
    sharing<Result>(work: () => Result) {
      const isOutermost = sharedLoads === null;
      if (isOutermost) {
        sharedLoads = new Map();
      }

      try {
        return work();
      } finally {
        if (isOutermost) {
          sharedLoads = null;
        }
      }
    }
  };
}

export type UsageHistory = ReturnType<typeof createUsageHistory>;
