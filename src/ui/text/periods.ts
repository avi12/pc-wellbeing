import { MINUTE_MS, shortDuration } from "#src/core/duration.ts";
import { directionOf } from "#src/core/insights/signals/change.ts";
import type { FigureChanges } from "#src/core/usage/span/period-summary.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { ChangeMeasure, Span, SPANS } from "#src/core/usage/span/spans.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { comparedLabel, sameAsLabel } from "#src/ui/text/amounts.ts";
import {
  dateLabel,
  dayLabel,
  dayOfMonthLabel,
  monthLabel,
  rangeLabel,
  relativeLabel,
  relativeTitle,
  shortMonthLabel,
  yearLabel
} from "#src/ui/text/dates.ts";

const PERCENT = 100;

/** What a period's title is worked out from */
interface TitleSource {
  period: Period;
  today: DayKey;
  isCurrent: boolean;
}

/** Each span's words: adding a span is an entry here beside its entry in `SPANS` */
interface SpanWords {
  /** Its name on the span switch */
  readonly name: string;
  /** "week", as in "Next week" and "the week before" */
  readonly unit: string;
  /** The period that holds today: "This week" */
  current(): string;
  /** The period before the current one: "last week" */
  lastOne(): string;
  /** The period before a past one: "the previous day", "the week before" */
  readonly before: string;
  /** Whether "yesterday" and "the previous day" hide a date worth showing on hover; "last week" says enough */
  readonly isBeforeDated: boolean;
  /** What Previous reads from the current period, when it has a name of its own: "Yesterday" */
  readonly previousFromCurrent: (() => string) | null;
  /** A period by its dates: "Dec 7 – Dec 13" */
  label(period: Period): string;
  /** A period as a chart's bar is labelled under it: "21", "Dec" */
  shortLabel(first: DayKey): string;
  /** The page's title for a period */
  title(source: TitleSource): string;
}

/** "This week", as Intl words the period of `unit` that holds today */
function thisOne(unit: Intl.RelativeTimeFormatUnit) {
  return () =>
    relativeTitle({
      offset: 0,
      unit
    });
}

/** "last week", as Intl words the period of `unit` before the current one */
function lastOneOf(unit: Intl.RelativeTimeFormatUnit) {
  return () =>
    relativeLabel({
      offset: -1,
      unit
    });
}

function yearsLabel({ first, last }: Period) {
  return `${yearLabel(first)} – ${yearLabel(last)}`;
}

const SPAN_WORDS = {
  [Span.DAY]: {
    name: "Day",
    unit: "day",
    current: thisOne("day"),
    lastOne: lastOneOf("day"),
    before: "the previous day",
    isBeforeDated: true,
    previousFromCurrent: () =>
      relativeTitle({
        offset: -1,
        unit: "day"
      }),
    label: ({ first }) => dateLabel(first),
    shortLabel: dayOfMonthLabel,
    title: ({ period, today }) =>
      dayLabel({
        day: period.first,
        today
      })
  },
  [Span.WEEK]: {
    name: "Week",
    unit: "week",
    current: thisOne("week"),
    lastOne: lastOneOf("week"),
    before: "the week before",
    isBeforeDated: false,
    previousFromCurrent: null,
    label: rangeLabel,
    shortLabel: dayOfMonthLabel,
    title: ({ period, isCurrent }) => (isCurrent ? thisOne("week")() : rangeLabel(period))
  },
  [Span.MONTH]: {
    name: "Month",
    unit: "month",
    current: thisOne("month"),
    lastOne: lastOneOf("month"),
    before: "the month before",
    isBeforeDated: false,
    previousFromCurrent: null,
    label: ({ first }) => monthLabel(first),
    shortLabel: shortMonthLabel,
    title: ({ period }) => monthLabel(period.first)
  },
  [Span.YEAR]: {
    name: "Year",
    unit: "year",
    current: thisOne("year"),
    lastOne: lastOneOf("year"),
    before: "the year before",
    isBeforeDated: false,
    previousFromCurrent: null,
    label: ({ first }) => yearLabel(first),
    shortLabel: yearLabel,
    title: ({ period }) => yearLabel(period.first)
  },
  [Span.YEAR_BLOCK]: {
    name: "Years",
    unit: "block of years",
    current: () => "These years",
    lastOne: () => "the years before",
    before: "the years before",
    isBeforeDated: false,
    previousFromCurrent: null,
    label: yearsLabel,
    shortLabel: yearLabel,
    title: ({ period }) => yearsLabel(period)
  }
} as const satisfies Record<Span, SpanWords>;

