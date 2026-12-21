/** The apps page's controls, by automation id */
export const AppsId = {
  TAKE_BREAK: "take-break",
  FOCUS: "focus",
  APP_SEARCH: "app-search",
  NO_APPS: "no-apps"
} as const;

/** The prefixes of an app row's controls, each followed by the app's id */
export const AppRowIdPrefix = {
  CATEGORY: "category",
  LIMIT: "limit",
  FOCUS: "focus",
  REMIND: "remind"
} as const;
