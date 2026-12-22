import type { UsageHistory } from "#src/app/usage/usage-history.ts";
import { Category } from "#src/core/categories/category.ts";
import { findSignals } from "#src/core/insights/signals/signals.ts";
import { buildReport } from "#src/core/report/report.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { summarizeWeek } from "#src/core/usage/week-usage.ts";
import { dayKeyOf, daysOfWeek, previousWeek } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { AppStore } from "#src/host/storage/app-store.ts";

/** Turns the usage history into a week's totals, signals and report */
export function createWeekReader({
  history,
  apps,
  rules,
  now
}: {
  history: UsageHistory;
  apps: AppStore;
  rules: WeekRules;
  now(): Temporal.ZonedDateTime;
}) {
  function read(weekStart: DayKey) {
    const today = dayKeyOf(now());
    const categories = new Map(apps.all().map(app => [app.id, app.category]));
    const measuredFrom = history.firstDay() ?? today;

    function categoryOf(appId: AppId) {
      return categories.get(appId) ?? Category.UNKNOWN;
    }

    function totalsOf(start: DayKey) {
      const days = daysOfWeek(start);
      return summarizeWeek({
        weekStart: start,
        rows: history.between({
          from: start,
          to: days.at(-1) ?? start
        }),
        categoryOf,
        measured: {
          from: measuredFrom,
          to: today
        }
      });
    }

    const weekBefore = previousWeek(weekStart);
    return {
      categoryOf,
      week: totalsOf(weekStart),
      before: measuredFrom <= weekBefore ? totalsOf(weekBefore) : null
    };
  }

  return {
    milliseconds(weekStart: DayKey) {
      return read(weekStart).week.milliseconds;
    },
    report(weekStart: DayKey) {
      return buildReport(read(weekStart));
    },
    signals(weekStart: DayKey) {
      const { week, before } = read(weekStart);
      return findSignals({
        week,
        before,
        rules
      });
    }
  };
}

export type WeekReader = ReturnType<typeof createWeekReader>;
