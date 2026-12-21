import { bindDll, withMemory } from "winui-svelte/win32";

import type { ExecutablePath } from "#src/core/usage/app-id.ts";
import { DWORD_BYTES, POINTER_BYTES, WIN32_FALSE } from "#src/host/system/win32.ts";

import { PIXEL_BYTES, pngOf } from "./image-files.ts";

const ICON_SIZE = 48;
const NO_HANDLE = 0n;
const ICON_INFO_BYTES = 32;
const MASK_AT = 16;
const COLOR_AT = 24;
const BITMAP_HEADER_BYTES = 40;
const PLANES_AND_BITS = 0x00_20_00_01;
const WIDTH_AT = 4;
const HEIGHT_AT = 8;
const PLANES_AT = 12;
const RED = 2;
const ALPHA = 3;

/** Blue first to red first, in place */
function swapRedAndBlue(pixels: Buffer) {
  for (let i = 0; i < pixels.length; i += PIXEL_BYTES) {
    const blue = pixels.readUInt8(i);
    pixels.writeUInt8(pixels.readUInt8(i + RED), i);
    pixels.writeUInt8(blue, i + RED);
  }
  return pixels;
}

function isBlank(rgba: Buffer) {
  for (let i = ALPHA; i < rgba.length; i += PIXEL_BYTES) {
    if (rgba.readUInt8(i) !== 0) {
      return false;
    }
  }
  return true;
}

/** Reads the icon inside an executable as a PNG; null when it holds none, as with most store apps */
export function createAppIconReader() {
  const user = bindDll({
    dll: "user32.dll",
    functions: {
      extract: ["PrivateExtractIconsW", ["pointer", "i32", "i32", "i32", "pointer", "pointer", "u32", "u32"], "u32"],
      iconInfo: ["GetIconInfo", ["pointer", "pointer"], "i32"],
      destroyIcon: ["DestroyIcon", ["pointer"], "i32"],
      screen: ["GetDC", ["pointer"], "pointer"],
      releaseScreen: ["ReleaseDC", ["pointer", "pointer"], "i32"]
    }
  });
  const gdi = bindDll({
    dll: "gdi32.dll",
    functions: {
      bits: ["GetDIBits", ["pointer", "pointer", "u32", "u32", "pointer", "pointer", "u32"], "i32"],
      deleteObject: ["DeleteObject", ["pointer"], "i32"]
    }
  });

  function pixelsOf(bitmap: bigint) {
    const screen = user.screen(null);
    try {
      return withMemory({
        size: BITMAP_HEADER_BYTES,
        alignment: DWORD_BYTES,
        use: header =>
          withMemory({
            size: ICON_SIZE * ICON_SIZE * PIXEL_BYTES,
            alignment: DWORD_BYTES,
            use(pixels) {
              header.writeBytes(0, Buffer.alloc(BITMAP_HEADER_BYTES));
              header.writeU32(0, BITMAP_HEADER_BYTES);
              header.writeU32(WIDTH_AT, ICON_SIZE);
              // A negative height asks for the top row first
              header.writeI32(HEIGHT_AT, -ICON_SIZE);
              header.writeU32(PLANES_AT, PLANES_AND_BITS);
              const rows = gdi.bits(screen, bitmap, 0, ICON_SIZE, pixels, header, 0);
              return rows === ICON_SIZE
                ? swapRedAndBlue(Buffer.from(pixels.readBytes(0, ICON_SIZE * ICON_SIZE * PIXEL_BYTES)))
                : null;
            }
          })
      });
    } finally {
      user.releaseScreen(null, screen);
    }
  }

  function pngOfIcon(icon: bigint) {
    return withMemory({
      size: ICON_INFO_BYTES,
      alignment: POINTER_BYTES,
      use(info) {
        if (user.iconInfo(icon, info) === WIN32_FALSE) {
          return null;
        }

        const color = info.readBytes(COLOR_AT, POINTER_BYTES).readBigUInt64LE();
        const mask = info.readBytes(MASK_AT, POINTER_BYTES).readBigUInt64LE();
        const rgba = color === NO_HANDLE ? null : pixelsOf(color);
        for (const bitmap of [color, mask].filter(handle => handle !== NO_HANDLE)) {
          gdi.deleteObject(bitmap);
        }
        const isUsable = rgba !== null && !isBlank(rgba);
        return isUsable
          ? pngOf({
              size: ICON_SIZE,
              rgba
            })
          : null;
      }
    });
  }

  return function iconOf(executablePath: ExecutablePath) {
    const icon = withMemory({
      size: POINTER_BYTES,
      alignment: POINTER_BYTES,
      use(out) {
        out.writeBytes(0, Buffer.alloc(POINTER_BYTES));
        user.extract(executablePath, 0, ICON_SIZE, ICON_SIZE, out, null, 1, 0);
        return out.readBytes(0, POINTER_BYTES).readBigUInt64LE();
      }
    });
    if (icon === NO_HANDLE) {
      return null;
    }

    try {
      return pngOfIcon(icon);
    } finally {
      user.destroyIcon(icon);
    }
  };
}
