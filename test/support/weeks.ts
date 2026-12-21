import { categorySchema } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import { HOUR_MS } from "#src/core/duration.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { summarizeWeek } from "#src/core/usage/week-usage.ts";
import { addDays, dayKeySchema, daysOfWeek, weekRulesSchema } from "#src/core/usage/week.ts";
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

/** A week from hours a day per category, such as `{ gaming: [1, 1, 1, 1, 1, 4, 4] }` */
export function weekOf({
  hours,
  opens = {},
  weekStart = WEEK_START,
  measured = EVER
}: {
  hours: Partial<Record<Category, readonly number[]>>;
  opens?: Partial<Record<Category, number>>;
  weekStart?: DayKey;
  measured?: {
    from: DayKey;
    to: DayKey;
  };
}) {
  const rows = Object.entries(hours).flatMap(([category, perDay]) =>
    daysOfWeek(weekStart).map((day, i) => ({
      day,
      appId: appIdSchema.parse(category),
      milliseconds: (perDay[i] ?? 0) * HOUR_MS,
      opens: i === 0 ? (opens[categorySchema.parse(category)] ?? 0) : 0
    }))
  );
  return summarizeWeek({
    weekStart,
    rows,
    categoryOf,
    measured
  });
}

export const LAST_WEEK_START = addDays({
  dayKey: WEEK_START,
  count: -7
});
