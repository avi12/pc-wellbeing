import { dailyAverage, isWholePeriod } from "#src/core/usage/span/period-usage.ts";
import type { PeriodUsage } from "#src/core/usage/span/period-usage.ts";
import { DAYS_PER_WEEK, weekdayOf } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";

import { detectCategoryOpens, detectCategoryTime, detectScreenTime } from "./detectors/against-before.ts";
import { detectRisingStreak } from "./detectors/rising-streak.ts";
import { detectDailyOutlier, detectStartVersusEnd, detectWeekend, EDGE_DAYS } from "./detectors/within-period.ts";
import { topNamedCategories } from "./ranking.ts";
import { SignalKind } from "./signal.ts";
import type { Signal } from "./signal.ts";
import { MAX_SIGNALS_FOR_TOP_LIST, STREAK_MIN_STEPS } from "./thresholds.ts";

const MONDAY = 1;

/** A day and the days beside it: the fewest a day needs to stand out among */
const MIN_DAYS_TO_STAND_OUT = 3;

function listTopCategories(usage: PeriodUsage) {
  const categories = topNamedCategories({
    usage,
    measure: "milliseconds"
  }).map(category => {
    const milliseconds = usage.categories.get(category)?.milliseconds ?? 0;
    return {
      category,
      share: milliseconds / usage.milliseconds,
      average: dailyAverage({
        usage,
        milliseconds
      })
    };
  });
  return categories.length === 0
    ? []
    : [
        {
          kind: SignalKind.TOP_CATEGORIES,
          categories
        } satisfies Signal
      ];
}

function isNever() {
  return false;
}

/** Whether a signal of each kind can be one busy or quiet weekend, told another way */
const WEEKEND_STORIES: { [Kind in SignalKind]: (story: { signal: Signal<Kind>; rules: WeekRules }) => boolean } = {
  [SignalKind.SCREEN_TIME_CHANGE]: isNever,
  [SignalKind.SCREEN_TIME_STEADY]: isNever,
  [SignalKind.START_VERSUS_END]: ({ rules }) => rules.firstDay === MONDAY,
  [SignalKind.CATEGORY_TIME_CHANGE]: isNever,
  [SignalKind.CATEGORY_OPENS_CHANGE]: isNever,
  [SignalKind.WEEKEND_VERSUS_WEEKDAYS]: () => true,
  [SignalKind.DAILY_OUTLIER]: ({ signal, rules }) => rules.weekendDays.includes(weekdayOf(signal.day)),
  [SignalKind.RISING_STREAK]: isNever,
  [SignalKind.TOP_CATEGORIES]: isNever
};

function isWeekendStory<Kind extends SignalKind>(story: { signal: Signal<Kind>; rules: WeekRules }) {
  return WEEKEND_STORIES[story.signal.kind](story);
}

/** Keeps only the strongest of the signals that tell of the same weekend */
function withoutRepeats({ signals, rules }: { signals: readonly Signal[]; rules: WeekRules }) {
  const stories = signals.flatMap(signal => {
    const isStory = isWeekendStory({
      signal,
      rules
    });
    return isStory && "direction" in signal ? [signal] : [];
  });
  const repeats = new Set<Signal>(
    stories.filter(story =>
      stories.some(other => other.direction === story.direction && Math.abs(other.share) > Math.abs(story.share))
    )
  );
  return signals.filter(signal => !repeats.has(signal));
}

/** What a detector reads: a period measured in full, and the one before when that was too */
interface DetectorSource {
  readonly usage: PeriodUsage;
  readonly before: PeriodUsage | null;
  readonly rules: WeekRules;
}

/** One way a period can be noteworthy, and the lengths of period it reads well over */
interface Detector {
  /** The fewest days it needs: a day cannot stand out from the others of a one-day period */
  readonly minDays: number;
  /** The most days it reads well over: the first and last three days of a week, not of a year */
  readonly maxDays: number;
  detect(source: DetectorSource): Signal | null;
}

/** A detector that sets the period against the one before, so it finds nothing without that */
function againstBefore(detect: (periods: { usage: PeriodUsage; before: PeriodUsage }) => Signal | null) {
  return ({ usage, before }: DetectorSource) =>
    before === null
      ? null
      : detect({
          usage,
          before
        });
}

/** Every detector, in the order its signals are told */
const DETECTORS: readonly Detector[] = [
  {
    minDays: 1,
    maxDays: Number.POSITIVE_INFINITY,
    detect: againstBefore(detectScreenTime)
  },
  {
    minDays: 2 * EDGE_DAYS,
    maxDays: DAYS_PER_WEEK,
    detect: ({ usage }) => detectStartVersusEnd(usage)
  },
  {
    minDays: 1,
    maxDays: Number.POSITIVE_INFINITY,
    detect: againstBefore(detectCategoryTime)
  },
  {
    minDays: 1,
    maxDays: Number.POSITIVE_INFINITY,
    detect: againstBefore(detectCategoryOpens)
  },
  {
    minDays: DAYS_PER_WEEK,
    maxDays: Number.POSITIVE_INFINITY,
    detect: ({ usage, rules }) =>
      detectWeekend({
        usage,
        weekendDays: rules.weekendDays
      })
  },
  {
    minDays: MIN_DAYS_TO_STAND_OUT,
    maxDays: Number.POSITIVE_INFINITY,
    detect: ({ usage }) => detectDailyOutlier(usage)
  },
  {
    minDays: STREAK_MIN_STEPS + 1,
    maxDays: Number.POSITIVE_INFINITY,
    detect: ({ usage }) => detectRisingStreak(usage)
  }
];

/**
 * Everything noteworthy about a period of any span, against the one before it. Only a period measured in full
 * is read for signals, and set against `before` only when that was measured in full too
 */
export function findSignals({
  usage,
  before,
  rules
}: {
  usage: PeriodUsage;
  before: PeriodUsage | null;
  rules: WeekRules;
}) {
  const dayCount = usage.days.length;
  const isBeforeWhole = before !== null && isWholePeriod(before);
  const isWhole = isWholePeriod(usage);
  const source = {
    usage,
    before: isBeforeWhole ? before : null,
    rules
  };
  const found = isWhole
    ? DETECTORS.filter(({ minDays, maxDays }) => dayCount >= minDays && dayCount <= maxDays).map(({ detect }) =>
        detect(source)
      )
    : [];
  const signals = withoutRepeats({
    signals: found.filter(signal => signal !== null),
    rules
  });
  return signals.length <= MAX_SIGNALS_FOR_TOP_LIST ? [...signals, ...listTopCategories(usage)] : signals;
}
