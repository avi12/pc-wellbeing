import { categorySchema } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { dayKeySchema, weekdaySchema } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

import { daysOfWeek, weekdayOf } from "./week.ts";

/** How long something was used and how often it was opened */
export const usageTotalsSchema = z
  .object({
    milliseconds: z.number().nonnegative(),
    opens: z.number().int().nonnegative()
  })
  .readonly();
export type UsageTotals = z.infer<typeof usageTotalsSchema>;

/** One app on one day, as stored */
const usageRowSchema = usageTotalsSchema
  .unwrap()
  .extend({
    day: dayKeySchema,
    appId: appIdSchema
  })
  .readonly();

export type UsageRow = z.infer<typeof usageRowSchema>;

/** One app on a day, the day being known */
const dayAppSchema = usageRowSchema.unwrap().omit({ day: true }).readonly();

export type DayApp = z.infer<typeof dayAppSchema>;

const { milliseconds: millisecondsSchema } = usageTotalsSchema.unwrap().shape;

/** One day of a week: its time, in all and by category */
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

/** One week: its days, and its totals by category and by app */
const weekUsageSchema = z
  .object({
    weekStart: dayKeySchema,
    milliseconds: millisecondsSchema,
    days: z.array(dayUsageSchema).readonly(),
    categories: z.map(categorySchema, usageTotalsSchema).readonly(),
    apps: z.map(appIdSchema, usageTotalsSchema).readonly(),
    /** Days that were measured: fewer than seven in the week of the install and in the current one */
    measuredDays: z.number().int().nonnegative()
  })
  .readonly();

export type WeekUsage = z.infer<typeof weekUsageSchema>;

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

/** Adds up the stored rows of one week by day, by category and by app: the one place totals come from */
export function summarizeWeek({
  weekStart,
  rows,
  categoryOf,
  measured
}: {
  weekStart: DayKey;
  rows: readonly UsageRow[];
  categoryOf(appId: AppId): Category;
  measured: {
    from: DayKey;
    to: DayKey;
  };
}) {
  const dayKeys = daysOfWeek(weekStart);
  const ofWeek = rows.filter(row => dayKeys.includes(row.day));
  const days = dayKeys.map(day => {
    const ofDay = ofWeek.filter(row => row.day === day);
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
    };
  });
  return {
    weekStart,
    milliseconds: sumTimes(ofWeek),
    days,
    categories: totalsBy({
      rows: ofWeek,
      keyOf: row => categoryOf(row.appId)
    }),
    apps: totalsBy({
      rows: ofWeek,
      keyOf: row => row.appId
    }),
    measuredDays: dayKeys.filter(day => day >= measured.from && day <= measured.to).length
  } satisfies WeekUsage;
}

/** Things that took time, the longest first */
export function longestFirst<Item extends UsageTotals>(items: readonly Item[]) {
  return items.toSorted((first, second) => second.milliseconds - first.milliseconds);
}

/** Time a day over the days that were measured */
export function dailyAverage({ week, milliseconds }: { week: WeekUsage; milliseconds: number }) {
  return milliseconds / Math.max(week.measuredDays, 1);
}
