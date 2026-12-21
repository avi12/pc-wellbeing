import { bindDll, withMemory } from "winui-svelte/win32";

import { MINUTE_MS } from "#src/core/duration.ts";
import { DWORD_BYTES } from "#src/host/system/win32.ts";

/** With no key or mouse for this long, only a playing video or a game keeps the time running */
const IDLE_LIMIT_MS = 3 * MINUTE_MS;
const LAST_INPUT_BYTES = 8;
const TICK_RANGE = 2 ** 32;
const SYSTEM_EXECUTION_STATE = 16;
const DISPLAY_REQUIRED = 2;

/** Tells whether someone is at the PC: recent input, or an app that keeps the screen on, as video players and games do */
export function createPresenceReader() {
  const user = bindDll({
    dll: "user32.dll",
    functions: {
      lastInput: ["GetLastInputInfo", ["pointer"], "i32"]
    }
  });
  const kernel = bindDll({
    dll: "kernel32.dll",
    functions: {
      tickCount: ["GetTickCount", [], "u32"]
    }
  });
  const power = bindDll({
    dll: "powrprof.dll",
    functions: {
      information: ["CallNtPowerInformation", ["i32", "pointer", "u32", "pointer", "u32"], "i32"]
    }
  });

  function idleMilliseconds() {
    return withMemory({
      size: LAST_INPUT_BYTES,
      alignment: DWORD_BYTES,
      use(info) {
        info.writeU32(0, LAST_INPUT_BYTES);
        user.lastInput(info);
        const lastInput = info.readU32(DWORD_BYTES);
        return (kernel.tickCount() - lastInput + TICK_RANGE) % TICK_RANGE;
      }
    });
  }

  function isScreenKeptOn() {
    return withMemory({
      size: DWORD_BYTES,
      alignment: DWORD_BYTES,
      use(out) {
        out.writeU32(0, 0);
        power.information(SYSTEM_EXECUTION_STATE, null, 0, out, DWORD_BYTES);
        return Math.floor(out.readU32(0) / DISPLAY_REQUIRED) % 2 === 1;
      }
    });
  }

  return function isSomeoneHere() {
    return idleMilliseconds() < IDLE_LIMIT_MS || isScreenKeptOn();
  };
}
