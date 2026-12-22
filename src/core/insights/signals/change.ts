import { sumOf } from "#src/core/duration.ts";

/** Which way a change went */
export const Direction = {
  UP: "up",
  DOWN: "down"
} as const;

export type Direction = (typeof Direction)[keyof typeof Direction];

/** The change from `before` to `now` as a share of `before`; null when there is no `before` to compare with */
export function changeShare({ now, before }: { now: number; before: number }) {
  return before === 0 ? null : (now - before) / before;
}

/** As `changeShare`, where something from nothing is an endless rise */
export function changeShareFromNothing({ now, before }: { now: number; before: number }) {
  const risen = now === 0 ? 0 : Number.POSITIVE_INFINITY;
  return (
    changeShare({
      now,
      before
    }) ?? risen
  );
}

/** Up for a rise, down for anything else */
export function directionOf(delta: number) {
  return delta > 0 ? Direction.UP : Direction.DOWN;
}

/** The average of the amounts; 0 when there are none */
export function mean(amounts: readonly number[]) {
  return sumOf(amounts) / Math.max(amounts.length, 1);
}
