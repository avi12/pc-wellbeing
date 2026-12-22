import { displayLocale } from "#src/ui/text/display-locale.svelte.ts";

/** Whether the locale's clock runs from 0 to 23, as "08:00", rather than with AM and PM */
function isDayClock(locale: string) {
  const { hourCycle } = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions();
  return hourCycle === "h23" || hourCycle === "h24";
}

// The window's words are English; Intl writes its relative words ("yesterday", "last week") in English too,
// as the region says them
const COPY_LANGUAGE = "en";

function copyLocaleOf(locale: string) {
  const { region } = new Intl.Locale(locale).maximize();
  return region === undefined ? COPY_LANGUAGE : `${COPY_LANGUAGE}-${region}`;
}

function formatsIn(locale: string) {
  return {
    relative: new Intl.RelativeTimeFormat(copyLocaleOf(locale), { numeric: "auto" }),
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
    year: new Intl.DateTimeFormat(locale, { year: "numeric" }),
    shortMonth: new Intl.DateTimeFormat(locale, { month: "short" }),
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
export function formats() {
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
