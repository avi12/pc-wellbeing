import type { IsoTime } from "#src/core/duration.ts";
import { addDays, dayKeyOf, plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { formats } from "#src/ui/text/formats.ts";

/** "Dec 6 – Dec 12" */
export function rangeLabel({ first, last }: { first: DayKey; last: DayKey }) {
  return `${formats().day.format(plainDateOf(first))} – ${formats().day.format(plainDateOf(last))}`;
}

/** The name of the day it is */
export const TODAY_LABEL = "Today";

/** The name of the day before today */
export const YESTERDAY_LABEL = "Yesterday";

/** "Today", "Yesterday" or "Friday, Dec 18" */
export function dayLabel({ day, today }: { day: DayKey; today: DayKey }) {
  if (day === today) {
    return TODAY_LABEL;
  }

  const isYesterday =
    day ===
    addDays({
      dayKey: today,
      count: -1
    });
  if (isYesterday) {
    return YESTERDAY_LABEL;
  }

  return dateLabel(day);
}

/** "Friday, 18 Dec", in the window's locale */
export function dateLabel(day: DayKey) {
  return formats().longDay.format(plainDateOf(day));
}

/** "21/12/2026", as the region writes a date */
export function shortDateLabel(day: DayKey) {
  return formats().shortDate.format(plainDateOf(day));
}

/** "December 2026" */
export function monthLabel(monthStart: DayKey) {
  return formats().month.format(plainDateOf(monthStart));
}

/** "2026" */
export function yearLabel(yearStart: DayKey) {
  return formats().year.format(plainDateOf(yearStart));
}

/** "2026", from a year's number */
export function yearNumberLabel(year: number) {
  return yearLabel(
    dayKeyOf(
      Temporal.PlainDate.from({
        year,
        month: 1,
        day: 1
      })
    )
  );
}

/** "Dec", a month's short name */
export function shortMonthLabel(monthStart: DayKey) {
  return formats().shortMonth.format(plainDateOf(monthStart));
}

/** "21", the day's number in its month */
export function dayOfMonthLabel(day: DayKey) {
  return formats().dayOfMonth.format(plainDateOf(day));
}

/** "6 AM", or "06:00" on a 24-hour clock */
export function hourLabel(hour: number) {
  return formats().hour.format(Temporal.PlainTime.from({ hour }));
}

/** "4:05 PM" */
export function clockLabel(isoTime: IsoTime) {
  return formats().clock.format(Temporal.Instant.from(isoTime));
}

/** "Mon" */
export function weekdayLabel(dayKey: DayKey) {
  return formats().weekday.format(plainDateOf(dayKey));
}

/** "Monday 9:00 AM" */
export function reportTimeLabel(isoTime: IsoTime) {
  return formats().reportTime.format(Temporal.Instant.from(isoTime));
}
