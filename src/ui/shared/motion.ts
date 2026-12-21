import { cubicOut } from "svelte/easing";

/** How a row comes and goes as a list is filtered: it fades, and the rows that stay glide into their new places */
export const ROW_FADE = { duration: 150 } as const;
export const ROW_GLIDE = {
  duration: 260,
  easing: cubicOut
} as const;

/** How a row of settings opens and closes when the choice above it changes */
export const ROW_SLIDE = {
  duration: 240,
  easing: cubicOut
} as const;

/** How a card's words come in when the choice they describe changes: a short slide from the side */
export const CHOICE_FLY = {
  x: 24,
  duration: 220,
  easing: cubicOut
} as const;

/** How the words of the previous choice leave: the same slide, onward to the other side */
export const CHOICE_FLY_OUT = {
  ...CHOICE_FLY,
  x: -CHOICE_FLY.x
} as const;
