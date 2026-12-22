import { FOCUS_CATEGORIES } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import { HOUR_MS, MINUTE_MS, sumOf } from "#src/core/duration.ts";
import { topCategories } from "#src/core/insights/signals/ranking.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { dailyAverage } from "#src/core/usage/span/period-usage.ts";
import type { DayUsage, PeriodUsage } from "#src/core/usage/span/period-usage.ts";
import { isInPeriod } from "#src/core/usage/span/period.ts";
import { barsOf } from "#src/core/usage/span/span-tools.ts";
import { longestFirst, usageTotalsSchema } from "#src/core/usage/week-usage.ts";
import type { DayApp, UsageTotals } from "#src/core/usage/week-usage.ts";
import { DAYS_PER_WEEK } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { z } from "#src/core/zod.ts";

// The bars below are Android's, set for a week, and read as a day's share of it so they fit a period of any span
const FOCUS_CATEGORY_COUNT = 2;
const MIN_FOCUS_CATEGORY_DAILY_MS = (10 * MINUTE_MS) / DAYS_PER_WEEK;
const MIN_TOP_APP_DAILY_MS = HOUR_MS / DAYS_PER_WEEK;
const MIN_TOP_APP_DAILY_OPENS = 20 / DAYS_PER_WEEK;
/** Apps a report card names at most */
export const APPS_PER_CARD = 3;

const usageTotalsShape = usageTotalsSchema.unwrap();

/** An app on a card, with what it had the period before when that period was measured */
const appFigureSchema = usageTotalsShape
  .extend({
    appId: appIdSchema,
    millisecondsBefore: usageTotalsShape.shape.milliseconds.nullable()
  })
  .readonly();

export type AppFigure = z.infer<typeof appFigureSchema>;

/** The one or two categories the app cards look at, by how much people tend to want less of them */
function focusCategories(usage: PeriodUsage) {
  return FOCUS_CATEGORIES.filter(
    category =>
      dailyAverage({
        usage,
        milliseconds: usage.categories.get(category)?.milliseconds ?? 0
      }) >= MIN_FOCUS_CATEGORY_DAILY_MS
  ).slice(0, FOCUS_CATEGORY_COUNT);
}

/** Some days added up: their time, by category and by app */
function totalsOfDays(days: readonly DayUsage[]) {
  const categories = new Map<Category, number>();
  const apps = new Map<AppId, UsageTotals>();
  for (const day of days) {
    for (const [category, milliseconds] of day.categories) {
      categories.set(category, (categories.get(category) ?? 0) + milliseconds);
    }
    for (const [appId, totals] of day.apps) {
      const sum = apps.get(appId);
      apps.set(appId, {
        milliseconds: (sum?.milliseconds ?? 0) + totals.milliseconds,
        opens: (sum?.opens ?? 0) + totals.opens
      });
    }
  }
  return {
    milliseconds: sumOf(days.map(({ milliseconds }) => milliseconds)),
    categories,
    apps
  };
}

/** The numbers of one period's report, of any span. Every card reads these; nothing on screen is computed twice */
export function buildReport({
  usage,
  before,
  categoryOf,
  rules
}: {
  usage: PeriodUsage;
  before: PeriodUsage | null;
  categoryOf(appId: AppId): Category;
  rules: WeekRules;
}) {
  const charted = topCategories(usage);
  const focus = focusCategories(usage);

  /** The apps the cards look at: those of the focus categories */
  function isFocusApp([appId]: readonly [AppId, unknown]) {
    return focus.includes(categoryOf(appId));
  }

  const focusApps = [...usage.apps].filter(isFocusApp).map(
    ([appId, totals]) =>
      ({
        appId,
        ...totals,
        millisecondsBefore: before === null ? null : (before.apps.get(appId)?.milliseconds ?? 0)
      }) satisfies AppFigure
  );

  function averageOf(amount: number) {
    return dailyAverage({
      usage,
      milliseconds: amount
    });
  }

  return {
    period: usage.period,
    milliseconds: usage.milliseconds,
    categories: charted.map(category => ({
      category,
      average: averageOf(usage.categories.get(category)?.milliseconds ?? 0)
    })),
    /** The period's chart bars, each split by category and with its own apps to narrow the cards to */
    bars: barsOf({
      period: usage.period,
      rules
    }).map(bar => {
      const { milliseconds, categories, apps } = totalsOfDays(
        usage.days.filter(({ day }) =>
          isInPeriod({
            period: bar,
            day
          })
        )
      );
      const times = charted.map(category => categories.get(category) ?? 0);
      return {
        span: bar.span,
        first: bar.first,
        last: bar.last,
        milliseconds,
        /** In the order of `categories`, with everything else last */
        parts: [...times, milliseconds - sumOf(times)],
        /** The bar's apps of the focus categories, as on the app cards, the longest first */
        apps: longestFirst(
          [...apps].filter(isFocusApp).map(
            ([appId, { milliseconds: time, opens }]) =>
              ({
                appId,
                milliseconds: time,
                opens
              }) satisfies DayApp
          )
        )
      };
    }),
    focus,
    topByTime: longestFirst(focusApps.filter(app => averageOf(app.milliseconds) >= MIN_TOP_APP_DAILY_MS)).slice(
      0,
      APPS_PER_CARD
    ),
    topByOpens: focusApps
      .filter(app => averageOf(app.opens) >= MIN_TOP_APP_DAILY_OPENS)
      .toSorted((first, second) => second.opens - first.opens)
      .slice(0, APPS_PER_CARD)
      .map(app => ({
        appId: app.appId,
        opensPerDay: Math.round(averageOf(app.opens))
      }))
  };
}

export type Report = ReturnType<typeof buildReport>;
