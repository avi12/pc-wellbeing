import { cubicOut } from "svelte/easing";

/** How a row comes and goes as a list is filtered: it fades, and the rows that stay glide into their new places */
export const ROW_FADE = { duration: 150 } as const;
export const ROW_GLIDE = {
  duration: 260,
  easing: cubicOut
} as const;
