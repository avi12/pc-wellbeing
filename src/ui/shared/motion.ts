import { cubicOut } from "svelte/easing";

/** How a row fades in and out as a list is filtered */
export const ROW_FADE = { duration: 150 } as const;
/** How the rows that stay glide into their new places */
export const ROW_GLIDE = {
  duration: 260,
  easing: cubicOut
} as const;
