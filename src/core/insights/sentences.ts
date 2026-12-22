import type { Category } from "#src/core/categories/category.ts";
import { durationInWords } from "#src/core/duration.ts";
import { Direction } from "#src/core/insights/signals/change.ts";
import { SignalKind } from "#src/core/insights/signals/signal.ts";
import type { Driver, Signal } from "#src/core/insights/signals/signal.ts";
import type { Span } from "#src/core/usage/span/spans.ts";

import { dayName, spanTerms } from "./period-words.ts";
import type { SpanTerms } from "./period-words.ts";

const PERCENT = 100;

/** A share as the model reads it; past double, how much past says nothing more */
function percent(share: number) {
  const rounded = Math.round(Math.abs(share) * PERCENT);
  return rounded > PERCENT ? ">100%" : `${rounded}%`;
}

/** How each direction of a change is said: compared, counted, as a jump, and against an average */
const DIRECTION_WORDS = {
  [Direction.UP]: {
    compared: "higher",
    counted: "more",
    jumped: "spiked",
    side: "above"
  },
  [Direction.DOWN]: {
    compared: "lower",
    counted: "less",
    jumped: "dipped",
    side: "below"
  }
} as const satisfies Record<
  Direction,
  {
    compared: string;
    counted: string;
    jumped: string;
    side: string;
  }
>;

function higherOrLower(direction: Direction) {
  return DIRECTION_WORDS[direction].compared;
}

function driverClause({ driver, terms }: { driver: Driver | null; terms: SpanTerms }) {
  if (driver === null) {
    return "";
  }

  const { category, dailyDelta, share } = driver;
  const sign = dailyDelta < 0 ? "-" : "+";
  const change = share === null ? "none before" : `${sign}${percent(share)}`;
  return `; main reason: ${category} apps (${sign}${durationInWords(Math.abs(dailyDelta))}${terms.perDay}, ${change})`;
}

function rankClause({ rank, measure, terms }: { rank: number | null; measure: string; terms: SpanTerms }) {
  return rank === null
    ? `not in this ${terms.noun}'s top 3 by ${measure}`
    : `number ${rank} this ${terms.noun} by ${measure}`;
}

function categoryChangeClause({ share, direction, terms }: { share: number; direction: Direction; terms: SpanTerms }) {
  return Number.isFinite(share) ? `${percent(share)} ${higherOrLower(direction)}` : `none the ${terms.noun} before`;
}

function topCategory({
  category,
  share,
  average,
  terms
}: {
  category: Category;
  share: number;
  average: number;
  terms: SpanTerms;
}) {
  return `${category} (${percent(share)} of all time, ${durationInWords(average)}${terms.perDay})`;
}

/** How each kind of signal is told to the model */
const SENTENCES: { [Kind in SignalKind]: (told: { signal: Signal<Kind>; terms: SpanTerms }) => string } = {
  [SignalKind.SCREEN_TIME_CHANGE]: ({ signal, terms }) =>
    `Screen time was ${durationInWords(signal.dailyDelta)}${terms.perDay} ${higherOrLower(signal.direction)} than the ${terms.noun} before (${percent(signal.share)}), averaging ${durationInWords(signal.average)}${terms.perDay}${driverClause(
      {
        driver: signal.driver,
        terms
      }
    )}`,
  [SignalKind.SCREEN_TIME_STEADY]: ({ signal, terms }) =>
    `Screen time ${terms.averaged} ${durationInWords(signal.average)}${terms.perDay}, about the same as the ${terms.noun} before`,
  [SignalKind.START_VERSUS_END]: ({ signal, terms }) =>
    `The last three days of the ${terms.noun} had ${durationInWords(signal.dailyDelta)} a day ${higherOrLower(signal.direction)} screen time than the first three (${percent(signal.share)})${driverClause(
      {
        driver: signal.driver,
        terms
      }
    )}`,
  [SignalKind.CATEGORY_TIME_CHANGE]: ({ signal, terms }) =>
    `Time in ${signal.category} apps (${rankClause({
      rank: signal.rank,
      measure: "time",
      terms
    })}) was ${durationInWords(signal.dailyDelta)}${terms.perDay} ${higherOrLower(signal.direction)} than the ${terms.noun} before (${categoryChangeClause(
      {
        ...signal,
        terms
      }
    )}), averaging ${durationInWords(signal.average)}${terms.perDay}`,
  [SignalKind.CATEGORY_OPENS_CHANGE]: ({ signal, terms }) =>
    `Apps in ${signal.category} (${rankClause({
      rank: signal.rank,
      measure: "opens",
      terms
    })}) were opened ${signal.delta} times ${DIRECTION_WORDS[signal.direction].counted} than the ${terms.noun} before (${categoryChangeClause(
      {
        ...signal,
        terms
      }
    )}), ${signal.opens} times in all`,
  [SignalKind.WEEKEND_VERSUS_WEEKDAYS]: ({ signal, terms }) =>
    `Weekend days had ${durationInWords(signal.dailyDelta)} ${higherOrLower(signal.direction)} screen time than weekdays (${percent(signal.share)})${driverClause(
      {
        driver: signal.driver,
        terms
      }
    )}`,
  [SignalKind.DAILY_OUTLIER]: ({ signal, terms }) =>
    `Screen time ${DIRECTION_WORDS[signal.direction].jumped} to ${durationInWords(signal.milliseconds)} on ${dayName(signal.day)}, ${percent(signal.share)} ${DIRECTION_WORDS[signal.direction].side} the ${terms.noun}'s average${driverClause(
      {
        driver: signal.driver,
        terms
      }
    )}`,
  [SignalKind.RISING_STREAK]: ({ signal }) =>
    `Screen time rose for ${signal.dayCount} days, from ${dayName(signal.firstDay)} to ${dayName(signal.lastDay)}, by ${percent(signal.share)} in total`,
  [SignalKind.TOP_CATEGORIES]: ({ signal, terms }) =>
    `Most used categories: ${signal.categories
      .map(category =>
        topCategory({
          ...category,
          terms
        })
      )
      .join(", ")}`
};

/** One signal of a period of `span` as a line of the prompt; the model sees these sentences and never the raw usage */
export function sentenceOf<Kind extends SignalKind>({ signal, span }: { signal: Signal<Kind>; span: Span }) {
  return SENTENCES[signal.kind]({
    signal,
    terms: spanTerms(span)
  });
}
