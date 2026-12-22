import { changeShare, directionOf, mean } from "#src/core/insights/signals/change.ts";
import { averageCategories, findDriver } from "#src/core/insights/signals/driver.ts";
import { SignalKind } from "#src/core/insights/signals/signal.ts";
import type { Signal } from "#src/core/insights/signals/signal.ts";
import {
  MIN_DAILY_CHANGE_MS,
  OUTLIER_FROM_AVERAGE,
  OUTLIER_FROM_NEIGHBOURS,
  START_VERSUS_END_CHANGE,
  WEEKEND_CHANGE
} from "#src/core/insights/signals/thresholds.ts";
import type { DayUsage, PeriodUsage } from "#src/core/usage/span/period-usage.ts";
import type { WeekRules } from "#src/core/usage/week.ts";

/** How the average day of some days differs from that of others, and the category behind it; null for a small difference */
function compareDays({
  now,
  before,
  minimumShare
}: {
  now: readonly DayUsage[];
  before: readonly DayUsage[];
  minimumShare: number;
}) {
  const averageNow = mean(now.map(day => day.milliseconds));
  const averageBefore = mean(before.map(day => day.milliseconds));
  const delta = averageNow - averageBefore;
  const share = changeShare({
    now: averageNow,
    before: averageBefore
  });
  const isSmall = share === null || Math.abs(share) < minimumShare || Math.abs(delta) < MIN_DAILY_CHANGE_MS;
  if (isSmall) {
    return null;
  }

  return {
    direction: directionOf(delta),
    dailyDelta: Math.abs(delta),
    share,
    driver: findDriver({
      now: averageCategories(now),
      before: averageCategories(before),
      delta
    })
  };
}

/** The days a start or an end of a period is: its first or last three */
export const EDGE_DAYS = 3;

/** The last three days of the period against its first three */
export function detectStartVersusEnd({ days }: PeriodUsage) {
  const change = compareDays({
    now: days.slice(-EDGE_DAYS),
    before: days.slice(0, EDGE_DAYS),
    minimumShare: START_VERSUS_END_CHANGE
  });
  return change === null
    ? null
    : ({
        kind: SignalKind.START_VERSUS_END,
        ...change
      } satisfies Signal);
}

/** An average weekend day against an average weekday */
export function detectWeekend({ usage, weekendDays }: { usage: PeriodUsage; weekendDays: WeekRules["weekendDays"] }) {
  const change = compareDays({
    now: usage.days.filter(day => weekendDays.includes(day.weekday)),
    before: usage.days.filter(day => !weekendDays.includes(day.weekday)),
    minimumShare: WEEKEND_CHANGE
  });
  return change === null
    ? null
    : ({
        kind: SignalKind.WEEKEND_VERSUS_WEEKDAYS,
        ...change
      } satisfies Signal);
}

function isApartFrom({ day, neighbour, sign }: { day: DayUsage; neighbour: DayUsage; sign: number }) {
  const share = changeShare({
    now: day.milliseconds,
    before: neighbour.milliseconds
  });
  return share === null || share * sign >= OUTLIER_FROM_NEIGHBOURS;
}

/** The day furthest from the average, when it also stands apart from the days beside it */
export function detectDailyOutlier({ days }: PeriodUsage) {
  const average = mean(days.map(day => day.milliseconds));
  const [day] = days.toSorted(
    (first, second) => Math.abs(second.milliseconds - average) - Math.abs(first.milliseconds - average)
  );
  if (day === undefined) {
    return null;
  }

  const delta = day.milliseconds - average;
  const share = changeShare({
    now: day.milliseconds,
    before: average
  });
  const isNear = share === null || Math.abs(share) < OUTLIER_FROM_AVERAGE || Math.abs(delta) < MIN_DAILY_CHANGE_MS;
  const neighbours = days.filter((_, position) => Math.abs(position - days.indexOf(day)) === 1);
  const isApart = neighbours.every(neighbour =>
    isApartFrom({
      day,
      neighbour,
      sign: Math.sign(delta)
    })
  );
  if (isNear || !isApart) {
    return null;
  }

  const otherDays = days.filter(other => other !== day);
  return {
    kind: SignalKind.DAILY_OUTLIER,
    direction: directionOf(delta),
    day: day.day,
    milliseconds: day.milliseconds,
    dailyDelta: Math.abs(delta),
    share,
    driver: findDriver({
      now: day.categories,
      before: averageCategories(otherDays),
      delta: day.milliseconds - mean(otherDays.map(other => other.milliseconds))
    })
  } satisfies Signal;
}
