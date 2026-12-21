import { busiestDay, monthEndOf, monthGrid } from "#src/core/usage/calendar/month.ts";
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
