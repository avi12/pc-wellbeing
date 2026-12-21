import { cubicOut } from "svelte/easing";
import { slide } from "svelte/transition";

/** How a row comes and goes as a list is filtered: it fades, and the rows that stay glide into their new places */
export const ROW_FADE = { duration: 150 } as const;
export const ROW_GLIDE = {
  duration: 260,
  easing: cubicOut
} as const;

const ROW_SLIDE = {
  duration: 240,
  easing: cubicOut
} as const;

/**
 * How a row of settings opens and closes when the choice above it changes: it slides and fades all the way,
 * since WinUI does not clip what a shrinking row holds. Example: `<border transition:rowSlide>`
 */
export function rowSlide(node: Element) {
  const sliding = slide(node, ROW_SLIDE);
  return {
    ...sliding,
    css: (progress: number, remaining: number) => `${sliding.css?.(progress, remaining) ?? ""} opacity: ${progress};`
  };
}
