import { busiestDay, monthEndOf, monthGrid } from "#src/core/usage/calendar/month.ts";
import { monthTotalsOf, yearBlockStartOf, YEARS_PER_BLOCK, yearTotalsOf } from "#src/core/usage/calendar/totals.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import type { DayKey, WeekRules } from "#src/core/usage/week.ts";

import type { UsageHistory } from "./usage-history.ts";

/** A month's calendar: every day it shows, with its screen time, and the day with the most */
export function monthViewOf({
  history,
  rules,
  monthStart,
  today
}: {
  history: UsageHistory;
  rules: WeekRules;
  monthStart: DayKey;
  today: DayKey;
}) {
  const totals = new Map<DayKey, number>();
  const end = monthEndOf(monthStart);
  const isMonthStarted = monthStart <= today;
  if (isMonthStarted) {
    const rows = history.between({
      from: monthStart,
      to: end < today ? end : today
    });
    for (const { day, milliseconds } of rows) {
      totals.set(day, (totals.get(day) ?? 0) + milliseconds);
    }
  }

  return {
    start: monthStart,
    busiest: busiestDay(totals),
    days: monthGrid({
      monthStart,
      rules
    }).map(day => ({
      day,
      milliseconds: totals.get(day) ?? 0
    }))
  };
}

export type MonthView = ReturnType<typeof monthViewOf>;

/** The calendar's month and year pickers: each month of the shown month's year, and each year of its block */
export function yearPickerOf({
  history,
  year,
  firstDay,
  today
}: {
  history: UsageHistory;
  year: number;
  firstDay: DayKey;
  today: DayKey;
}) {
  const blockStart = yearBlockStartOf(year);
  const blockFirst = dayKeyOf(
    Temporal.PlainDate.from({
      year: blockStart,
      month: 1,
      day: 1
    })
  );
  const blockLast = dayKeyOf(
    Temporal.PlainDate.from({
      year: blockStart + YEARS_PER_BLOCK,
      month: 1,
      day: 1
    }).subtract({ days: 1 })
  );
  // Only measured days are read: the others hold nothing
  const from = firstDay > blockFirst ? firstDay : blockFirst;
  const to = today < blockLast ? today : blockLast;
  const isAnyMeasured = from <= to;
  const rows = isAnyMeasured
    ? history.between({
        from,
        to
      })
    : [];
  return {
    year,
    blockStart,
    months: monthTotalsOf({
      rows,
      year
    }),
    years: yearTotalsOf({
      rows,
      blockStart
    })
  };
}

export type YearPicker = ReturnType<typeof yearPickerOf>;
