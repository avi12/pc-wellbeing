import { busiestDay, monthEndOf, monthGrid } from "#src/core/usage/calendar/month.ts";
import { periodOf, totalsByBar } from "#src/core/usage/span/span-tools.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { dayKeyOf, plainDateOf } from "#src/core/usage/week.ts";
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
  rules,
  year,
  firstDay,
  today
}: {
  history: UsageHistory;
  rules: WeekRules;
  year: number;
  firstDay: DayKey;
  today: DayKey;
}) {
  const yearStart = dayKeyOf(
    Temporal.PlainDate.from({
      year,
      month: 1,
      day: 1
    })
  );
  const block = periodOf({
    span: Span.YEAR_BLOCK,
    day: yearStart,
    rules
  });
  // Only measured days are read: the others hold nothing
  const from = firstDay > block.first ? firstDay : block.first;
  const to = today < block.last ? today : block.last;
  const isAnyMeasured = from <= to;
  const rows = isAnyMeasured
    ? history.between({
        from,
        to
      })
    : [];
  return {
    year,
    blockStart: plainDateOf(block.first).year,
    months: totalsByBar({
      period: periodOf({
        span: Span.YEAR,
        day: yearStart,
        rules
      }),
      rows,
      rules
    }),
    years: totalsByBar({
      period: block,
      rows,
      rules
    })
  };
}

export type YearPicker = ReturnType<typeof yearPickerOf>;
