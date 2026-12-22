import { shortDuration } from "#src/core/duration.ts";
import type { AppFigure } from "#src/core/report/report.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { comparedLabel, perDayLabel, timesLabel } from "#src/ui/text/amounts.ts";
import { insightsBeforeLabel } from "#src/ui/text/periods.ts";

/** "You spent 9h 10m in Discord, 1h 5m more than Sunday" */
export function appTimeSentence({ app, name, period }: { app: AppFigure; name: string; period: Period }) {
  const { milliseconds, millisecondsBefore } = app;
  const spent = dayAppTimeSentence({
    milliseconds,
    name
  });
  const hasChange = millisecondsBefore !== null && millisecondsBefore !== 0 && milliseconds !== millisecondsBefore;
  if (!hasChange) {
    return spent;
  }

  const difference = milliseconds - millisecondsBefore;
  const change = comparedLabel({
    amount: shortDuration(Math.abs(difference)),
    isMore: difference > 0,
    before: insightsBeforeLabel(period)
  });
  return `${spent}, ${change}`;
}

/** "On average you open Discord 5 times a day" */
export function appOpensSentence({ opensPerDay, name }: { opensPerDay: number; name: string }) {
  return `On average you open ${name} ${perDayLabel(timesLabel(opensPerDay))}`;
}

/** "You spent 2h 10m in Discord", for one day or bar */
export function dayAppTimeSentence({ milliseconds, name }: { milliseconds: number; name: string }) {
  return `You spent ${shortDuration(milliseconds)} in ${name}`;
}

/** "You opened Discord 5 times", for one day or bar */
export function dayAppOpensSentence({ opens, name }: { opens: number; name: string }) {
  return `You opened ${name} ${timesLabel(opens)}`;
}
