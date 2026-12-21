import { MINUTE_MS } from "#src/core/duration.ts";

// The bars a change has to clear before it is worth a sentence. The values are
// the defaults of Android's Digital Wellbeing 1.51, read from its APK

/** Daily difference below which no change in time counts */
export const MIN_DAILY_CHANGE_MS = 20 * MINUTE_MS;

export const SCREEN_TIME_CHANGE = 0.1;
export const START_VERSUS_END_CHANGE = 0.2;
export const CATEGORY_TIME_CHANGE = 0.2;
export const CATEGORY_OPENS_CHANGE = 0.2;
export const MIN_OPENS_CHANGE = 5;
export const WEEKEND_CHANGE = 0.5;

/** How far a day is from the average to be a spike or a dip */
export const OUTLIER_FROM_AVERAGE = 0.2;
/** How far that day is from each day beside it */
export const OUTLIER_FROM_NEIGHBOURS = 0.3;

/** The rise of each step of a rising streak */
export const STREAK_STEP = 0.1;
/** The one dip a streak survives */
export const STREAK_MAX_DIP = 0.2;
/** Days of a streak after its first */
export const STREAK_MIN_STEPS = 3;
/** The whole rise of a streak */
export const STREAK_TOTAL = 0.3;

/** Share of a change one category must explain to be named as its reason */
export const DRIVER_SHARE = 0.5;

/** The plain list of top categories is added only to a week with at most this many signals */
export const MAX_SIGNALS_FOR_TOP_LIST = 2;

export const TOP_CATEGORY_COUNT = 3;
export const MIN_TOP_CATEGORY_MS = MINUTE_MS;
