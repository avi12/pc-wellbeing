import type { Category } from "#src/core/categories/category.ts";
import { changeShare, changeShareFromNothing, directionOf } from "#src/core/insights/signals/change.ts";
import { averageCategories, findDriver } from "#src/core/insights/signals/driver.ts";
import { topNamedCategories } from "#src/core/insights/signals/ranking.ts";
import { SignalKind } from "#src/core/insights/signals/signal.ts";
import type { Signal } from "#src/core/insights/signals/signal.ts";
import {
  CATEGORY_OPENS_CHANGE,
  CATEGORY_TIME_CHANGE,
  MIN_DAILY_CHANGE_MS,
  MIN_OPENS_CHANGE,
  SCREEN_TIME_CHANGE
} from "#src/core/insights/signals/thresholds.ts";
import { dailyAverage } from "#src/core/usage/week-usage.ts";
import type { UsageTotals, WeekUsage } from "#src/core/usage/week-usage.ts";
import { DAYS_PER_WEEK } from "#src/core/usage/week.ts";

interface TwoWeeks {
  readonly week: WeekUsage;
  readonly before: WeekUsage;
}

/** Screen time against last week: a change with its reason, or steady; null without a last week */
export function detectScreenTime({ week, before }: TwoWeeks) {
  const share = changeShare({
    now: week.milliseconds,
    before: before.milliseconds
  });
  if (share === null) {
    return null;
  }

  const delta = (week.milliseconds - before.milliseconds) / DAYS_PER_WEEK;
  const average = dailyAverage({
    week,
    milliseconds: week.milliseconds
  });
  const isChanged = Math.abs(share) >= SCREEN_TIME_CHANGE && Math.abs(delta) >= MIN_DAILY_CHANGE_MS;
  if (!isChanged) {
    return {
      kind: SignalKind.SCREEN_TIME_STEADY,
      average
    } satisfies Signal;
  }

  return {
    kind: SignalKind.SCREEN_TIME_CHANGE,
    direction: directionOf(delta),
    dailyDelta: Math.abs(delta),
    share,
    average,
    driver: findDriver({
      now: averageCategories(week.days),
      before: averageCategories(before.days),
      delta
    })
  } satisfies Signal;
}

/** The category that moved most among the top ones of both weeks, and its rank this week */
function largestMove({ week, before, measure }: TwoWeeks & { readonly measure: keyof UsageTotals }) {
  const topNow = topNamedCategories({
    week,
    measure
  });
  const topBefore = topNamedCategories({
    week: before,
    measure
  });
  return [...new Set<Category>([...topNow, ...topBefore])]
    .map(category => {
      const now = week.categories.get(category)?.[measure] ?? 0;
      const then = before.categories.get(category)?.[measure] ?? 0;
      const position = topNow.indexOf(category);
      return {
        category,
        now,
        delta: now - then,
        share: changeShareFromNothing({
          now,
          before: then
        }),
        rank: position === -1 ? null : position + 1
      };
    })
    .toSorted((first, second) => Math.abs(second.delta) - Math.abs(first.delta))
    .at(0);
}

/** The category whose time changed most */
export function detectCategoryTime({ week, before }: TwoWeeks) {
  const move = largestMove({
    week,
    before,
    measure: "milliseconds"
  });
  if (move === undefined) {
    return null;
  }

  const dailyDelta = Math.abs(move.delta) / DAYS_PER_WEEK;
  const isNoteworthy = Math.abs(move.share) >= CATEGORY_TIME_CHANGE && dailyDelta >= MIN_DAILY_CHANGE_MS;
  if (!isNoteworthy) {
    return null;
  }

  return {
    kind: SignalKind.CATEGORY_TIME_CHANGE,
    category: move.category,
    direction: directionOf(move.delta),
    dailyDelta,
    share: move.share,
    average: dailyAverage({
      week,
      milliseconds: move.now
    }),
    rank: move.rank
  } satisfies Signal;
}

/** The category whose opens changed most */
export function detectCategoryOpens({ week, before }: TwoWeeks) {
  const move = largestMove({
    week,
    before,
    measure: "opens"
  });
  if (move === undefined) {
    return null;
  }

  const delta = Math.abs(move.delta);
  const isNoteworthy = delta >= MIN_OPENS_CHANGE && Math.abs(move.share) >= CATEGORY_OPENS_CHANGE;
  if (!isNoteworthy) {
    return null;
  }

  return {
    kind: SignalKind.CATEGORY_OPENS_CHANGE,
    category: move.category,
    direction: directionOf(move.delta),
    delta,
    share: move.share,
    opens: move.now,
    rank: move.rank
  } satisfies Signal;
}
