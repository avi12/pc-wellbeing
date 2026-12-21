import { dailyAverage } from "#src/core/usage/week-usage.ts";
import type { WeekUsage } from "#src/core/usage/week-usage.ts";
import { DAYS_PER_WEEK } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";

import { detectRisingStreak } from "./detectors/rising-streak.ts";
import { detectCategoryOpens, detectCategoryTime, detectScreenTime } from "./detectors/week-over-week.ts";
import { detectDailyOutlier, detectStartVersusEnd, detectWeekend } from "./detectors/within-week.ts";
import { topNamedCategories } from "./ranking.ts";
import { SignalKind } from "./signal.ts";
import type { Signal } from "./signal.ts";
import { MAX_SIGNALS_FOR_TOP_LIST } from "./thresholds.ts";

const MONDAY = 1;

function listTopCategories(week: WeekUsage) {
  const categories = topNamedCategories({
    week,
    measure: "milliseconds"
  }).map(category => {
    const milliseconds = week.categories.get(category)?.milliseconds ?? 0;
    return {
      category,
      share: milliseconds / week.milliseconds,
      average: dailyAverage({
        week,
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
  [SignalKind.DAILY_OUTLIER]: ({ signal, rules }) => rules.weekendDays.includes(signal.weekday),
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

/** Everything noteworthy about a week; `before` is null when the week before it was not measured in full */
export function findSignals({ week, before, rules }: { week: WeekUsage; before: WeekUsage | null; rules: WeekRules }) {
  const isWholeWeek = week.measuredDays === DAYS_PER_WEEK;
  const weeks =
    isWholeWeek && before !== null
      ? {
          week,
          before
        }
      : null;
  const ofWeek = {
    week,
    weekendDays: rules.weekendDays
  };
  const found = [
    weeks === null ? null : detectScreenTime(weeks),
    isWholeWeek ? detectStartVersusEnd(week) : null,
    weeks === null ? null : detectCategoryTime(weeks),
    weeks === null ? null : detectCategoryOpens(weeks),
    isWholeWeek ? detectWeekend(ofWeek) : null,
    isWholeWeek ? detectDailyOutlier(week) : null,
    isWholeWeek ? detectRisingStreak(week) : null
  ];
  const signals = withoutRepeats({
    signals: found.filter(signal => signal !== null),
    rules
  });
  return signals.length <= MAX_SIGNALS_FOR_TOP_LIST ? [...signals, ...listTopCategories(week)] : signals;
}
