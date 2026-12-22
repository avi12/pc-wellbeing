import type { FluentGlyphName } from "winui-svelte/components";

/** The icons the window draws, by what they stand for */
export const Glyph = {
  SEARCH: "Search",
  CLEAR: "Cancel",
  TAKE_BREAK: "Stopwatch",
  FOCUS_MODE: "QuietHours",
  WEEKLY_REPORT: "CalendarWeek",
  AUTOSTART: "PowerButton",
  AI_SUMMARIES: "Robot",
  WRITER: "Edit",
  DOWNLOAD: "Download",
  UPDATE: "Sync",
  REWRITE: "Refresh",
  OPEN_ELSEWHERE: "OpenInNewWindow",
  SCREEN_TIME: "Clock",
  AVERAGE: "Calendar",
  UNLOCKS: "Unlock",
  NOTIFICATIONS: "Ringer",
  STEP_BACK: "ChevronLeft",
  STEP_ON: "ChevronRight",
  ZOOM_OUT: "ChevronDown",
  CURRENT_PERIOD: "CalendarDay",
  CALENDAR: "Calendar",
  BUSIEST: "FavoriteStarFill"
} as const satisfies Record<string, FluentGlyphName>;

export type Glyph = (typeof Glyph)[keyof typeof Glyph];
