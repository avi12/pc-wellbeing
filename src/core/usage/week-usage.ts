import { appIdSchema } from "#src/core/usage/app-id.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

/** How long something was used and how often it was opened */
export const usageTotalsSchema = z
  .object({
    milliseconds: z.number().nonnegative(),
    opens: z.number().int().nonnegative()
  })
  .readonly();
export type UsageTotals = z.infer<typeof usageTotalsSchema>;

/** One app on one day, as stored */
const usageRowSchema = usageTotalsSchema
  .unwrap()
  .extend({
    day: dayKeySchema,
    appId: appIdSchema
  })
  .readonly();

export type UsageRow = z.infer<typeof usageRowSchema>;

/** One app on a day, the day being known */
const dayAppSchema = usageRowSchema.unwrap().omit({ day: true }).readonly();

export type DayApp = z.infer<typeof dayAppSchema>;

/** Things that took time, the longest first */
export function longestFirst<Item extends UsageTotals>(items: readonly Item[]) {
  return items.toSorted((first, second) => second.milliseconds - first.milliseconds);
}
