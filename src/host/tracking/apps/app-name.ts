import path from "node:path";

import { bindDll, withMemory } from "winui-svelte/win32";

import type { ExecutablePath } from "#src/core/usage/app-id.ts";
import { DWORD_BYTES, WIDE_CHAR_BYTES, WIN32_FALSE } from "#src/host/system/win32.ts";

const KEY = Buffer.from("FileDescription\0", "utf16le");
const TERMINATOR = "\0";

/**
 * The description in a version resource: after the key comes padding to four
 * bytes, then the text. The header of three words before the key keeps it off
 * a four byte boundary by two
 */
function descriptionIn(resource: Buffer) {
  const keyAt = resource.indexOf(KEY);
  if (keyAt === -1) {
    return "";
  }

  const valueAt = Math.ceil((keyAt + KEY.length) / DWORD_BYTES) * DWORD_BYTES;
  const text = resource.subarray(valueAt).toString("utf16le");
  return text.slice(0, text.indexOf(TERMINATOR)).trim();
}

/** Reads the name an executable gives itself, such as "Google Chrome"; falls back to its file name */
export function createAppNameReader() {
  const version = bindDll({
    dll: "version.dll",
    functions: {
      size: ["GetFileVersionInfoSizeW", ["pointer", "pointer"], "u32"],
      read: ["GetFileVersionInfoW", ["pointer", "u32", "u32", "pointer"], "i32"]
    }
  });

  return function nameOf(executablePath: ExecutablePath) {
    const size = version.size(executablePath, null);
    const description =
      size === 0
        ? ""
        : withMemory({
            size,
            alignment: DWORD_BYTES,
            use(out) {
              const isRead = version.read(executablePath, 0, size, out) !== WIN32_FALSE;
              return isRead ? descriptionIn(out.readBytes(0, size - (size % WIDE_CHAR_BYTES))) : "";
            }
          });
    return description === "" ? path.win32.basename(executablePath, ".exe") : description;
  };
}
