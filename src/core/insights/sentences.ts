import type { Category } from "#src/core/categories/category.ts";
import { durationInWords } from "#src/core/duration.ts";
import { Direction } from "#src/core/insights/signals/change.ts";
import { SignalKind } from "#src/core/insights/signals/signal.ts";
import type { Driver, Signal } from "#src/core/insights/signals/signal.ts";
import { WEEKDAY_NAMES } from "#src/core/usage/calendar/weekday-names.ts";
import type { Weekday } from "#src/core/usage/week.ts";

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

function weekdayName(weekday: Weekday) {
  return WEEKDAY_NAMES[weekday] ?? "";
}

function driverClause(driver: Driver | null) {
  if (driver === null) {
    return "";
  }

  const { category, dailyDelta, share } = driver;
  const sign = dailyDelta < 0 ? "-" : "+";
  const change = share === null ? "none before" : `${sign}${percent(share)}`;
  return `; main reason: ${category} apps (${sign}${durationInWords(Math.abs(dailyDelta))} a day, ${change})`;
}

function rankClause({ rank, measure }: { rank: number | null; measure: string }) {
  return rank === null ? `not in this week's top 3 by ${measure}` : `number ${rank} this week by ${measure}`;
}

function categoryChangeClause({ share, direction }: { share: number; direction: Direction }) {
  return Number.isFinite(share) ? `${percent(share)} ${higherOrLower(direction)}` : "none last week";
}

function topCategory({ category, share, average }: { category: Category; share: number; average: number }) {
  return `${category} (${percent(share)} of all time, ${durationInWords(average)} a day)`;
}

/** How each kind of signal is told to the model */
const SENTENCES: { [Kind in SignalKind]: (signal: Signal<Kind>) => string } = {
  [SignalKind.SCREEN_TIME_CHANGE]: signal =>
    `Screen time was ${durationInWords(signal.dailyDelta)} a day ${higherOrLower(signal.direction)} than last week (${percent(signal.share)}), averaging ${durationInWords(signal.average)} a day${driverClause(signal.driver)}`,
  [SignalKind.SCREEN_TIME_STEADY]: signal =>
    `Screen time averaged ${durationInWords(signal.average)} a day, about the same as last week`,
  [SignalKind.START_VERSUS_END]: signal =>
    `The last three days of the week had ${durationInWords(signal.dailyDelta)} a day ${higherOrLower(signal.direction)} screen time than the first three (${percent(signal.share)})${driverClause(signal.driver)}`,
  [SignalKind.CATEGORY_TIME_CHANGE]: signal =>
    `Time in ${signal.category} apps (${rankClause({
      rank: signal.rank,
      measure: "time"
    })}) was ${durationInWords(signal.dailyDelta)} a day ${higherOrLower(signal.direction)} than last week (${categoryChangeClause(signal)}), averaging ${durationInWords(signal.average)} a day`,
  [SignalKind.CATEGORY_OPENS_CHANGE]: signal =>
    `Apps in ${signal.category} (${rankClause({
      rank: signal.rank,
      measure: "opens"
    })}) were opened ${signal.delta} times ${DIRECTION_WORDS[signal.direction].counted} than last week (${categoryChangeClause(signal)}), ${signal.opens} times in all`,
  [SignalKind.WEEKEND_VERSUS_WEEKDAYS]: signal =>
    `Weekend days had ${durationInWords(signal.dailyDelta)} ${higherOrLower(signal.direction)} screen time than weekdays (${percent(signal.share)})${driverClause(signal.driver)}`,
  [SignalKind.DAILY_OUTLIER]: signal =>
    `Screen time ${DIRECTION_WORDS[signal.direction].jumped} to ${durationInWords(signal.milliseconds)} on ${weekdayName(signal.weekday)}, ${percent(signal.share)} ${DIRECTION_WORDS[signal.direction].side} the week's average${driverClause(signal.driver)}`,
  [SignalKind.RISING_STREAK]: signal =>
    `Screen time rose for ${signal.dayCount} days, from ${weekdayName(signal.firstWeekday)} to ${weekdayName(signal.lastWeekday)}, by ${percent(signal.share)} in total`,
  [SignalKind.TOP_CATEGORIES]: signal => `Most used categories: ${signal.categories.map(topCategory).join(", ")}`
};

/** One signal as a line of the prompt; the model sees these sentences and never the raw usage */
export function sentenceOf<Kind extends SignalKind>(signal: Signal<Kind>) {
  return SENTENCES[signal.kind](signal);
}
