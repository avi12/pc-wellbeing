import { z } from "#src/core/zod.ts";

export const DAYS_PER_WEEK = 7;

/** A local calendar day, `YYYY-MM-DD`: the key every stored day and week has */
export const dayKeySchema = z.iso.date().brand("DayKey");
export type DayKey = z.infer<typeof dayKeySchema>;

/** A day of the week, 0 for Sunday to 6 for Saturday */
export const weekdaySchema = z
  .number()
  .int()
  .min(0)
  .max(DAYS_PER_WEEK - 1)
  .brand("Weekday");
export type Weekday = z.infer<typeof weekdaySchema>;

/** When a week starts and which of its days are the weekend */
export const weekRulesSchema = z
  .object({
    firstDay: weekdaySchema,
    weekendDays: z.array(weekdaySchema).readonly()
  })
  .readonly();

export type WeekRules = z.infer<typeof weekRulesSchema>;

/** The `Weekday` of an ISO day of the week, which counts 1 for Monday to 7 for Sunday, as Temporal and `Intl` do */
function weekdayOfIsoDay(isoDay: number) {
  return weekdaySchema.parse(isoDay % DAYS_PER_WEEK);
}

/** The calendar day of a date, or of a moment where it happened, as the key every stored day has */
export function dayKeyOf(date: Temporal.PlainDate | Temporal.ZonedDateTime) {
  return dayKeySchema.parse(Temporal.PlainDate.from(date).toString());
}

/** The calendar date of a stored day */
export function plainDateOf(dayKey: DayKey) {
  return Temporal.PlainDate.from(dayKey);
}

/** The day `count` days after `dayKey`; calendar days, so a daylight-saving change moves nothing */
export function addDays({ dayKey, count }: { dayKey: DayKey; count: number }) {
  return dayKeyOf(plainDateOf(dayKey).add({ days: count }));
}

/** The weekday of a stored day, 0 for Sunday */
export function weekdayOf(dayKey: DayKey) {
  return weekdayOfIsoDay(plainDateOf(dayKey).dayOfWeek);
}

/** The first day of the week that holds `date` */
export function weekStartOf({ date, rules }: { date: Temporal.PlainDate | Temporal.ZonedDateTime; rules: WeekRules }) {
  const day = Temporal.PlainDate.from(date);
  const daysIn = (weekdayOfIsoDay(day.dayOfWeek) - rules.firstDay + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  return dayKeyOf(day.subtract({ days: daysIn }));
}

/** The start of the week before the one that starts on `weekStart` */
export function previousWeek(weekStart: DayKey) {
  return addDays({
    dayKey: weekStart,
    count: -DAYS_PER_WEEK
  });
}

/** The start of the week after the one that starts on `weekStart` */
export function nextWeek(weekStart: DayKey) {
  return addDays({
    dayKey: weekStart,
    count: DAYS_PER_WEEK
  });
}

/** The seven days of the week that starts on `weekStart` */
export function daysOfWeek(weekStart: DayKey) {
  return Array.from({ length: DAYS_PER_WEEK }, (_, i) =>
    addDays({
      dayKey: weekStart,
      count: i
    })
  );
}

/** The week of a locale, such as Sunday to Saturday with a Friday and Saturday weekend for `he-IL` */
export function weekRulesOf(localeName: string) {
  const info = new Intl.Locale(localeName).getWeekInfo();
  return weekRulesSchema.parse({
    firstDay: weekdayOfIsoDay(info.firstDay),
    weekendDays: info.weekend.map(day => weekdayOfIsoDay(day))
  });
}
