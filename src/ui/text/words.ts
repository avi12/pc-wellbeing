import { categoryLabel } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import { shortDuration } from "#src/core/duration.ts";
import type { IsoTime } from "#src/core/duration.ts";
import type { AppFigure, Report } from "#src/core/report/report.ts";
import { addDays, DAYS_PER_WEEK, plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { displayLocale } from "#src/ui/text/display-locale.svelte.ts";
import type { WeekChoice } from "#src/ui/view.ts";

const PERCENT = 100;
const REST_LABEL = "Other";

/** Whether the locale's clock runs from 0 to 23, as "08:00", rather than with AM and PM */
function isDayClock(locale: string) {
  const { hourCycle } = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions();
  return hourCycle === "h23" || hourCycle === "h24";
}

function formatsIn(locale: string) {
  return {
    day: new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric"
    }),
    weekday: new Intl.DateTimeFormat(locale, { weekday: "short" }),
    longDay: new Intl.DateTimeFormat(locale, {
      weekday: "long",
      month: "short",
      day: "numeric"
    }),
    clock: new Intl.DateTimeFormat(locale, { timeStyle: "short" }),
    shortDate: new Intl.DateTimeFormat(locale, { dateStyle: "short" }),
    month: new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric"
    }),
    dayOfMonth: new Intl.DateTimeFormat(locale, { day: "numeric" }),
    // "08:00" on a 24-hour clock, "8 AM" on a 12-hour one
    hour: new Intl.DateTimeFormat(
      locale,
      isDayClock(locale)
        ? {
            hour: "2-digit",
            minute: "2-digit"
          }
        : { hour: "numeric" }
    ),
    reportTime: new Intl.DateTimeFormat(locale, {
      weekday: "long",
      hour: "numeric",
      minute: "2-digit"
    })
  };
}

const formatsByLocale = new Map<string, ReturnType<typeof formatsIn>>();

/** The formats of the locale the window shows; reading it makes a label follow a change of locale */
function formats() {
  const locale = displayLocale.name;
  const known = formatsByLocale.get(locale);
  const isKnown = known !== undefined;
  if (isKnown) {
    return known;
  }

  const made = formatsIn(locale);
  formatsByLocale.set(locale, made);
  return made;
}

/** "Dec 6 – Dec 12", or "This week so far" */
export function weekLabel({ weekStart, isCurrent }: WeekChoice) {
  if (isCurrent) {
    return "This week so far";
  }

  const lastDay = addDays({
    dayKey: weekStart,
    count: DAYS_PER_WEEK - 1
  });
  return `${formats().day.format(plainDateOf(weekStart))} – ${formats().day.format(plainDateOf(lastDay))}`;
}

/** "Today", "Yesterday" or "Friday, Dec 18" */
export function dayLabel({ day, today }: { day: DayKey; today: DayKey }) {
  if (day === today) {
    return "Today";
  }

  const isYesterday =
    day ===
    addDays({
      dayKey: today,
      count: -1
    });
  if (isYesterday) {
    return "Yesterday";
  }

  return dateLabel(day);
}

/** "Friday, 18 Dec", in the window's locale */
export function dateLabel(day: DayKey) {
  return formats().longDay.format(plainDateOf(day));
}

/** "21/12/2026", as the region writes a date */
export function shortDateLabel(day: DayKey) {
  return formats().shortDate.format(plainDateOf(day));
}

/** "December 2026" */
export function monthLabel(monthStart: DayKey) {
  return formats().month.format(plainDateOf(monthStart));
}

/** "21", the day's number in its month */
export function dayOfMonthLabel(day: DayKey) {
  return formats().dayOfMonth.format(plainDateOf(day));
}

/** "6 AM", or "06:00" on a 24-hour clock */
export function hourLabel(hour: number) {
  return formats().hour.format(Temporal.PlainTime.from({ hour }));
}

/** "4:05 PM" */
export function clockLabel(isoTime: IsoTime) {
  return formats().clock.format(Temporal.Instant.from(isoTime));
}

/** "1 open", "3 opens" */
export function countLabel({ count, unit }: { count: number; unit: string }) {
  const isOne = count === 1;
  return `${count} ${unit}${isOne ? "" : "s"}`;
}

/** "Mon" */
export function weekdayLabel(dayKey: DayKey) {
  return formats().weekday.format(plainDateOf(dayKey));
}

/** "Monday 9:00 AM" */
export function reportTimeLabel(isoTime: IsoTime) {
  return formats().reportTime.format(Temporal.Instant.from(isoTime));
}

/** "12% more than the week before", or nothing when there is no week to compare with */
export function changeLabel(report: Report) {
  const share = report.changeShare;
  const hasWeekBefore = share !== null;
  if (!hasWeekBefore) {
    return "";
  }

  const percent = Math.round(Math.abs(share) * PERCENT);
  const isSame = percent === 0;
  if (isSame) {
    return "Same as the week before";
  }

  const isMore = share > 0;
  return `${percent}% ${isMore ? "more" : "less"} than the week before`;
}

/** The names of the chart's parts, with everything else last */
export function seriesLabels(report: Report) {
  return [...report.categories.map(({ category }) => categoryLabel(category)), REST_LABEL];
}

/** One day of the chart in words, for its tooltip and for screen readers */
export function dayDescription({ report, day }: { report: Report; day: Report["days"][number] }) {
  const labels = seriesLabels(report);
  const lines = [`${weekdayLabel(day.day)}: ${shortDuration(day.milliseconds)}`];
  for (const [iSeries, milliseconds] of day.parts.entries()) {
    const isUsed = milliseconds > 0;
    if (!isUsed) {
      continue;
    }

    lines.push(`${labels[iSeries] ?? REST_LABEL}: ${shortDuration(milliseconds)}`);
  }

  return lines.join("\n");
}

/** "You spent 9h 10m in Discord, 1h 5m more than the week before" */
export function appTimeSentence({ app, name }: { app: AppFigure; name: string }) {
  const { milliseconds, millisecondsBefore } = app;
  const spent = `You spent ${shortDuration(milliseconds)} in ${name}`;
  const hasChange = millisecondsBefore !== null && millisecondsBefore !== 0 && milliseconds !== millisecondsBefore;
  if (!hasChange) {
    return spent;
  }

  const difference = milliseconds - millisecondsBefore;
  const isMore = difference > 0;
  return `${spent}, ${shortDuration(Math.abs(difference))} ${isMore ? "more" : "less"} than the week before`;
}

/** "On average you open Discord 5 times a day" */
export function appOpensSentence({ opensPerDay, name }: { opensPerDay: number; name: string }) {
  const isOnce = opensPerDay === 1;
  return `On average you open ${name} ${isOnce ? "once" : `${opensPerDay} times`} a day`;
}

/** "Social and Gaming apps" */
export function focusLabel(categories: readonly Category[]) {
  return `${categories.map(categoryLabel).join(" and ")} apps`;
}

/** "You spent 2h 10m in Discord", for one day */
export function dayAppTimeSentence({ milliseconds, name }: { milliseconds: number; name: string }) {
  return `You spent ${shortDuration(milliseconds)} in ${name}`;
}

/** "You opened Discord 5 times", for one day */
export function dayAppOpensSentence({ opens, name }: { opens: number; name: string }) {
  const isOnce = opens === 1;
  return `You opened ${name} ${isOnce ? "once" : `${opens} times`}`;
}

/** "Monday, 21 Dec: 2h 10m", the name of a day's column on the week chart */
export function dayColumnName({ day, milliseconds }: { day: DayKey; milliseconds: number }) {
  return `${dateLabel(day)}: ${shortDuration(milliseconds)}`;
}
