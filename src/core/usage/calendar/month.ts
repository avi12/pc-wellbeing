import { addDays, dayKeyOf, DAYS_PER_WEEK, plainDateOf, weekStartOf } from "#src/core/usage/week.ts";
import type { DayKey, WeekRules } from "#src/core/usage/week.ts";

/** Months in a year, as every calendar here counts them */
export const MONTHS_PER_YEAR = 12;

/** The first day of `year` */
export function yearStartOf(year: number) {
  return dayKeyOf(
    Temporal.PlainDate.from({
      year,
      month: 1,
      day: 1
    })
  );
}

/** The first day of the month that holds `day` */
export function monthStartOf(day: DayKey) {
  return dayKeyOf(plainDateOf(day).with({ day: 1 }));
}

/** The first day of the month `count` months after the one starting on `monthStart` */
export function addMonths({ monthStart, count }: { monthStart: DayKey; count: number }) {
  return dayKeyOf(plainDateOf(monthStart).add({ months: count }));
}

/** The last day of the month that starts on `monthStart` */
export function monthEndOf(monthStart: DayKey) {
  const start = plainDateOf(monthStart);
  return dayKeyOf(start.with({ day: start.daysInMonth }));
}

/**
 * The days a month's calendar shows, whole weeks from the region's first day of the
 * week, so the month's first and last weeks are filled with days of the months around it
 */
export function monthGrid({ monthStart, rules }: { monthStart: DayKey; rules: WeekRules }) {
  const first = weekStartOf({
    date: plainDateOf(monthStart),
    rules
  });
  const last = monthEndOf(monthStart);
  const days: DayKey[] = [];
  for (
    let day = first;
    day <= last || days.length % DAYS_PER_WEEK !== 0;
    day = addDays({
      dayKey: day,
      count: 1
    })
  ) {
    days.push(day);
  }

  return days;
}

/** The day with the most time, or null when no day has any */
export function busiestDay(totals: ReadonlyMap<DayKey, number>) {
  let busiest: DayKey | null = null;
  let most = 0;
  for (const [day, milliseconds] of totals) {
    if (milliseconds > most) {
      busiest = day;
      most = milliseconds;
    }
  }

  return busiest;
}
