import { FOCUS_CATEGORIES } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import { HOUR_MS, MINUTE_MS } from "#src/core/duration.ts";
import { changeShare } from "#src/core/insights/signals/change.ts";
import { topCategories } from "#src/core/insights/signals/ranking.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { dailyAverage, longestFirst, usageTotalsSchema } from "#src/core/usage/week-usage.ts";
import type { DayApp, WeekUsage } from "#src/core/usage/week-usage.ts";
import { DAYS_PER_WEEK } from "#src/core/usage/week.ts";
import type { z } from "#src/core/zod.ts";

const FOCUS_CATEGORY_COUNT = 2;
const MIN_FOCUS_CATEGORY_MS = 10 * MINUTE_MS;
const MIN_TOP_APP_MS = HOUR_MS;
const MIN_TOP_APP_OPENS = 20;
export const APPS_PER_CARD = 3;

const usageTotalsShape = usageTotalsSchema.unwrap();

/** An app on a card, with what it had the week before when that week was measured */
const appFigureSchema = usageTotalsShape
  .extend({
    appId: appIdSchema,
    millisecondsBefore: usageTotalsShape.shape.milliseconds.nullable()
  })
  .readonly();

export type AppFigure = z.infer<typeof appFigureSchema>;

/** The one or two categories the app cards look at, by how much people tend to want less of them */
function focusCategories(week: WeekUsage) {
  return FOCUS_CATEGORIES.filter(
    category => (week.categories.get(category)?.milliseconds ?? 0) >= MIN_FOCUS_CATEGORY_MS
  ).slice(0, FOCUS_CATEGORY_COUNT);
}

/** The numbers of one week's report. Every card reads these; nothing on screen is computed twice */
export function buildReport({
  week,
  before,
  categoryOf
}: {
  week: WeekUsage;
  before: WeekUsage | null;
  categoryOf(appId: AppId): Category;
}) {
  const charted = topCategories(week);
  const focus = focusCategories(week);

  /** The apps the cards look at: those of the focus categories */
  function isFocusApp([appId]: readonly [AppId, unknown]) {
    return focus.includes(categoryOf(appId));
  }

  const focusApps = [...week.apps].filter(isFocusApp).map(
    ([appId, totals]) =>
      ({
        appId,
        ...totals,
        millisecondsBefore: before === null ? null : (before.apps.get(appId)?.milliseconds ?? 0)
      }) satisfies AppFigure
  );
  const isWholeWeek = week.measuredDays === DAYS_PER_WEEK;

  return {
    weekStart: week.weekStart,
    milliseconds: week.milliseconds,
    average: dailyAverage({
      week,
      milliseconds: week.milliseconds
    }),
    changeShare:
      isWholeWeek && before !== null
        ? changeShare({
            now: week.milliseconds,
            before: before.milliseconds
          })
        : null,
    categories: charted.map(category => ({
      category,
      average: dailyAverage({
        week,
        milliseconds: week.categories.get(category)?.milliseconds ?? 0
      })
    })),
    days: week.days.map(({ day, weekday, milliseconds, categories, apps }) => {
      const times = charted.map(category => categories.get(category) ?? 0);
      return {
        day,
        weekday,
        milliseconds,
        /** In the order of `categories`, with everything else last */
        parts: [...times, milliseconds - times.reduce((total, time) => total + time, 0)],
        /** The day's apps of the focus categories, as on the app cards, the longest first */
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
    topByTime: longestFirst(focusApps.filter(app => app.milliseconds >= MIN_TOP_APP_MS)).slice(0, APPS_PER_CARD),
    topByOpens: focusApps
      .filter(app => app.opens >= MIN_TOP_APP_OPENS)
      .toSorted((first, second) => second.opens - first.opens)
      .slice(0, APPS_PER_CARD)
      .map(app => ({
        appId: app.appId,
        opensPerDay: Math.round(
          dailyAverage({
            week,
            milliseconds: app.opens
          })
        )
      }))
  };
}

export type Report = ReturnType<typeof buildReport>;
