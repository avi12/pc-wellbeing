import { HOUR_MS, MINUTE_MS } from "#src/core/duration.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { periodOf, shiftPeriod } from "#src/core/usage/span/span-tools.ts";
import type { Span } from "#src/core/usage/span/spans.ts";
import { dayKeyOf, DAYS_PER_WEEK, plainDateOf } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";

const REPORT_HOUR = 11;
const MAX_NOTICE_AGE_DAYS = 3;

/** A period with less screen time than this a day gets no report of its own: two hours of a week */
export const MIN_REPORT_DAILY_MS = (2 * HOUR_MS) / DAYS_PER_WEEK;

/** How long to wait after each failed try at the summary before the next; after the last, the report goes without one */
export const SUMMARY_RETRY_DELAYS_MS: readonly number[] = [30 * MINUTE_MS, 2 * HOUR_MS, 4 * HOUR_MS];

/** When the report of the period before the one that starts on `first` is made: that day at 11:00 in `timeZone` */
function reportTimeOf({ first, timeZone }: { first: DayKey; timeZone: string }) {
  return plainDateOf(first).toZonedDateTime({
    timeZone,
    plainTime: {
      hour: REPORT_HOUR
    }
  });
}

/** The last period of `span` whose report is due by now; a PC that was off at 11:00 catches up when it is on */
export function duePeriod({ span, now, rules }: { span: Span; now: Temporal.ZonedDateTime; rules: WeekRules }) {
  const current = periodOf({
    span,
    day: dayKeyOf(now),
    rules
  });
  const reportTime = reportTimeOf({
    first: current.first,
    timeZone: now.timeZoneId
  });
  const isCurrentReportDue = Temporal.ZonedDateTime.compare(now, reportTime) >= 0;
  const last = shiftPeriod({
    period: current,
    count: -1,
    rules
  });
  return isCurrentReportDue
    ? last
    : shiftPeriod({
        period: last,
        count: -1,
        rules
      });
}

/** When the next report of `span` is made: when the current period's is, or else when the next period's is */
export function nextReportTime({ span, now, rules }: { span: Span; now: Temporal.ZonedDateTime; rules: WeekRules }) {
  const current = periodOf({
    span,
    day: dayKeyOf(now),
    rules
  });
  const currentReport = reportTimeOf({
    first: current.first,
    timeZone: now.timeZoneId
  });
  const isCurrentReportAhead = Temporal.ZonedDateTime.compare(now, currentReport) < 0;
  if (isCurrentReportAhead) {
    return currentReport;
  }

  return reportTimeOf({
    first: shiftPeriod({
      period: current,
      count: 1,
      rules
    }).first,
    timeZone: now.timeZoneId
  });
}

/** Whether a report is still worth a notification: until three days after its period ended */
export function isNoticeFresh({ now, period }: { now: Temporal.ZonedDateTime; period: Period }) {
  const limit = plainDateOf(period.last)
    .add({ days: MAX_NOTICE_AGE_DAYS + 1 })
    .toZonedDateTime(now.timeZoneId);
  return Temporal.ZonedDateTime.compare(now, limit) < 0;
}
