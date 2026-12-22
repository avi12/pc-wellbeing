import { copyFile } from "node:fs/promises";
import path from "node:path";

import { defineConfig } from "winui-svelte/config";

import { ICON_FILE, PRODUCT_ID } from "#src/core/release/product.ts";

const WINDOW_FOLDER = path.join(import.meta.dirname, "src", "window");
// Copilot's token helper is run by PowerShell from beside the host's code, so the bundle carries it too
const COPILOT_TOKEN_SCRIPT = path.join(import.meta.dirname, "src", "host", "ai", "copilot", "copilot-token.ps1");

// main.js is the host (entrypoints/background.ts), window-process.js the process
// a window runs in, and window.js the thread of its UI
export default defineConfig({
  manifest: {
    name: PRODUCT_ID,
    description: "How you use your PC: screen time, app timers, focus mode and weekly insights"
  },
  build: {
    entries: {
      "window-process": path.join(WINDOW_FOLDER, "window-process.ts"),
      window: path.join(WINDOW_FOLDER, "window.ts")
    },
    outDirectory: "dist-app"
  },
  hooks: {
    async "build:done"({ root, outDirectory }) {
      const output = path.resolve(root, outDirectory);
      await copyFile(COPILOT_TOKEN_SCRIPT, path.join(output, path.basename(COPILOT_TOKEN_SCRIPT)));
      await copyFile(path.join(root, "assets", ICON_FILE), path.join(output, ICON_FILE));
    }
  }
});
