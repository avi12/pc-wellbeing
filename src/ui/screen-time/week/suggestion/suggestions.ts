import { DAYS_PER_WEEK, plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";

// Tools Windows already has; a report offers one of them, another one each week
const SUGGESTIONS = [
  {
    textFor: (app: string) =>
      `Want to use ${app} a bit less? A focus session in the Clock app keeps an hour for one thing.`,
    button: "Open Clock",
    url: "ms-clock:"
  },
  {
    textFor: (app: string) => `Does ${app} pull you back in? Choose which apps may send you notifications.`,
    button: "Notification settings",
    url: "ms-settings:notifications"
  },
  {
    textFor: (app: string) => `Late evenings with ${app}? Night light makes the screen warmer when the sun goes down.`,
    button: "Night light settings",
    url: "ms-settings:nightlight"
  }
] as const;

const FIRST_DAY_OF_1970 = Temporal.PlainDate.from("1970-01-01");

/** The suggestion of a week, with the app it is about */
export function suggestionFor({ weekStart, appName }: { weekStart: DayKey; appName: string }) {
  const weekNumber = Math.floor(plainDateOf(weekStart).since(FIRST_DAY_OF_1970).days / DAYS_PER_WEEK);
  const suggestion = SUGGESTIONS[weekNumber % SUGGESTIONS.length] ?? SUGGESTIONS[0];
  return {
    text: suggestion.textFor(appName),
    button: suggestion.button,
    url: suggestion.url
  };
}
