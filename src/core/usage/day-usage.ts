import type { AppId } from "#src/core/usage/app-id.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";

import { EventType } from "./events.ts";
import type { UsageEvent } from "./events.ts";
import { appSlicesOf, dayKeyOfEvent, SliceUnit, usageRowsOf } from "./periods.ts";
import type { UsagePeriod } from "./periods.ts";
import { longestFirst } from "./week-usage.ts";
import type { DayApp } from "./week-usage.ts";

const HOURS_PER_DAY = 24;

/** Each clock hour's apps on `day`, the longest first; a day that sets the clock back lives one hour twice, and both count on it */
function hourAppsOf({ day, periods, timeZone }: { day: DayKey; periods: readonly UsagePeriod[]; timeZone: string }) {
  const hours = Array.from({ length: HOURS_PER_DAY }, () => new Map<AppId, DayApp>());
  for (const { start, appId, milliseconds, opens } of appSlicesOf({
    periods,
    unit: SliceUnit.HOUR,
    timeZone
  })) {
    const apps = hours[start.hour];
    const isOfDay = dayKeyOf(start) === day;
    if (apps === undefined || !isOfDay) {
      continue;
    }

    const app = apps.get(appId);
    apps.set(appId, {
      appId,
      milliseconds: (app?.milliseconds ?? 0) + milliseconds,
      opens: (app?.opens ?? 0) + opens
    });
  }
  return hours.map(apps => longestFirst([...apps.values()].filter(app => app.milliseconds > 0)));
}

function sumTimes(apps: readonly DayApp[]) {
  return apps.reduce((sum, { milliseconds }) => sum + milliseconds, 0);
}

/** Everything the dashboard says about one day, with its hours on the clock of `timeZone` */
export function summarizeDay({
  day,
  periods,
  events,
  timeZone
}: {
  day: DayKey;
  periods: readonly UsagePeriod[];
  events: readonly UsageEvent[];
  timeZone: string;
}) {
  const hourApps = hourAppsOf({
    day,
    periods,
    timeZone
  });
  const hours = hourApps.map(sumTimes);

  function countOf(type: EventType) {
    return events.filter(event => event.type === type && dayKeyOfEvent(event) === day).length;
  }

  return {
    day,
    milliseconds: hours.reduce((sum, milliseconds) => sum + milliseconds, 0),
    unlocks: countOf(EventType.UNLOCKED),
    notifications: countOf(EventType.NOTIFICATION),
    hours,
    /** Each clock hour's apps, in the order of `hours`; an app's opens count in the hour it came to the front */
    hourApps,
    apps: longestFirst(
      usageRowsOf({
        periods,
        timeZone
      })
        .filter(row => row.day === day)
        .map(
          ({ appId, milliseconds, opens }) =>
            ({
              appId,
              milliseconds,
              opens
            }) satisfies DayApp
        )
    )
  };
}

export type DaySummary = ReturnType<typeof summarizeDay>;
