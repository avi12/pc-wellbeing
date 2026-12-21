import { sumOf } from "#src/core/duration.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import type { DayKey } from "#src/core/usage/week.ts";

import { appSlicesOf, SliceUnit, usageRowsOf } from "./periods.ts";
import type { UsagePeriod } from "./periods.ts";
import { longestFirst } from "./week-usage.ts";
import type { DayApp } from "./week-usage.ts";

const HOURS_PER_DAY = 24;

/** Each clock hour's apps on `day`, the longest first; a day that sets the clock back lives one hour twice, and both count on it */
function hourAppsOf({ day, periods, timeZone }: { day: DayKey; periods: readonly UsagePeriod[]; timeZone: string }) {
  const hours = Array.from({ length: HOURS_PER_DAY }, () => new Map<AppId, DayApp>());
  for (const { day: sliceDay, hour, appId, milliseconds, opens } of appSlicesOf({
    periods,
    unit: SliceUnit.HOUR,
    timeZone
  })) {
    const apps = hours[hour];
    const isOfDay = sliceDay === day;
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
  return sumOf(apps.map(({ milliseconds }) => milliseconds));
}

/** Everything the dashboard says about one day, with its hours on the clock of `timeZone` */
export function summarizeDay({
  day,
  periods,
  timeZone
}: {
  day: DayKey;
  periods: readonly UsagePeriod[];
  timeZone: string;
}) {
  const hourApps = hourAppsOf({
    day,
    periods,
    timeZone
  });
  const hours = hourApps.map(sumTimes);

  return {
    day,
    milliseconds: sumOf(hours),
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
