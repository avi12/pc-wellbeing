import { timestampOf, timestampSchema } from "#src/core/duration.ts";
import { summarizeDay } from "#src/core/usage/day-usage.ts";
import { buildPeriods, dayKeyOfEvent, usageRowsOf } from "#src/core/usage/periods.ts";
import { plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { EventStore } from "#src/host/storage/event-store.ts";

/** Works out days and apps from the stored events; nothing it says is stored anywhere */
export function createUsageHistory({ events, now }: { events: EventStore; now(): Temporal.ZonedDateTime }) {
  // A day more on both sides: a period can run over midnight, and a day can have been lived in another time zone
  function load({ from, to }: { from: DayKey; to: DayKey }) {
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

  return {
    /** Time and opens per app and day, for the days `from` to `to` */
    between({ from, to }: { from: DayKey; to: DayKey }) {
      const { periods } = load({
        from,
        to
      });
      return usageRowsOf({
        periods,
        timeZone: now().timeZoneId
      }).filter(({ day }) => day >= from && day <= to);
    },
    day(day: DayKey) {
      return summarizeDay({
        day,
        timeZone: now().timeZoneId,
        ...load({
          from: day,
          to: day
        })
      });
    },
    /** The first day anything was measured, or null before that */
    firstDay() {
      const first = events.first();
      return first === undefined ? null : dayKeyOfEvent(first);
    }
  };
}

export type UsageHistory = ReturnType<typeof createUsageHistory>;
