/** How an hour's bar stands while the app list may be narrowed to one hour */
export const HourLook = {
  PICKED: "picked",
  DIMMED: "dimmed",
  PLAIN: "plain"
} as const;

export type HourLook = (typeof HourLook)[keyof typeof HourLook];
