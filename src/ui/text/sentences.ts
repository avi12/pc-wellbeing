import { shortDuration } from "#src/core/duration.ts";
import type { AppFigure } from "#src/core/report/report.ts";

/** "You spent 9h 10m in Discord, 1h 5m more than the week before" */
export function appTimeSentence({ app, name }: { app: AppFigure; name: string }) {
  const { milliseconds, millisecondsBefore } = app;
  const spent = `You spent ${shortDuration(milliseconds)} in ${name}`;
  const hasChange = millisecondsBefore !== null && millisecondsBefore !== 0 && milliseconds !== millisecondsBefore;
  if (!hasChange) {
    return spent;
  }

  const difference = milliseconds - millisecondsBefore;
  const isMore = difference > 0;
  return `${spent}, ${shortDuration(Math.abs(difference))} ${isMore ? "more" : "less"} than the week before`;
}

/** "On average you open Discord 5 times a day" */
export function appOpensSentence({ opensPerDay, name }: { opensPerDay: number; name: string }) {
  const isOnce = opensPerDay === 1;
  return `On average you open ${name} ${isOnce ? "once" : `${opensPerDay} times`} a day`;
}

/** "You spent 2h 10m in Discord", for one day */
export function dayAppTimeSentence({ milliseconds, name }: { milliseconds: number; name: string }) {
  return `You spent ${shortDuration(milliseconds)} in ${name}`;
}

/** "You opened Discord 5 times", for one day */
export function dayAppOpensSentence({ opens, name }: { opens: number; name: string }) {
  const isOnce = opens === 1;
  return `You opened ${name} ${isOnce ? "once" : `${opens} times`}`;
}
