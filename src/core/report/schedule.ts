import { HOUR_MS, MINUTE_MS } from "#src/core/duration.ts";
import { plainDateOf, previousWeek, weekStartOf } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";

const REPORT_HOUR = 11;
const MAX_NOTICE_AGE_DAYS = 3;

/** A week with less screen time than this gets no report of its own */
export const MIN_REPORT_MS = 2 * HOUR_MS;

/** How long to wait after each failed try at the summary before the next; after the last, the report goes without one */
export const SUMMARY_RETRY_DELAYS_MS: readonly number[] = [30 * MINUTE_MS, 2 * HOUR_MS, 4 * HOUR_MS];

/** When the report of the week before the one that starts on `weekStart` is made: that day at 11:00 in `timeZone` */
export function reportTimeOf({ weekStart, timeZone }: { weekStart: DayKey; timeZone: string }) {
  return plainDateOf(weekStart).toZonedDateTime({
    timeZone,
    plainTime: {
      hour: REPORT_HOUR
    }
  });
}

/** The last week whose report is due by now; a PC that was off at 11:00 catches up when it is on */
export function dueWeek({ now, rules }: { now: Temporal.ZonedDateTime; rules: WeekRules }) {
  const thisWeek = weekStartOf({
    date: now,
    rules
  });
  const lastWeek = previousWeek(thisWeek);
  const reportTime = reportTimeOf({
    weekStart: thisWeek,
    timeZone: now.timeZoneId
  });
  const isThisWeeksReportDue = Temporal.ZonedDateTime.compare(now, reportTime) >= 0;
  return isThisWeeksReportDue ? lastWeek : previousWeek(lastWeek);
}

/** Whether a report is still worth a notification: until three days after its week ended */
export function isNoticeFresh({ now, nextWeekStart }: { now: Temporal.ZonedDateTime; nextWeekStart: DayKey }) {
  const limit = plainDateOf(nextWeekStart).add({ days: MAX_NOTICE_AGE_DAYS }).toZonedDateTime(now.timeZoneId);
  return Temporal.ZonedDateTime.compare(now, limit) < 0;
}
