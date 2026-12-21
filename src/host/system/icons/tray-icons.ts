import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { icoOf, PIXEL_BYTES, pngOf } from "./image-files.ts";

const SIZE = 32;
const BASELINE = 28;
// Three bars of a week's chart: where each starts and how tall it is
const BARS = [
  {
    left: 4,
    height: 11
  },
  {
    left: 13,
    height: 24
  },
  {
    left: 22,
    height: 17
  }
] as const;
const BAR_WIDTH = 6;
const INK_ON_LIGHT = 0x1a_1a_1a_ff;
const INK_ON_DARK = 0xff_ff_ff_ff;

function isInBar({ x, y }: { x: number; y: number }) {
  return BARS.some(({ left, height }) => {
    const isInColumn = x >= left && x < left + BAR_WIDTH;
    return isInColumn && y >= BASELINE - height && y < BASELINE;
  });
}

function drawIcon(ink: number) {
  const rgba = Buffer.alloc(SIZE * SIZE * PIXEL_BYTES);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const isInk = isInBar({
        x,
        y
      });
      rgba.writeUInt32BE(isInk ? ink : 0, (y * SIZE + x) * PIXEL_BYTES);
    }
  }
  return icoOf({
    size: SIZE,
    png: pngOf({
      size: SIZE,
      rgba
    })
  });
}

/** Draws the tray icon for a light and a dark taskbar into `folder`, so the app ships no picture files */
export function writeTrayIcons(folder: string) {
  mkdirSync(folder, { recursive: true });
  const forLightTaskbar = path.join(folder, "tray-light.ico");
  const forDarkTaskbar = path.join(folder, "tray-dark.ico");
  writeFileSync(forLightTaskbar, drawIcon(INK_ON_LIGHT));
  writeFileSync(forDarkTaskbar, drawIcon(INK_ON_DARK));
  return {
    forLightTaskbar,
    forDarkTaskbar
  };
}
