import type { ExecutablePath } from "#src/core/usage/app-id.ts";
import { createAppIconReader } from "#src/host/system/icons/app-icon.ts";
import { readStoreApp } from "#src/host/system/store-app.ts";

import { createAppNameReader } from "./app-name.ts";

/** Reads an app's name and icon: from its package for a store app, else from the executable */
export function createAppDetailsReader() {
  const nameOf = createAppNameReader();
  const iconOf = createAppIconReader();
  return function detailsOf(executablePath: ExecutablePath) {
    const { name, icon } = readStoreApp(executablePath);
    return {
      name: name ?? nameOf(executablePath),
      icon: icon ?? iconOf(executablePath)
    };
  };
}
