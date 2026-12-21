import type { Category } from "#src/core/categories/category.ts";
import type { Weekday } from "#src/core/usage/week.ts";

import type { Direction } from "./change.ts";

export const SignalKind = {
  SCREEN_TIME_CHANGE: "screenTimeChange",
  SCREEN_TIME_STEADY: "screenTimeSteady",
  START_VERSUS_END: "startVersusEnd",
  CATEGORY_TIME_CHANGE: "categoryTimeChange",
  CATEGORY_OPENS_CHANGE: "categoryOpensChange",
  WEEKEND_VERSUS_WEEKDAYS: "weekendVersusWeekdays",
  DAILY_OUTLIER: "dailyOutlier",
  RISING_STREAK: "risingStreak",
  TOP_CATEGORIES: "topCategories"
} as const;

/** The category behind most of a change */
export interface Driver {
  readonly category: Category;
  readonly dailyDelta: number;
  /** Null when the category had no time before */
  readonly share: number | null;
}

interface Change {
  readonly direction: Direction;
  /** Daily difference in milliseconds, never negative */
  readonly dailyDelta: number;
  /** Change as a share, signed; infinite when there was nothing before */
  readonly share: number;
}

interface DrivenChange extends Change {
  readonly driver: Driver | null;
}

interface ScreenTimeChange extends DrivenChange {
  readonly kind: typeof SignalKind.SCREEN_TIME_CHANGE;
  readonly average: number;
}

interface ScreenTimeSteady {
  readonly kind: typeof SignalKind.SCREEN_TIME_STEADY;
  readonly average: number;
}

interface StartVersusEnd extends DrivenChange {
  readonly kind: typeof SignalKind.START_VERSUS_END;
}

interface CategoryTimeChange extends Change {
  readonly kind: typeof SignalKind.CATEGORY_TIME_CHANGE;
  readonly category: Category;
  readonly average: number;
  /** Place among this week's top categories; null outside them */
  readonly rank: number | null;
}

interface CategoryOpensChange {
  readonly kind: typeof SignalKind.CATEGORY_OPENS_CHANGE;
  readonly category: Category;
  readonly direction: Direction;
  readonly delta: number;
  readonly share: number;
  readonly opens: number;
  readonly rank: number | null;
}

interface WeekendVersusWeekdays extends DrivenChange {
  readonly kind: typeof SignalKind.WEEKEND_VERSUS_WEEKDAYS;
}

interface DailyOutlier extends DrivenChange {
  readonly kind: typeof SignalKind.DAILY_OUTLIER;
  readonly weekday: Weekday;
  readonly milliseconds: number;
}

interface RisingStreak {
  readonly kind: typeof SignalKind.RISING_STREAK;
  readonly firstWeekday: Weekday;
  readonly lastWeekday: Weekday;
  readonly dayCount: number;
  readonly share: number;
}

interface TopCategories {
  readonly kind: typeof SignalKind.TOP_CATEGORIES;
  readonly categories: readonly {
    readonly category: Category;
    readonly share: number;
    readonly average: number;
  }[];
}

/** One noteworthy fact of a week */
export type Signal =
  | ScreenTimeChange
  | ScreenTimeSteady
  | StartVersusEnd
  | CategoryTimeChange
  | CategoryOpensChange
  | WeekendVersusWeekdays
  | DailyOutlier
  | RisingStreak
  | TopCategories;
