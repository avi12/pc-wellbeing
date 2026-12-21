import { MINUTE_MS, shortDuration } from "#src/core/duration.ts";
import { directionOf } from "#src/core/insights/signals/change.ts";
import type { FigureChanges } from "#src/core/usage/span/period-summary.ts";
import { Span } from "#src/core/usage/span/period.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { comparedLabel, sameAsLabel } from "#src/ui/text/amounts.ts";
import {
  dateLabel,
  dayLabel,
  monthLabel,
  rangeLabel,
  TODAY_LABEL,
  yearLabel,
  YESTERDAY_LABEL
} from "#src/ui/text/dates.ts";

const PERCENT = 100;

/** Each span's words: its name on the switch, its unit, the current one, and the one before it */
const SPAN_WORDS = {
  [Span.DAY]: {
    name: "Day",
    unit: "day",
    current: TODAY_LABEL,
    lastOne: "yesterday"
  },
  [Span.WEEK]: {
    name: "Week",
    unit: "week",
    current: "This week",
    lastOne: "last week"
  },
  [Span.MONTH]: {
    name: "Month",
    unit: "month",
    current: "This month",
    lastOne: "last month"
  },
  [Span.YEAR]: {
    name: "Year",
    unit: "year",
    current: "This year",
    lastOne: "last year"
  }
} as const satisfies Record<
  Span,
  {
    name: string;
    unit: string;
    current: string;
    lastOne: string;
  }
>;

/** "Day", the span's name on the switch */
export function spanName(span: Span) {
  return SPAN_WORDS[span].name;
}

/** "This week", the button that goes back to the period that holds today */
export function currentLabel(span: Span) {
  return SPAN_WORDS[span].current;
}

/** "the week before", or "last week" from the current week */
function beforeName({ span, isCurrent }: { span: Span; isCurrent: boolean }) {
  if (isCurrent) {
    return SPAN_WORDS[span].lastOne;
  }

  return `the ${SPAN_WORDS[span].unit} before`;
}

/** What a weekly report is set against */
export const REPORT_BEFORE = beforeName({
  span: Span.WEEK,
  isCurrent: false
});

/** "Previous week", or "Yesterday" from today */
export function previousLabel({ span, isCurrent }: { span: Span; isCurrent: boolean }) {
  const isToday = isCurrent && span === Span.DAY;
  if (isToday) {
    return YESTERDAY_LABEL;
  }

  return `Previous ${SPAN_WORDS[span].unit}`;
}

/** "Next week" */
export function nextLabel(span: Span) {
  return `Next ${SPAN_WORDS[span].unit}`;
}

/** "Friday, 18 Dec", "Dec 7 – Dec 13", "December 2026" or "2026": a period by its dates */
export function periodLabel(period: Period) {
  switch (period.span) {
    case Span.DAY:
      return dateLabel(period.first);
    case Span.WEEK:
      return rangeLabel(period);
    case Span.MONTH:
      return monthLabel(period.first);
    case Span.YEAR:
      return yearLabel(period.first);
  }
}

/** The page's title: "Today", "Yesterday" and "This week" by name, any other period by its dates */
export function periodTitle({ period, today, isCurrent }: { period: Period; today: DayKey; isCurrent: boolean }) {
  const isCurrentWeek = isCurrent && period.span === Span.WEEK;
  if (isCurrentWeek) {
    return currentLabel(Span.WEEK);
  }

  if (period.span === Span.DAY) {
    return dayLabel({
      day: period.first,
      today
    });
  }

  return periodLabel(period);
}

/** One figure's change, as a day tells it (by how much) or a longer period (by what share) */
function changeAmount({
  change,
  span,
  isTime
}: {
  change: FigureChanges[keyof FigureChanges];
  span: Span;
  isTime: boolean;
}) {
  const size = Math.abs(change.difference);
  if (span === Span.DAY) {
    const isSame = isTime ? size < MINUTE_MS : size === 0;
    return {
      isSame,
      amount: isTime ? shortDuration(size) : String(size)
    };
  }

  if (change.share === null) {
    return null;
  }

  const percent = Math.round(Math.abs(change.share) * PERCENT);
  return {
    isSame: percent === 0,
    amount: `${percent}%`
  };
}

/** "30m more than yesterday", "12% less than last week" or "Same as last month", with which way it went; null with nothing to set it against */
export function figureChangeOf({
  change,
  period,
  isCurrent,
  isTime
}: {
  change: FigureChanges[keyof FigureChanges];
  period: Period;
  isCurrent: boolean;
  isTime: boolean;
}) {
  const measured = changeAmount({
    change,
    span: period.span,
    isTime
  });
  if (measured === null) {
    return null;
  }

  const before = beforeName({
    span: period.span,
    isCurrent
  });
  if (measured.isSame) {
    return {
      label: sameAsLabel(before),
      direction: null
    };
  }

  return {
    label: comparedLabel({
      amount: measured.amount,
      isMore: change.difference > 0,
      before
    }),
    direction: directionOf(change.difference)
  };
}

/** A bar of a period's chart by name: a year's bars are months, the others days */
export function barName({ span, first }: { span: Span; first: DayKey }) {
  if (span === Span.YEAR) {
    return monthLabel(first);
  }

  return dateLabel(first);
}
