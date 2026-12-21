import { shortDuration } from "#src/core/duration.ts";

/** "1 open", "3 opens" */
function countLabel({ count, unit }: { count: number; unit: string }) {
  const isOne = count === 1;
  return `${count} ${unit}${isOne ? "" : "s"}`;
}

/** "1 open", "3 opens" */
export function opensLabel(opens: number) {
  return countLabel({
    count: opens,
    unit: "open"
  });
}

/** "once", "5 times" */
export function timesLabel(count: number) {
  const isOnce = count === 1;
  if (isOnce) {
    return "once";
  }

  return `${count} times`;
}

/** "2h 10m a day" */
export function perDayLabel(amount: number | string) {
  return `${amount} a day`;
}

/** "Monday, 21 Dec: 2h 10m", or "07:00 – 08:00: no use" */
export function usageLabel({ name, milliseconds }: { name: string; milliseconds: number }) {
  const isUnused = milliseconds === 0;
  if (isUnused) {
    return `${name}: no use`;
  }

  return `${name}: ${shortDuration(milliseconds)}`;
}

/** "12% more than the week before", set against `before` */
export function comparedLabel({ amount, isMore, before }: { amount: string; isMore: boolean; before: string }) {
  return `${amount} ${isMore ? "more" : "less"} than ${before}`;
}

/** "Same as last week" */
export function sameAsLabel(before: string) {
  return `Same as ${before}`;
}
