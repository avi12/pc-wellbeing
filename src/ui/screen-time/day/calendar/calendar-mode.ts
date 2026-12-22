/** What the calendar shows: a month's days, a year's months, or a block of years */
export const CalendarMode = {
  DAYS: "days",
  MONTHS: "months",
  YEARS: "years"
} as const;

export type CalendarMode = (typeof CalendarMode)[keyof typeof CalendarMode];

/** The calendar's controls, by automation id */
export const CalendarId = {
  PICK_DAY: "pick-day",
  PREVIOUS: "calendar-previous",
  TITLE: "calendar-title",
  NEXT: "calendar-next"
} as const;

/** The prefixes of the calendar's cells, each followed by its day or place */
export const CalendarIdPrefix = {
  DAY: "calendar-day",
  MONTH: "calendar-month",
  YEAR: "calendar-year"
} as const;

/** How big a heat cell is: a day of a month, or a month or a year in a picker; the sizes live in HeatCell's style */
export const CellSize = {
  DAY: "day",
  PICK: "pick"
} as const;

export type CellSize = (typeof CellSize)[keyof typeof CellSize];

/** Which way new content slides in: from the side stepped to, or not at all when the mode changes */
export const Slide = {
  FROM_LEFT: "fromLeft",
  FROM_RIGHT: "fromRight",
  NONE: "none"
} as const;

export type Slide = (typeof Slide)[keyof typeof Slide];

/** One cell of the calendar, a day, month or year, as it is drawn */
export interface CalendarCell {
  readonly key: string;
  readonly label: string;
  /** Its date and time, for its tooltip and screen readers */
  readonly summary: string;
  readonly level: number;
  readonly isHighHeat: boolean;
  readonly isCurrent: boolean;
  readonly isSelected: boolean;
  readonly isLongest: boolean;
  readonly isEnabled: boolean;
  onpick(): void;
}
