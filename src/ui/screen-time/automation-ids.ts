/** The screen time page's controls, by automation id */
export const ScreenTimeId = {
  SPAN: "span",
  PERIOD: "period",
  PREVIOUS_PERIOD: "previous-period",
  CURRENT_PERIOD: "current-period",
  NEXT_PERIOD: "next-period",
  PERIOD_APP_SEARCH: "period-app-search",
  NO_PERIOD_APPS: "no-period-apps",
  CLEAR_BAR: "clear-bar",
  SUMMARY: "summary",
  HEADLINE: "headline",
  SUMMARY_TEXT: "summary-text",
  REWRITE: "rewrite",
  CANCEL_SUMMARY: "cancel-summary",
  INSTALL_MODEL: "install-model",
  OPEN_AI_SETTINGS: "open-ai-settings",
  SUGGESTION: "suggestion"
} as const;

/** The page's figures, by automation id; each one's change line adds `CHANGE_SUFFIX` */
export const FigureId = {
  SCREEN_TIME: "screen-time",
  AVERAGE: "average",
  UNLOCKS: "unlocks",
  NOTIFICATIONS: "notifications"
} as const;

/** What a figure's change line adds to the figure's id */
export const CHANGE_SUFFIX = "change";

/** The prefixes of the page's alike controls, each followed by its key */
export const ScreenTimeIdPrefix = {
  SPAN: "span",
  WEEK_DAY: "day",
  HOUR: "hour",
  OPEN_APP: "open-app"
} as const;
