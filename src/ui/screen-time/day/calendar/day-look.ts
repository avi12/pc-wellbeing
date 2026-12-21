/** How a day stands out in the month's calendar */
export const DayLook = {
  PICKED: "picked",
  BUSIEST: "busiest",
  PLAIN: "plain"
} as const;

export type DayLook = (typeof DayLook)[keyof typeof DayLook];
