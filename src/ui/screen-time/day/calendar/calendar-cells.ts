import { heatOf } from "#src/core/usage/calendar/heat.ts";
import { addMonths, monthStartOf, yearStartOf } from "#src/core/usage/calendar/month.ts";
import { plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { CalendarCell } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
import { usageLabel } from "#src/ui/text/amounts.ts";
import { cellNameLabel, CURRENT_CELL_LABELS } from "#src/ui/text/calendar-words.ts";
import { dateLabel, dayOfMonthLabel, monthLabel, shortMonthLabel, yearNumberLabel } from "#src/ui/text/dates.ts";
import type { ViewState } from "#src/ui/view.ts";

type MonthView = ViewState["month"];
type YearPicker = ViewState["yearPicker"];

/** A cell from its time beside the longest one on screen; a cell with no time, or still to come, cannot be picked */
function cellOf({
  key,
  label,
  name,
  amount,
  longest,
  isFuture,
  isCurrent,
  isSelected,
  currentLabel,
  onpick
}: {
  key: string;
  label: string;
  /** Its date, as the tooltip starts */
  name: string;
  amount: number;
  longest: number;
  isFuture: boolean;
  isCurrent: boolean;
  isSelected: boolean;
  /** What the current cell is called: "Today", "This month" */
  currentLabel: string;
  onpick(): void;
}) {
  const isUsed = amount > 0;
  const isLongest = isUsed && amount === longest;
  return {
    key,
    label,
    summary: cellNameLabel({
      usage: isFuture
        ? name
        : usageLabel({
            name,
            milliseconds: amount
          }),
      currentLabel,
      isCurrent,
      isLongest,
      isSelected
    }),
    ...heatOf({
      amount,
      longest
    }),
    isCurrent,
    isSelected,
    isLongest,
    isEnabled: isUsed && !isFuture,
    onpick
  } satisfies CalendarCell;
}

function longestOf(amounts: readonly number[]) {
  return Math.max(0, ...amounts);
}

/** The cells of a month's own days, by day */
export function dayCellsOf({
  month,
  selected,
  today,
  onpick
}: {
  month: MonthView;
  selected: DayKey;
  today: DayKey;
  onpick(day: DayKey): void;
}) {
  const ownDays = month.days.filter(({ day }) => monthStartOf(day) === month.start);
  const longest = longestOf(ownDays.map(({ milliseconds }) => milliseconds));
  return new Map(
    ownDays.map(({ day, milliseconds }) => [
      day,
      cellOf({
        key: day,
        label: dayOfMonthLabel(day),
        name: dateLabel(day),
        amount: milliseconds,
        longest,
        isFuture: day > today,
        isCurrent: day === today,
        isSelected: day === selected,
        currentLabel: CURRENT_CELL_LABELS.day,
        onpick: () => onpick(day)
      })
    ])
  );
}

/** The twelve months of the picker's year */
export function monthCellsOf({
  picker,
  shownMonth,
  today,
  onpick
}: {
  picker: YearPicker;
  shownMonth: DayKey;
  today: DayKey;
  onpick(monthStart: DayKey): void;
}) {
  const longest = longestOf(picker.months);
  const january = yearStartOf(picker.year);
  const thisMonth = monthStartOf(today);
  return picker.months.map((amount, iMonth) => {
    const monthStart = addMonths({
      monthStart: january,
      count: iMonth
    });
    return cellOf({
      key: monthStart,
      label: shortMonthLabel(monthStart),
      name: monthLabel(monthStart),
      amount,
      longest,
      isFuture: monthStart > thisMonth,
      isCurrent: monthStart === thisMonth,
      isSelected: monthStart === shownMonth,
      currentLabel: CURRENT_CELL_LABELS.month,
      onpick: () => onpick(monthStart)
    });
  });
}

/** The twelve years of the picker's block */
export function yearCellsOf({
  picker,
  shownMonth,
  today,
  onpick
}: {
  picker: YearPicker;
  shownMonth: DayKey;
  today: DayKey;
  onpick(year: number): void;
}) {
  const longest = longestOf(picker.years);
  const thisYear = plainDateOf(today).year;
  return picker.years.map((amount, iYear) => {
    const year = picker.blockStart + iYear;
    const label = yearNumberLabel(year);
    return cellOf({
      key: String(year),
      label,
      name: label,
      amount,
      longest,
      isFuture: year > thisYear,
      isCurrent: year === thisYear,
      isSelected: year === plainDateOf(shownMonth).year,
      currentLabel: CURRENT_CELL_LABELS.year,
      onpick: () => onpick(year)
    });
  });
}
