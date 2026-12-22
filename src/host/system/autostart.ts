import path from "node:path";

import type { RegistryBackend } from "winui-svelte/app/activation";

import { PRODUCT_ID } from "#src/core/release/product.ts";

/** What Start with Windows launches the app with: the tray only, no window */
export const BACKGROUND_FLAG = "--background";

const RUN_ADDRESS = {
  key: String.raw`Software\Microsoft\Windows\CurrentVersion\Run`,
  name: PRODUCT_ID
} as const;

/** What the Run key starts: the program and the host's script, hidden, with no window */
export function autostartCommand({ executable, appFolder }: { executable: string; appFolder: string }) {
  return `conhost.exe --headless "${executable}" "${path.join(appFolder, "main.js")}" ${BACKGROUND_FLAG}`;
}

/** Start with Windows is the per-user Run key, which is also where the setting lives */
export function createAutostart({ registry, command }: { registry: RegistryBackend; command: string }) {
  return {
    isEnabled() {
      return registry.readString(RUN_ADDRESS) === command;
    },
    setEnabled(isEnabled: boolean) {
      if (isEnabled) {
        registry.setString({
          ...RUN_ADDRESS,
          value: command
        });
        return;
      }

      registry.deleteValue(RUN_ADDRESS);
    }
  };
}

export type Autostart = ReturnType<typeof createAutostart>;
