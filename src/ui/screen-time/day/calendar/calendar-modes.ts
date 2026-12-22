import { addMonths, MONTHS_PER_YEAR, monthStartOf } from "#src/core/usage/calendar/month.ts";
import { YEARS_PER_BLOCK } from "#src/core/usage/span/spans.ts";
import { plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { CURRENT_CELL_LABELS } from "#src/ui/text/calendar-words.ts";
import { monthLabel, yearNumberLabel } from "#src/ui/text/dates.ts";
import type { ViewState } from "#src/ui/view.ts";

import { CalendarMode } from "./calendar-mode.ts";

/** What the calendar is showing, which each mode reads its view from */
export interface CalendarShown {
  month: ViewState["month"];
  picker: ViewState["yearPicker"];
  firstDay: DayKey;
  today: DayKey;
}

/** The header of a view: its title, the zoom out and step buttons, and whether each step can be taken */
interface CalendarSteps {
  title: string;
  zoomLabel: string | null;
  previousLabel: string;
  nextLabel: string;
  canGoBack: boolean;
  canGoOn: boolean;
}

/** Everything that tells one calendar mode from another */
interface CalendarModeDetails {
  /** The mode its title zooms out to; null when it is the widest */
  readonly zoomOut: CalendarMode | null;
  /** The mode picking one of its cells zooms in to; null when a pick picks a day */
  readonly zoomIn: CalendarMode | null;
  /** What the legend calls the cell that holds today */
  readonly currentLabel: string;
  /** Whether it names the day with the most time under the legend */
  readonly hasBusiest: boolean;
  /** Tells its views apart, so each new one slides in */
  key(shown: CalendarShown): string;
  steps(shown: CalendarShown): CalendarSteps;
  /** The most time any cell holds, which the heat is measured against */
  longest(shown: CalendarShown): number;
  /** The month to show `count` steps on; a negative count goes back */
  stepTo(source: { shown: CalendarShown; count: number }): DayKey;
}

function blockLabel(blockStart: number) {
  return `${yearNumberLabel(blockStart)} – ${yearNumberLabel(blockStart + YEARS_PER_BLOCK - 1)}`;
}

function stepMonth({ shown, count }: { shown: CalendarShown; count: number }) {
  return addMonths({
    monthStart: shown.month.start,
    count
  });
}

function yearOf(day: DayKey) {
  return plainDateOf(day).year;
}

/** Zooming out is offered only when the wider view has more than one month or year to pick */
function zoomLabelOf({ label, hasChoice }: { label: string; hasChoice: boolean }) {
  return hasChoice ? label : null;
}

/** The pickers show the year of the calendar's month, so another year is another month: the same one, or the last one there is */
export function monthOfYear({ shown, year }: { shown: CalendarShown; year: number }) {
  const sameMonth = stepMonth({
    shown,
    count: (year - shown.picker.year) * MONTHS_PER_YEAR
  });
  const thisMonth = monthStartOf(shown.today);
  const isAhead = sameMonth > thisMonth;
  return isAhead ? thisMonth : sameMonth;
}

/** Every mode: a new one is an entry here and its grid in the calendar */
export const CALENDAR_MODES = {
  [CalendarMode.DAYS]: {
    zoomOut: CalendarMode.MONTHS,
    zoomIn: null,
    currentLabel: CURRENT_CELL_LABELS.day,
    hasBusiest: true,
    key: ({ month }) => month.start,
    steps: shown => ({
      title: monthLabel(shown.month.start),
      zoomLabel: zoomLabelOf({
        label: yearNumberLabel(yearOf(shown.month.start)),
        hasChoice: monthStartOf(shown.firstDay) < monthStartOf(shown.today)
      }),
      previousLabel: monthLabel(
        stepMonth({
          shown,
          count: -1
        })
      ),
      nextLabel: monthLabel(
        stepMonth({
          shown,
          count: 1
        })
      ),
      canGoBack: shown.month.start > monthStartOf(shown.firstDay),
      canGoOn: shown.month.start < monthStartOf(shown.today)
    }),
    longest: ({ month }) => month.days.find(({ day }) => day === month.busiest)?.milliseconds ?? 0,
    stepTo: stepMonth
  },
  [CalendarMode.MONTHS]: {
    zoomOut: CalendarMode.YEARS,
    zoomIn: CalendarMode.DAYS,
    currentLabel: CURRENT_CELL_LABELS.month,
    hasBusiest: false,
    key: ({ picker }) => String(picker.year),
    steps: ({ picker, firstDay, today }) => ({
      title: yearNumberLabel(picker.year),
      zoomLabel: zoomLabelOf({
        label: blockLabel(picker.blockStart),
        hasChoice: yearOf(firstDay) < yearOf(today)
      }),
      previousLabel: yearNumberLabel(picker.year - 1),
      nextLabel: yearNumberLabel(picker.year + 1),
      canGoBack: picker.year > yearOf(firstDay),
      canGoOn: picker.year < yearOf(today)
    }),
    longest: ({ picker }) => Math.max(0, ...picker.months),
    stepTo: ({ shown, count }) =>
      monthOfYear({
        shown,
        year: shown.picker.year + count
      })
  },
  [CalendarMode.YEARS]: {
    zoomOut: null,
    zoomIn: CalendarMode.MONTHS,
    currentLabel: CURRENT_CELL_LABELS.year,
    hasBusiest: false,
    key: ({ picker }) => String(picker.blockStart),
    steps: ({ picker, firstDay, today }) => ({
      title: blockLabel(picker.blockStart),
      zoomLabel: null,
      previousLabel: blockLabel(picker.blockStart - YEARS_PER_BLOCK),
      nextLabel: blockLabel(picker.blockStart + YEARS_PER_BLOCK),
      canGoBack: picker.blockStart > yearOf(firstDay),
      canGoOn: picker.blockStart + YEARS_PER_BLOCK <= yearOf(today)
    }),
    longest: ({ picker }) => Math.max(0, ...picker.years),
    stepTo: ({ shown, count }) =>
      monthOfYear({
        shown,
        year: shown.picker.year + count * YEARS_PER_BLOCK
      })
  }
} as const satisfies Record<CalendarMode, CalendarModeDetails>;
