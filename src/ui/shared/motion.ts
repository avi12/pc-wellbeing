import { cubicOut } from "svelte/easing";

/** How a row comes and goes as a list is filtered: it fades, and the rows that stay glide into their new places */
export const ROW_FADE = { duration: 150 } as const;
export const ROW_GLIDE = {
  duration: 260,
  easing: cubicOut
} as const;

/** How a revealed row opens, as in any-stt: its room grows, then it fades in and drops into place, one after another */
export const REVEAL = {
  layoutMilliseconds: 260,
  milliseconds: 200,
  staggerMilliseconds: 55,
  offsetPixels: -14
} as const;
