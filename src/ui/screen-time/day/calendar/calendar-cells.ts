import { heatOf } from "#src/core/usage/calendar/heat.ts";
import { addMonths, monthStartOf } from "#src/core/usage/calendar/month.ts";
import { dayKeyOf, plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { CalendarCell } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
import { usageLabel } from "#src/ui/text/amounts.ts";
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
  onpick(): void;
}) {
  const isUsed = amount > 0;
  return {
    key,
    label,
    summary: isFuture
      ? name
      : usageLabel({
          name,
          milliseconds: amount
        }),
    ...heatOf({
      amount,
      longest
    }),
    isCurrent,
    isSelected,
    isLongest: isUsed && amount === longest,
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
  const january = dayKeyOf(
    Temporal.PlainDate.from({
      year: picker.year,
      month: 1,
      day: 1
    })
  );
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
      onpick: () => onpick(year)
    });
  });
}
