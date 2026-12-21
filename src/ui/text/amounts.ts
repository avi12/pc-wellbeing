import { shortDuration } from "#src/core/duration.ts";

/** What the week is set against in every comparison */
const WEEK_BEFORE = "the week before";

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

/** "12% more than the week before" */
export function comparedLabel({ amount, isMore }: { amount: string; isMore: boolean }) {
  return `${amount} ${isMore ? "more" : "less"} than ${WEEK_BEFORE}`;
}

/** "Same as the week before" */
export const SAME_AS_BEFORE_LABEL = `Same as ${WEEK_BEFORE}`;
