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
import { dailyAverage } from "#src/core/usage/span/period-usage.ts";
import type { PeriodUsage } from "#src/core/usage/span/period-usage.ts";
import type { UsageTotals } from "#src/core/usage/week-usage.ts";

/** A period and the one before it, of the same span */
interface TwoPeriods {
  readonly usage: PeriodUsage;
  readonly before: PeriodUsage;
}

/** How much more or less a day had of `measure`, from the period before's daily average to this one's */
function dailyDeltaOf({
  usage,
  before,
  now,
  previous
}: TwoPeriods & {
  readonly now: number;
  readonly previous: number;
}) {
  return (
    dailyAverage({
      usage,
      milliseconds: now
    }) -
    dailyAverage({
      usage: before,
      milliseconds: previous
    })
  );
}

/** Screen time against the period before: a change with its reason, or steady; null when the one before had none */
export function detectScreenTime({ usage, before }: TwoPeriods) {
  const average = dailyAverage({
    usage,
    milliseconds: usage.milliseconds
  });
  const share = changeShare({
    now: average,
    before: dailyAverage({
      usage: before,
      milliseconds: before.milliseconds
    })
  });
  if (share === null) {
    return null;
  }

  const delta = dailyDeltaOf({
    usage,
    before,
    now: usage.milliseconds,
    previous: before.milliseconds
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
      now: averageCategories(usage.days),
      before: averageCategories(before.days),
      delta
    })
  } satisfies Signal;
}

/** The category that moved most among the top ones of both periods, and its rank in this one */
function largestMove({ usage, before, measure }: TwoPeriods & { readonly measure: keyof UsageTotals }) {
  const topNow = topNamedCategories({
    usage,
    measure
  });
  const topBefore = topNamedCategories({
    usage: before,
    measure
  });
  return [...new Set<Category>([...topNow, ...topBefore])]
    .map(category => {
      const now = usage.categories.get(category)?.[measure] ?? 0;
      const previous = before.categories.get(category)?.[measure] ?? 0;
      const position = topNow.indexOf(category);
      return {
        category,
        now,
        previous,
        delta: now - previous,
        share: changeShareFromNothing({
          now,
          before: previous
        }),
        rank: position === -1 ? null : position + 1
      };
    })
    .toSorted((first, second) => Math.abs(second.delta) - Math.abs(first.delta))
    .at(0);
}

/** The category whose time changed most */
export function detectCategoryTime({ usage, before }: TwoPeriods) {
  const move = largestMove({
    usage,
    before,
    measure: "milliseconds"
  });
  if (move === undefined) {
    return null;
  }

  const dailyDelta = Math.abs(
    dailyDeltaOf({
      usage,
      before,
      now: move.now,
      previous: move.previous
    })
  );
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
      usage,
      milliseconds: move.now
    }),
    rank: move.rank
  } satisfies Signal;
}

/** The category whose opens changed most */
export function detectCategoryOpens({ usage, before }: TwoPeriods) {
  const move = largestMove({
    usage,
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
