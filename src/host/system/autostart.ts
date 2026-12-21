import type { RegistryBackend } from "winui-svelte/app/activation";

import { PRODUCT_ID } from "#src/core/product.ts";

export const BACKGROUND_FLAG = "--background";

const RUN_ADDRESS = {
  key: String.raw`Software\Microsoft\Windows\CurrentVersion\Run`,
  name: PRODUCT_ID
} as const;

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
