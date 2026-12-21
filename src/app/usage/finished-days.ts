import { addDays, dayKeyOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";

/** A run of days, from the first to the last */
export interface DayRange {
  from: DayKey;
  to: DayKey;
}

function dayAfter(day: DayKey) {
  return addDays({
    dayKey: day,
    count: 1
  });
}

/**
 * What is worked out of each finished day, kept: a finished day never changes, so each is worked out once, in runs
 * of days in a row. A new day or time zone starts over; past `cachedDays`, the oldest goes first
 */
export function createFinishedDays<Value>({
  cachedDays,
  empty,
  workOut,
  now
}: {
  cachedDays: number;
  /** A day `workOut` has nothing for */
  empty: Value;
  workOut(range: DayRange): ReadonlyMap<DayKey, Value>;
  now(): Temporal.ZonedDateTime;
}) {
  const known = new Map<DayKey, Value>();
  let knownContext = "";

  function knownDays() {
    const time = now();
    const context = `${time.timeZoneId} ${dayKeyOf(time)}`;
    if (context !== knownContext) {
      known.clear();
      knownContext = context;
    }

    return known;
  }

  function remember({ day, value }: { day: DayKey; value: Value }) {
    known.set(day, value);
    for (const oldest of known.keys()) {
      const isFull = known.size > cachedDays;
      if (!isFull) {
        return;
      }

      known.delete(oldest);
    }
  }

  /** Each day's value from `from` to `to`, in order */
  return ({ from, to }: DayRange) => {
    const days = knownDays();
    const values: Value[] = [];
    let missing: DayKey[] = [];
    function workOutMissing() {
      const first = missing.at(0);
      const last = missing.at(-1);
      if (first === undefined || last === undefined) {
        return;
      }

      const worked = workOut({
        from: first,
        to: last
      });
      for (const day of missing) {
        const value = worked.get(day) ?? empty;
        remember({
          day,
          value
        });
        values.push(value);
      }
      missing = [];
    }

    for (let day = from; day <= to; day = dayAfter(day)) {
      const kept = days.get(day);
      if (kept === undefined) {
        missing.push(day);
        continue;
      }

      workOutMissing();
      values.push(kept);
    }
    workOutMissing();
    return values;
  };
}
