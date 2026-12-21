import { timestampOf, timestampSchema } from "#src/core/duration.ts";
import { summarizeDay } from "#src/core/usage/day-usage.ts";
import { buildPeriods, dayKeyOfEvent, usageRowsOf } from "#src/core/usage/periods.ts";
import type { UsageRow } from "#src/core/usage/week-usage.ts";
import { addDays, dayKeyOf, plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { EventStore } from "#src/host/storage/event-store.ts";
import { KEPT_DAYS } from "#src/host/storage/event-store.ts";

/** Days back from today that can still change: yesterday's last period may still be running into today */
const OPEN_DAYS = 1;

function dayAfter(day: DayKey) {
  return addDays({
    dayKey: day,
    count: 1
  });
}

/** Works out days and apps from the stored events; nothing it says is stored anywhere */
export function createUsageHistory({
  events,
  now,
  cachedDays = KEPT_DAYS
}: {
  events: EventStore;
  now(): Temporal.ZonedDateTime;
  /** Finished days kept worked out in memory; the oldest goes first */
  cachedDays?: number;
}) {
  // A finished day never changes, so its rows are worked out once; a new day or time zone starts over
  const finished = new Map<DayKey, readonly UsageRow[]>();
  let finishedContext = "";
  // Loads shared by everything one `sharing` call reads, or null outside one
  let sharedLoads: Map<string, ReturnType<typeof loadFresh>> | null = null;

  // A day more on both sides: a period can run over midnight, and a day can have been lived in another time zone
  function loadFresh({ from, to }: { from: DayKey; to: DayKey }) {
    const { timeZoneId } = now();
    const end = timestampOf(plainDateOf(to).add({ days: 2 }).toZonedDateTime(timeZoneId));
    const loaded = events.between({
      from: timestampOf(plainDateOf(from).subtract({ days: 1 }).toZonedDateTime(timeZoneId)),
      to: end
    });
    return {
      events: loaded,
      periods: buildPeriods({
        events: loaded,
        until: timestampSchema.parse(Math.min(timestampOf(now()), end))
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

  function finishedDays() {
    const time = now();
    const context = `${time.timeZoneId} ${dayKeyOf(time)}`;
    if (context !== finishedContext) {
      finished.clear();
      finishedContext = context;
    }

    return finished;
  }

  function remember({ day, rows }: { day: DayKey; rows: readonly UsageRow[] }) {
    finished.set(day, rows);
    for (const oldest of finished.keys()) {
      const isFull = finished.size > cachedDays;
      if (!isFull) {
        return;
      }

      finished.delete(oldest);
    }
  }

  /** The rows of finished days, worked out only for the days not remembered, in runs of days in a row */
  function finishedRows({ from, to }: { from: DayKey; to: DayKey }) {
    const known = finishedDays();
    const rows: UsageRow[] = [];
    let missing: DayKey[] = [];
    function workOutMissing() {
      const first = missing.at(0);
      const last = missing.at(-1);
      if (first === undefined || last === undefined) {
        return;
      }

      const byDay = Map.groupBy(
        rowsOf({
          from: first,
          to: last
        }),
        ({ day }) => day
      );
      for (const day of missing) {
        const dayRows = byDay.get(day) ?? [];
        remember({
          day,
          rows: dayRows
        });
        rows.push(...dayRows);
      }
      missing = [];
    }

    for (let day = from; day <= to; day = dayAfter(day)) {
      const kept = known.get(day);
      if (kept === undefined) {
        missing.push(day);
        continue;
      }

      workOutMissing();
      rows.push(...kept);
    }
    workOutMissing();
    return rows;
  }

  return {
    /** Time and opens per app and day, for the days `from` to `to` */
    between({ from, to }: { from: DayKey; to: DayKey }) {
      const open = openRange();
      const lastFinished = addDays({
        dayKey: open.from,
        count: -1
      });
      const isAnyOpen = to >= open.from;
      return [
        ...finishedRows({
          from,
          to: to < lastFinished ? to : lastFinished
        }),
        ...(isAnyOpen ? rowsOf(open).filter(({ day }) => day >= from && day <= to) : [])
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
