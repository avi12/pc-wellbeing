/** How a bar stands while the app list may be narrowed to one bar */
export const BarLook = {
  PICKED: "picked",
  DIMMED: "dimmed",
  PLAIN: "plain"
} as const;

export type BarLook = (typeof BarLook)[keyof typeof BarLook];
