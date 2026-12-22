import path from "node:path";

import { startDev } from "winui-svelte/dev";

import { PRODUCT_NAME } from "#src/core/release/product.ts";
import { WINDOW_SIZE } from "#src/ui/shell/window-size.ts";

// The window's process under `bun run dev`: the host starts it in place of the
// built window-process.js. It speaks the same lines on its pipes, but serves the
// sources, so a saved file swaps into the open window without a restart

const REPOSITORY_FOLDER = path.join(import.meta.dirname, "..", "..");

process.exitCode = await startDev({
  root: REPOSITORY_FOLDER,
  component: "/src/ui/shell/WellbeingView.svelte",
  host: "stdio",
  window: {
    title: PRODUCT_NAME,
    size: WINDOW_SIZE,
    backdrop: "acrylic",
    // Opens behind what you are working in, instead of taking the focus each time dev starts
    isBackground: true
  }
});
