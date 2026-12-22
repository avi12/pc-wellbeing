import { z } from "#src/core/zod.ts";

/** A whole number of minutes, more than none, such as an app's daily timer */
export const minutesSchema = z.number().int().positive().brand("Minutes");

/** What the user asked for about one app */
export const appRulesSchema = z.object({
  /** Minutes a day, or null for no timer */
  limitMinutes: minutesSchema.nullable(),
  /** Paused while focus mode is on */
  isDistracting: z.boolean(),
  /** Says now and then how long the app has been in use */
  hasReminders: z.boolean()
});

export type AppRules = z.infer<typeof appRulesSchema>;

const { limitMinutes, isDistracting, hasReminders } = appRulesSchema.shape;

/** Some of an app's rules, to change them and leave the rest */
export const appRuleChangesSchema = z.object({
  limitMinutes: limitMinutes.exactOptional(),
  isDistracting: isDistracting.exactOptional(),
  hasReminders: hasReminders.exactOptional()
});

export type AppRuleChanges = z.infer<typeof appRuleChangesSchema>;

/** An app no one set a rule on: no timer, not distracting, no reminders */
export const NO_RULES: AppRules = {
  limitMinutes: null,
  isDistracting: false,
  hasReminders: false
};
