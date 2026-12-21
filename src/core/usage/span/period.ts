import { addMonths, monthEndOf, monthStartOf } from "#src/core/usage/calendar/month.ts";
import { addDays, dayKeyOf, DAYS_PER_WEEK, plainDateOf, weekStartOf } from "#src/core/usage/week.ts";
import type { DayKey, WeekRules } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

/** How much time the screen time page looks at at once */
export const Span = {
  DAY: "day",
  WEEK: "week",
  MONTH: "month",
  YEAR: "year"
} as const;

export type Span = (typeof Span)[keyof typeof Span];

export const spanSchema = z.enum(Span);

/** Months in a year, as every calendar here counts them */
export const MONTHS_PER_YEAR = 12;

/** The Temporal unit one step of each span moves by */
const STEP_UNITS = {
  [Span.DAY]: "days",
  [Span.WEEK]: "weeks",
  [Span.MONTH]: "months",
  [Span.YEAR]: "years"
} as const satisfies Record<Span, string>;

/** One day, week, month or year, from its first day to its last */
export interface Period {
  readonly span: Span;
  readonly first: DayKey;
  readonly last: DayKey;
}

function yearOf(day: DayKey) {
  const start = plainDateOf(day).with({
    month: 1,
    day: 1
  });
  return {
    span: Span.YEAR,
    first: dayKeyOf(start),
    last: dayKeyOf(start.add({ years: 1 }).subtract({ days: 1 }))
  } satisfies Period;
}

function monthOf(day: DayKey) {
  const first = monthStartOf(day);
  return {
    span: Span.MONTH,
    first,
    last: monthEndOf(first)
  } satisfies Period;
}

/** The period of `span` that holds `day`; a week starts on the region's first day */
export function periodOf({ span, day, rules }: { span: Span; day: DayKey; rules: WeekRules }) {
  switch (span) {
    case Span.DAY:
      return {
        span,
        first: day,
        last: day
      };
    case Span.WEEK: {
      const first = weekStartOf({
        date: plainDateOf(day),
        rules
      });
      return {
        span,
        first,
        last: addDays({
          dayKey: first,
          count: DAYS_PER_WEEK - 1
        })
      };
    }
    case Span.MONTH:
      return monthOf(day);
    case Span.YEAR:
      return yearOf(day);
  }
}

/** The period of the same span `count` periods after `period`; a negative count goes back */
export function shiftPeriod({ period, count, rules }: { period: Period; count: number; rules: WeekRules }) {
  return periodOf({
    span: period.span,
    day: dayKeyOf(plainDateOf(period.first).add({ [STEP_UNITS[period.span]]: count })),
    rules
  });
}

/** Whether `day` falls in `period` */
export function isInPeriod({ period, day }: { period: Period; day: DayKey }) {
  return day >= period.first && day <= period.last;
}

/** The days of a period, in order */
export function daysOfPeriod(period: Period) {
  const days: DayKey[] = [];
  for (
    let day = period.first;
    day <= period.last;
    day = addDays({
      dayKey: day,
      count: 1
    })
  ) {
    days.push(day);
  }
  return days;
}

/** What a period's chart has a bar for: a year's months, or the days of a week or month; a day's hours are drawn apart */
export function barsOf(period: Period) {
  const isDrawnApart = period.span === Span.DAY;
  if (isDrawnApart) {
    return [];
  }

  if (period.span === Span.YEAR) {
    return Array.from({ length: MONTHS_PER_YEAR }, (_, i) =>
      monthOf(
        addMonths({
          monthStart: period.first,
          count: i
        })
      )
    );
  }

  return daysOfPeriod(period).map(
    day =>
      ({
        span: Span.DAY,
        first: day,
        last: day
      }) satisfies Period
  );
}

/** The days of a period that were measured, between the first measured day and today */
export function measuredDaysOf({
  period,
  measured
}: {
  period: Period;
  measured: {
    from: DayKey;
    to: DayKey;
  };
}) {
  const from = period.first > measured.from ? period.first : measured.from;
  const to = period.last < measured.to ? period.last : measured.to;
  const isAnyMeasured = from <= to;
  if (!isAnyMeasured) {
    return null;
  }

  return {
    from,
    to,
    count: plainDateOf(from).until(plainDateOf(to)).days + 1
  };
}
