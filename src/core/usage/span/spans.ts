import { monthStartOf, yearStartOf } from "#src/core/usage/calendar/month.ts";
import { plainDateOf, weekStartOf } from "#src/core/usage/week.ts";
import type { DayKey, WeekRules } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

/** How much time a period covers */
export const Span = {
  DAY: "day",
  WEEK: "week",
  MONTH: "month",
  YEAR: "year",
  /** The calendar's year picker: a block of years */
  YEAR_BLOCK: "yearBlock"
} as const;

export type Span = (typeof Span)[keyof typeof Span];

/** Checks a span from outside, such as an action from the window */
export const spanSchema = z.enum(Span);

/** What a span's screen time page shows beside its figures, bars and apps */
export const SpanExtra = {
  /** The day's clock hours, as a chart that narrows the apps to an hour */
  HOURS: "hours",
  /** The calendar to pick a day from */
  CALENDAR: "calendar",
  /** The period's insights against the one before: its summary, app cards and suggestion */
  INSIGHTS: "insights",
  /** A chart whose bars are split by category, in place of plain bars */
  CATEGORY_CHART: "categoryChart",
  /** A report made on its own once each period ends, and told of in a notice */
  SCHEDULED_REPORT: "scheduledReport"
} as const;

export type SpanExtra = (typeof SpanExtra)[keyof typeof SpanExtra];

/** How a figure is set against the period before: by how much, or by what share */
export const ChangeMeasure = {
  DIFFERENCE: "difference",
  SHARE: "share"
} as const;

export type ChangeMeasure = (typeof ChangeMeasure)[keyof typeof ChangeMeasure];

/** Years the year picker shows at once, in a block that starts on a multiple of it */
export const YEARS_PER_BLOCK = 12;

/** The length of a date key's text that names its day, its month, and its year: "2026-12-21", "2026-12" and "2026" */
const DAY_KEY_LENGTH = 10;
const MONTH_KEY_LENGTH = 7;
const YEAR_KEY_LENGTH = 4;

/** Everything that tells one span from another; the rest of the code only reads it */
export interface SpanDefinition<Name extends string = Span> {
  /** The Temporal unit, and how many of it, one step moves */
  readonly step: {
    readonly unit: "days" | "weeks" | "months" | "years";
    readonly size: number;
  };
  /** The first day of the period that holds `day` */
  startOf(context: { day: DayKey; rules: WeekRules }): DayKey;
  /** The span of its chart's bars; null when its chart is drawn apart from day rows */
  readonly bar: Name | null;
  /** How much of a date key's text names its period, when the text alone does; null when only the days can tell */
  readonly keyLength: number | null;
  /** Whether the screen time page offers it on its span switch */
  readonly isBrowsable: boolean;
  /** Whether it shows the time a day on average, as a period of many days does */
  readonly hasAverage: boolean;
  readonly changeBy: ChangeMeasure;
  readonly extras: readonly SpanExtra[];
}

/** Every span: adding one is an entry here (and its words in the window's text) */
export const SPANS = {
  [Span.DAY]: {
    step: {
      unit: "days",
      size: 1
    },
    startOf: ({ day }) => day,
    bar: null,
    keyLength: DAY_KEY_LENGTH,
    isBrowsable: true,
    hasAverage: false,
    changeBy: ChangeMeasure.DIFFERENCE,
    extras: [SpanExtra.HOURS, SpanExtra.CALENDAR, SpanExtra.INSIGHTS]
  },
  [Span.WEEK]: {
    step: {
      unit: "weeks",
      size: 1
    },
    startOf: ({ day, rules }) =>
      weekStartOf({
        date: plainDateOf(day),
        rules
      }),
    bar: Span.DAY,
    keyLength: null,
    isBrowsable: true,
    hasAverage: true,
    changeBy: ChangeMeasure.SHARE,
    extras: [SpanExtra.INSIGHTS, SpanExtra.CATEGORY_CHART, SpanExtra.SCHEDULED_REPORT]
  },
  [Span.MONTH]: {
    step: {
      unit: "months",
      size: 1
    },
    startOf: ({ day }) => monthStartOf(day),
    bar: Span.DAY,
    keyLength: MONTH_KEY_LENGTH,
    isBrowsable: true,
    hasAverage: true,
    changeBy: ChangeMeasure.SHARE,
    extras: [SpanExtra.INSIGHTS]
  },
  [Span.YEAR]: {
    step: {
      unit: "years",
      size: 1
    },
    startOf: ({ day }) => yearStartOf(plainDateOf(day).year),
    bar: Span.MONTH,
    keyLength: YEAR_KEY_LENGTH,
    isBrowsable: true,
    hasAverage: true,
    changeBy: ChangeMeasure.SHARE,
    extras: [SpanExtra.INSIGHTS]
  },
  [Span.YEAR_BLOCK]: {
    step: {
      unit: "years",
      size: YEARS_PER_BLOCK
    },
    startOf: ({ day }) => yearStartOf(Math.floor(plainDateOf(day).year / YEARS_PER_BLOCK) * YEARS_PER_BLOCK),
    bar: Span.YEAR,
    keyLength: null,
    isBrowsable: false,
    hasAverage: true,
    changeBy: ChangeMeasure.SHARE,
    extras: []
  }
} as const satisfies Record<Span, SpanDefinition>;

/** The spans the screen time page offers, in the table's order */
export const BROWSABLE_SPANS = Object.values(Span).filter(span => SPANS[span].isBrowsable);

/** Whether a span's page shows `extra` */
export function hasExtra({ span, extra }: { span: Span; extra: SpanExtra }) {
  const extras: readonly SpanExtra[] = SPANS[span].extras;
  return extras.includes(extra);
}

/** The spans whose report is made on its own when each of their periods ends */
export const SCHEDULED_SPANS = Object.values(Span).filter(span =>
  hasExtra({
    span,
    extra: SpanExtra.SCHEDULED_REPORT
  })
);
