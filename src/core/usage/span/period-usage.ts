import { categorySchema } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { usageTotalsSchema } from "#src/core/usage/week-usage.ts";
import type { UsageRow, UsageTotals } from "#src/core/usage/week-usage.ts";
import { dayKeySchema, weekdayOf, weekdaySchema } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

import { daysOfPeriod, isInPeriod, measuredDaysOf } from "./period.ts";
import type { Period } from "./period.ts";

const { milliseconds: millisecondsSchema } = usageTotalsSchema.unwrap().shape;

/** One day of a period: its time, in all and by category */
const dayUsageSchema = z
  .object({
    day: dayKeySchema,
    weekday: weekdaySchema,
    milliseconds: millisecondsSchema,
    categories: z.map(categorySchema, millisecondsSchema).readonly(),
    apps: z.map(appIdSchema, usageTotalsSchema).readonly()
  })
  .readonly();

export type DayUsage = z.infer<typeof dayUsageSchema>;

/** One period of any span: its days, and its totals by category and by app */
export interface PeriodUsage {
  readonly period: Period;
  readonly milliseconds: number;
  readonly days: readonly DayUsage[];
  readonly categories: ReadonlyMap<Category, UsageTotals>;
  readonly apps: ReadonlyMap<AppId, UsageTotals>;
  /** Days that were measured: fewer than all in the period of the install and in the current one */
  readonly measuredDays: number;
}

const NOTHING: UsageTotals = {
  milliseconds: 0,
  opens: 0
};

function sumTimes(entries: Iterable<UsageTotals>) {
  let total = 0;
  for (const { milliseconds } of entries) {
    total += milliseconds;
  }
  return total;
}

function totalsBy<Key>({ rows, keyOf }: { rows: readonly UsageRow[]; keyOf(row: UsageRow): Key }) {
  const totals = new Map<Key, UsageTotals>();
  for (const row of rows) {
    const key = keyOf(row);
    const { milliseconds, opens } = totals.get(key) ?? NOTHING;
    totals.set(key, {
      milliseconds: milliseconds + row.milliseconds,
      opens: opens + row.opens
    });
  }
  return totals;
}

/** The rows of each day of a period; rows outside it go nowhere */
function rowsByDay({ period, rows }: { period: Period; rows: readonly UsageRow[] }) {
  const byDay = new Map<DayKey, UsageRow[]>();
  for (const row of rows) {
    const isOfPeriod = isInPeriod({
      period,
      day: row.day
    });
    if (!isOfPeriod) {
      continue;
    }

    const ofDay = byDay.get(row.day) ?? [];
    ofDay.push(row);
    byDay.set(row.day, ofDay);
  }
  return byDay;
}

/** Adds up the stored rows of one period by day, by category and by app: the one place insights' totals come from */
export function summarizeUsage({
  period,
  rows,
  categoryOf,
  measured
}: {
  period: Period;
  rows: readonly UsageRow[];
  categoryOf(appId: AppId): Category;
  measured: {
    from: DayKey;
    to: DayKey;
  };
}) {
  const byDay = rowsByDay({
    period,
    rows
  });
  const ofPeriod = [...byDay.values()].flat();
  const days = daysOfPeriod(period).map(day => {
    const ofDay = byDay.get(day) ?? [];
    const byCategory = totalsBy({
      rows: ofDay,
      keyOf: row => categoryOf(row.appId)
    });
    return {
      day,
      weekday: weekdayOf(day),
      milliseconds: sumTimes(ofDay),
      categories: new Map([...byCategory].map(([category, { milliseconds }]) => [category, milliseconds])),
      apps: totalsBy({
        rows: ofDay,
        keyOf: row => row.appId
      })
    } satisfies DayUsage;
  });
  return {
    period,
    milliseconds: sumTimes(ofPeriod),
    days,
    categories: totalsBy({
      rows: ofPeriod,
      keyOf: row => categoryOf(row.appId)
    }),
    apps: totalsBy({
      rows: ofPeriod,
      keyOf: row => row.appId
    }),
    measuredDays:
      measuredDaysOf({
        period,
        measured
      })?.count ?? 0
  } satisfies PeriodUsage;
}

/** Whether every day of a period was measured, so it can be told and set against another in full */
export function isWholePeriod(usage: PeriodUsage) {
  return usage.measuredDays === usage.days.length;
}

/** Time a day over the days that were measured */
export function dailyAverage({ usage, milliseconds }: { usage: PeriodUsage; milliseconds: number }) {
  return milliseconds / Math.max(usage.measuredDays, 1);
}
