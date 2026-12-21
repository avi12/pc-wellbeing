import { bindDll, withMemory } from "winui-svelte/win32";

import { executablePathSchema } from "#src/core/usage/app-id.ts";
import { z } from "#src/core/zod.ts";
import { DWORD_BYTES, WIDE_CHAR_BYTES, WIN32_FALSE } from "#src/host/system/win32.ts";

const PROCESS_QUERY_LIMITED_INFORMATION = 0x10_00;
const NO_HANDLE = 0n;
const CLASS_NAME_CHARACTERS = 256;
const PATH_CHARACTERS = 1024;

// Store apps draw inside a frame window of another process; the app is the process of this child
const STORE_FRAME_CLASS = "ApplicationFrameWindow";
const STORE_CONTENT_CLASS = "Windows.UI.Core.CoreWindow";

/** A window as Windows hands it out; zero is none */
export const windowHandleSchema = z.bigint().positive().brand("WindowHandle");
export type WindowHandle = z.infer<typeof windowHandleSchema>;

/** A process as Windows numbers it */
const processIdSchema = z.number().int().nonnegative().brand("ProcessId");
export type ProcessId = z.infer<typeof processIdSchema>;

/** The window in front, as the process that draws it */
const frontWindowSchema = z
  .object({
    handle: windowHandleSchema,
    className: z.string(),
    processId: processIdSchema,
    executablePath: executablePathSchema
  })
  .readonly();

export type FrontWindow = z.infer<typeof frontWindowSchema>;

/** Reads the window in front through user32; the last answer is kept while the same window stays there */
export function createFrontWindowReader() {
  const user = bindDll({
    dll: "user32.dll",
    functions: {
      foreground: ["GetForegroundWindow", [], "pointer"],
      processOf: ["GetWindowThreadProcessId", ["pointer", "pointer"], "u32"],
      className: ["GetClassNameW", ["pointer", "pointer", "i32"], "i32"],
      findChild: ["FindWindowExW", ["pointer", "pointer", "pointer", "pointer"], "pointer"]
    }
  });
  const kernel = bindDll({
    dll: "kernel32.dll",
    functions: {
      openProcess: ["OpenProcess", ["u32", "i32", "u32"], "pointer"],
      imagePath: ["QueryFullProcessImageNameW", ["pointer", "u32", "pointer", "pointer"], "i32"],
      closeHandle: ["CloseHandle", ["pointer"], "i32"]
    }
  });
  let lastHandle = NO_HANDLE;
  let lastWindow: FrontWindow | null = null;

  function processIdOf(handle: bigint) {
    return withMemory({
      size: DWORD_BYTES,
      alignment: DWORD_BYTES,
      use(out) {
        out.writeU32(0, 0);
        user.processOf(handle, out);
        return out.readU32(0);
      }
    });
  }

  function classNameOf(handle: bigint) {
    return withMemory({
      size: CLASS_NAME_CHARACTERS * WIDE_CHAR_BYTES,
      alignment: WIDE_CHAR_BYTES,
      use(out) {
        const length = user.className(handle, out, CLASS_NAME_CHARACTERS);
        return length === 0 ? "" : out.readBytes(0, length * WIDE_CHAR_BYTES).toString("utf16le");
      }
    });
  }

  function imagePathOf(processId: number) {
    const process = kernel.openProcess(PROCESS_QUERY_LIMITED_INFORMATION, WIN32_FALSE, processId);
    if (process === NO_HANDLE) {
      return "";
    }

    try {
      return withMemory({
        size: DWORD_BYTES + PATH_CHARACTERS * WIDE_CHAR_BYTES,
        alignment: DWORD_BYTES,
        use: out =>
          withMemory({
            size: DWORD_BYTES,
            alignment: DWORD_BYTES,
            use(length) {
              length.writeU32(0, PATH_CHARACTERS);
              const isRead = kernel.imagePath(process, 0, out, length) !== WIN32_FALSE;
              return isRead ? out.readBytes(0, length.readU32(0) * WIDE_CHAR_BYTES).toString("utf16le") : "";
            }
          })
      });
    } finally {
      kernel.closeHandle(process);
    }
  }

  function inspect(handle: bigint) {
    const className = classNameOf(handle);
    const content =
      className === STORE_FRAME_CLASS ? user.findChild(handle, NO_HANDLE, STORE_CONTENT_CLASS, null) : NO_HANDLE;
    const isContentMissing = className === STORE_FRAME_CLASS && content === NO_HANDLE;
    const processId = processIdOf(content === NO_HANDLE ? handle : content);
    // A process whose executable cannot be read is no app anyone can be shown
    const parsed = frontWindowSchema.safeParse({
      handle,
      className,
      processId,
      executablePath: imagePathOf(processId)
    });
    return {
      // A store app's content arrives a moment after its frame, so a frame without it is looked at again
      isSettled: !isContentMissing,
      window: parsed.success ? parsed.data : null
    };
  }

  return function readFrontWindow() {
    const handle = user.foreground();
    if (handle === NO_HANDLE) {
      lastHandle = NO_HANDLE;
      return null;
    }

    if (handle !== lastHandle) {
      const { isSettled, window } = inspect(handle);
      lastHandle = isSettled ? handle : NO_HANDLE;
      lastWindow = isSettled ? window : null;
    }

    return lastWindow;
  };
}
