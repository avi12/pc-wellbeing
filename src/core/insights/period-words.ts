import { Span, SPANS } from "#src/core/usage/span/spans.ts";
import { plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";

/** What the model calls each span's period; adding a span is an entry here */
const PERIOD_NOUNS = {
  [Span.DAY]: "day",
  [Span.WEEK]: "week",
  [Span.MONTH]: "month",
  [Span.YEAR]: "year",
  [Span.YEAR_BLOCK]: "stretch of years"
} as const satisfies Record<Span, string>;

/** The language the model is told the facts in */
const PROMPT_LOCALE = "en-US";

/** The words of the span a sentence is about */
export interface SpanTerms {
  /** "week" */
  readonly noun: string;
  /** " a day" after an amount, for a span that tells amounts as daily averages; nothing for a single day */
  readonly perDay: string;
  /** "averaged", or "was" for a single day */
  readonly averaged: string;
}

/** The words a span's sentences use */
export function spanTerms(span: Span) {
  const { hasAverage } = SPANS[span];
  return {
    noun: PERIOD_NOUNS[span],
    perDay: hasAverage ? " a day" : "",
    averaged: hasAverage ? "averaged" : "was"
  } satisfies SpanTerms;
}

/** "Friday, December 11": a day as the model reads it, whatever the span */
export function dayName(day: DayKey) {
  return plainDateOf(day).toLocaleString(PROMPT_LOCALE, {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
}
