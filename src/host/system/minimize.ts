import { bindDll } from "winui-svelte/win32";

import type { WindowHandle } from "#src/host/tracking/front-window.ts";

const SW_MINIMIZE = 6;

/** Puts a window of any app away without waiting for it; Windows refuses for an app that runs as administrator */
export function createMinimizer() {
  const user = bindDll({
    dll: "user32.dll",
    functions: {
      show: ["ShowWindowAsync", ["pointer", "i32"], "i32"]
    }
  });
  return function minimize(handle: WindowHandle) {
    user.show(handle, SW_MINIMIZE);
  };
}
