import { changeShare } from "#src/core/insights/signals/change.ts";
import { SignalKind } from "#src/core/insights/signals/signal.ts";
import type { Signal } from "#src/core/insights/signals/signal.ts";
import {
  MIN_DAILY_CHANGE_MS,
  STREAK_MAX_DIP,
  STREAK_MIN_STEPS,
  STREAK_MIN_TOTAL_RISE,
  STREAK_STEP
} from "#src/core/insights/signals/thresholds.ts";
import type { PeriodUsage } from "#src/core/usage/span/period-usage.ts";

interface Streak {
  readonly first: number;
  readonly last: number;
  readonly share: number;
}

/** The days a rise that begins on day `first` climbs to: it starts with a real rise and holds one small dip at most */
function climbFrom({ first, times }: { first: number; times: readonly number[] }) {
  const climbed: {
    index: number;
    step: number;
  }[] = [];
  let highest = times[first] ?? 0;
  let hasDipped = false;

  for (const [offset, milliseconds] of times.slice(first + 1).entries()) {
    const step = changeShare({
      now: milliseconds,
      before: highest
    });
    const isFlatStart = offset === 0 && step !== null && step < STREAK_STEP;
    if (step === null || isFlatStart) {
      break;
    }

    if (step > 0) {
      highest = milliseconds;
      climbed.push({
        index: first + 1 + offset,
        step
      });
      continue;
    }

    const isOver = hasDipped || step < -STREAK_MAX_DIP;
    if (isOver) {
      break;
    }

    hasDipped = true;
  }
  return climbed;
}

function streaksFrom({ first, times }: { first: number; times: readonly number[] }) {
  const base = times[first] ?? 0;
  return climbFrom({
    first,
    times
  })
    .filter(({ index, step }) => {
      const rise = (times[index] ?? 0) - base;
      const isSteepEnough = step >= STREAK_STEP;
      const isLongEnough = index - first >= STREAK_MIN_STEPS;
      const hasRisenEnough = rise >= MIN_DAILY_CHANGE_MS;
      return isSteepEnough && isLongEnough && hasRisenEnough;
    })
    .map(
      ({ index }) =>
        ({
          first,
          last: index,
          share:
            changeShare({
              now: times[index] ?? 0,
              before: base
            }) ?? 0
        }) satisfies Streak
    );
}

/** Four or more days in a row of rising screen time */
export function detectRisingStreak({ days }: PeriodUsage) {
  const times = days.map(day => day.milliseconds);
  const [strongest] = times
    .flatMap((_, first) =>
      streaksFrom({
        first,
        times
      })
    )
    .toSorted((one, other) => other.share - one.share);
  if (strongest === undefined) {
    return null;
  }

  const firstDay = days[strongest.first];
  const lastDay = days[strongest.last];
  const isWeak = strongest.share < STREAK_MIN_TOTAL_RISE;
  if (isWeak || firstDay === undefined || lastDay === undefined) {
    return null;
  }

  return {
    kind: SignalKind.RISING_STREAK,
    firstDay: firstDay.day,
    lastDay: lastDay.day,
    dayCount: strongest.last - strongest.first + 1,
    share: strongest.share
  } satisfies Signal;
}
