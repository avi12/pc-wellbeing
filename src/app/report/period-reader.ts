import type { UsageHistory } from "#src/app/usage/usage-history.ts";
import { Category } from "#src/core/categories/category.ts";
import type { Brief } from "#src/core/insights/prompt.ts";
import { findSignals } from "#src/core/insights/signals/signals.ts";
import { buildReport } from "#src/core/report/report.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { dailyAverage, summarizeUsage } from "#src/core/usage/span/period-usage.ts";
import { measuredDaysOf } from "#src/core/usage/span/period.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { shiftPeriod } from "#src/core/usage/span/span-tools.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { AppStore } from "#src/host/storage/app-store.ts";

/** Turns the usage history into a period's totals, signals and report, set against the period before it */
export function createPeriodReader({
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
  function read(period: Period) {
    const today = dayKeyOf(now());
    const categories = new Map(apps.all().map(app => [app.id, app.category]));
    const measured = {
      from: history.firstDay() ?? today,
      to: today
    };

    function categoryOf(appId: AppId) {
      return categories.get(appId) ?? Category.UNKNOWN;
    }

    // Only measured days are read: the others hold nothing, and reading them would push kept days out
    function usageOf(shown: Period) {
      const days = measuredDaysOf({
        period: shown,
        measured
      });
      return summarizeUsage({
        period: shown,
        rows: days === null ? [] : history.between(days),
        categoryOf,
        measured
      });
    }

    const before = shiftPeriod({
      period,
      count: -1,
      rules
    });
    const isBeforeMeasured = measured.from <= before.first;
    return {
      categoryOf,
      usage: usageOf(period),
      before: isBeforeMeasured ? usageOf(before) : null
    };
  }

  return {
    /** The period's screen time, in all and a day over its measured days */
    screenTime(period: Period) {
      const { usage } = read(period);
      return {
        milliseconds: usage.milliseconds,
        average: dailyAverage({
          usage,
          milliseconds: usage.milliseconds
        })
      };
    },
    report(period: Period) {
      return buildReport({
        ...read(period),
        rules
      });
    },
    brief(period: Period) {
      const { usage, before } = read(period);
      const isOver = period.last < dayKeyOf(now());
      return {
        span: period.span,
        isOver,
        signals: findSignals({
          usage,
          // Half a day always comes short of a whole one: nothing to tell
          before: isOver ? before : null,
          rules
        })
      } satisfies Brief;
    }
  };
}

export type PeriodReader = ReturnType<typeof createPeriodReader>;
