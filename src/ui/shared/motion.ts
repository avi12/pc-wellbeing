import { cubicOut } from "svelte/easing";
import { LayoutEasing } from "winui-svelte/implicit-layout-animation";

/** How a row comes and goes as a list is filtered: it fades, and the rows that stay glide into their new places */
export const ROW_FADE = { duration: 150 } as const;
export const ROW_GLIDE = {
  duration: 260,
  easing: cubicOut
} as const;

/** How the rest of a page slides when a section above it opens, closes or changes height */
export const LAYOUT_SLIDE = {
  duration: ROW_GLIDE.duration,
  easing: LayoutEasing.EASE_OUT
} as const;
