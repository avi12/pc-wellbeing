import type { Period } from "#src/core/usage/span/period.ts";
import { periodNumber } from "#src/core/usage/span/span-tools.ts";

// Tools Windows already has; a period's insights offer one of them, another one each period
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

/** The suggestion of a period, with the app it is about; the next period of its span offers the next one */
export function suggestionFor({ period, appName }: { period: Period; appName: string }) {
  const suggestion = SUGGESTIONS[periodNumber(period) % SUGGESTIONS.length] ?? SUGGESTIONS[0];
  return {
    text: suggestion.textFor(appName),
    button: suggestion.button,
    url: suggestion.url
  };
}
