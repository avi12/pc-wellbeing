import { z } from "#src/core/zod.ts";
import { hourLabel } from "#src/ui/text/dates.ts";

const LAST_HOUR = 23;

/** An hour on the clock, 0 to 23 */
export const clockHourSchema = z.number().int().min(0).max(LAST_HOUR).brand("ClockHour");

export type ClockHour = z.infer<typeof clockHourSchema>;

/** "07:00 – 08:00", the span an hour covers */
export function hourSpanLabel(hour: ClockHour) {
  return `${hourLabel(hour)} – ${hourLabel(hour + 1)}`;
}
