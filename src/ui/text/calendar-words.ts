import { relativeTitle } from "#src/ui/text/dates.ts";

/** What the calendar calls the current day, month and year, on its legend and its cells, as Intl words them */
export const CURRENT_CELL_LABELS = {
  get day() {
    return relativeTitle({
      offset: 0,
      unit: "day"
    });
  },
  get month() {
    return relativeTitle({
      offset: 0,
      unit: "month"
    });
  },
  get year() {
    return relativeTitle({
      offset: 0,
      unit: "year"
    });
  }
};

/** The legend's word for the star on the busiest cell */
export const MOST_TIME_LABEL = "Most time";

/** The calendar button's name: what it does, then the day it shows */
export function pickDayLabel(shownDay: string) {
  return `Pick a day, now ${shownDay}`;
}

const SELECTED_LABEL = "Selected";
const MARK_SEPARATOR = ", ";

/** A cell's name for screen readers and its tooltip: its time, then the marks drawn on it, so none is told by look alone */
export function cellNameLabel({
  usage,
  currentLabel,
  isCurrent,
  isLongest,
  isSelected
}: {
  /** "Friday, Dec 18: 2h 5m" */
  usage: string;
  currentLabel: string;
  isCurrent: boolean;
  isLongest: boolean;
  isSelected: boolean;
}) {
  // A day already called "Today" needs no second "Today"
  const isCurrentUnsaid = isCurrent && !usage.startsWith(currentLabel);
  const marks = [usage];
  if (isCurrentUnsaid) {
    marks.push(currentLabel);
  }

  if (isLongest) {
    marks.push(MOST_TIME_LABEL);
  }

  if (isSelected) {
    marks.push(SELECTED_LABEL);
  }

  return marks.join(MARK_SEPARATOR);
}
