import { categorySchema } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import { HOUR_MS } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { summarizeUsage } from "#src/core/usage/span/period-usage.ts";
import { daysOfPeriod } from "#src/core/usage/span/period.ts";
import { periodOf } from "#src/core/usage/span/span-tools.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { addDays, dayKeySchema, weekRulesSchema } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";

/** A Monday */
export const WEEK_START = dayKeySchema.parse("2026-12-07");

export const MONDAY_WEEK = weekRulesSchema.parse({
  firstDay: 1,
  weekendDays: [6, 0]
});

const EVER = {
  from: dayKeySchema.parse("2000-01-01"),
  to: dayKeySchema.parse("2100-01-01")
};

/** Categories of the fake apps are the ids themselves: "gaming" is a gaming app */
export function categoryOf(appId: AppId) {
  return categorySchema.parse(appId);
}

/** Hours of a category: one number for every day, or one for each day in order */
type Hours = number | readonly number[];

function hoursOn({ hours, i }: { hours: Hours; i: number }) {
  return typeof hours === "number" ? hours : (hours[i] ?? 0);
}

/** A period of any span from hours a day per category, such as `{ gaming: [1, 1, 1, 1, 1, 4, 4] }`; opens fall on its first day */
export function usageOf({
  span,
  day,
  hours,
  opens = {},
  measured = EVER
}: {
  span: Span;
  day: DayKey;
  hours: Partial<Record<Category, Hours>>;
  opens?: Partial<Record<Category, number>>;
  measured?: {
    from: DayKey;
    to: DayKey;
  };
}) {
  const period = periodOf({
    span,
    day,
    rules: MONDAY_WEEK
  });
  const rows = Object.entries(hours).flatMap(([category, perDay]) =>
    daysOfPeriod(period).map((date, i) => ({
      day: date,
      appId: appIdSchema.parse(category),
      milliseconds:
        hoursOn({
          hours: perDay,
          i
        }) * HOUR_MS,
      opens: i === 0 ? (opens[categorySchema.parse(category)] ?? 0) : 0
    }))
  );
  return summarizeUsage({
    period,
    rows,
    categoryOf,
    measured
  });
}

/** A week from hours a day per category */
export function weekOf({
  weekStart = WEEK_START,
  ...rest
}: Omit<Parameters<typeof usageOf>[0], "span" | "day"> & { weekStart?: DayKey }) {
  return usageOf({
    span: Span.WEEK,
    day: weekStart,
    ...rest
  });
}

export const LAST_WEEK_START = addDays({
  dayKey: WEEK_START,
  count: -7
});
