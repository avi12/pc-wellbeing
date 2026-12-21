import type { Category } from "#src/core/categories/category.ts";
import type { Weekday } from "#src/core/usage/week.ts";

import type { Direction } from "./change.ts";

/** The kinds of noteworthy fact a week can have */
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

export type SignalKind = (typeof SignalKind)[keyof typeof SignalKind];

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
  readonly average: number;
}

interface ScreenTimeSteady {
  readonly average: number;
}

interface CategoryTimeChange extends Change {
  readonly category: Category;
  readonly average: number;
  /** Place among this week's top categories; null outside them */
  readonly rank: number | null;
}

interface CategoryOpensChange {
  readonly category: Category;
  readonly direction: Direction;
  readonly delta: number;
  readonly share: number;
  readonly opens: number;
  readonly rank: number | null;
}

interface DailyOutlier extends DrivenChange {
  readonly weekday: Weekday;
  readonly milliseconds: number;
}

interface RisingStreak {
  readonly firstWeekday: Weekday;
  readonly lastWeekday: Weekday;
  readonly dayCount: number;
  readonly share: number;
}

interface TopCategories {
  readonly categories: readonly {
    readonly category: Category;
    readonly share: number;
    readonly average: number;
  }[];
}

/** What each kind of signal carries beside its kind */
interface SignalFields {
  [SignalKind.SCREEN_TIME_CHANGE]: ScreenTimeChange;
  [SignalKind.SCREEN_TIME_STEADY]: ScreenTimeSteady;
  [SignalKind.START_VERSUS_END]: DrivenChange;
  [SignalKind.CATEGORY_TIME_CHANGE]: CategoryTimeChange;
  [SignalKind.CATEGORY_OPENS_CHANGE]: CategoryOpensChange;
  [SignalKind.WEEKEND_VERSUS_WEEKDAYS]: DrivenChange;
  [SignalKind.DAILY_OUTLIER]: DailyOutlier;
  [SignalKind.RISING_STREAK]: RisingStreak;
  [SignalKind.TOP_CATEGORIES]: TopCategories;
}

/** One noteworthy fact of a week; `Signal<Kind>` is one kind of it */
export type Signal<Kind extends SignalKind = SignalKind> = {
  [Each in Kind]: { readonly kind: Each } & SignalFields[Each];
}[Kind];