/** "Day", the span's name on the switch */
export function spanName(span: Span) {
  return SPAN_WORDS[span].name;
}

/** "This week", the button that goes back to the period that holds today */
export function currentLabel(span: Span) {
  return SPAN_WORDS[span].current();
}

/** "yesterday" from today, "the previous day" from a past day: what a period's figures are set against */
export function beforeName({ span, isCurrent }: { span: Span; isCurrent: boolean }) {
  const words = SPAN_WORDS[span];
  return isCurrent ? words.lastOne() : words.before;
}

/** Words that stand for a date, and that date: "yesterday" and "Monday, 21 Dec" */
export interface DatedWords {
  readonly words: string;
  readonly date: string;
}

/** The name of the period before, with the date it hides; null for a span whose name says enough */
export function datedBefore({ previous, isCurrent }: { previous: Period; isCurrent: boolean }) {
  const { span } = previous;
  const { isBeforeDated, label } = SPAN_WORDS[span];
  return isBeforeDated
    ? ({
        words: beforeName({
          span,
          isCurrent
        }),
        date: label(previous)
      } satisfies DatedWords)
    : null;
}

/** "week": what a span's period is called in a sentence */
export function spanUnit(span: Span) {
  return SPAN_WORDS[span].unit;
}

/** "Previous week", or "Yesterday" from today */
export function previousLabel({ span, isCurrent }: { span: Span; isCurrent: boolean }) {
  const { previousFromCurrent, unit } = SPAN_WORDS[span];
  const hasOwnName = isCurrent && previousFromCurrent !== null;
  if (hasOwnName) {
    return previousFromCurrent();
  }

  return `Previous ${unit}`;
}

/** "Next week" */
export function nextLabel(span: Span) {
  return `Next ${SPAN_WORDS[span].unit}`;
}

/** "Friday, 18 Dec", "Dec 7 – Dec 13", "December 2026" or "2026": a period, or a chart's bar, by its dates */
export function periodLabel(period: Period) {
  return SPAN_WORDS[period.span].label(period);
}

/** "21" or "Dec": a chart's bar as labelled under it */
export function barLabel(bar: Period) {
  return SPAN_WORDS[bar.span].shortLabel(bar.first);
}

/** The page's title: "Today", "Yesterday" and "This week" by name, any other period by its dates */
export function periodTitle(source: TitleSource) {
  return SPAN_WORDS[source.period.span].title(source);
}

/** A figure's change, and whether it is a time, which a change by how much tells in hours and minutes */
interface FigureChange {
  change: FigureChanges[keyof FigureChanges];
  isTime: boolean;
}

/** How each measure tells a change: its amount and whether it is as good as none; null when it cannot be told */
const CHANGE_AMOUNTS = {
  [ChangeMeasure.DIFFERENCE]({ change, isTime }: FigureChange) {
    const size = Math.abs(change.difference);
    return {
      isSame: isTime ? size < MINUTE_MS : size === 0,
      amount: isTime ? shortDuration(size) : String(size)
    };
  },
  [ChangeMeasure.SHARE]({ change }: FigureChange) {
    if (change.share === null) {
      return null;
    }

    const percent = Math.round(Math.abs(change.share) * PERCENT);
    return {
      isSame: percent === 0,
      amount: `${percent}%`
    };
  }
} as const satisfies Record<
  ChangeMeasure,
  (figure: FigureChange) => {
    isSame: boolean;
    amount: string;
  } | null
>;

/** One figure's change, by how much or by what share as its span sets against the one before */
function changeAmount({ span, ...figure }: FigureChange & { span: Span }) {
  return CHANGE_AMOUNTS[SPANS[span].changeBy](figure);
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
