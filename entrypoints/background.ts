import { claimInstance, createPipeSource } from "winui-svelte/app";
import { onDevSwap } from "winui-svelte/dev/runtime";
import { defineBackground } from "winui-svelte/entrypoints";

import { startHost } from "#src/app/host.ts";
import { instanceKeyOf, parseLaunchOptions } from "#src/app/launch-options.ts";

const FIRST_ARGUMENT = 2;

// The host: it measures, guards the limits, makes the reports and owns the tray. It
// stays small and runs all day; the window is another process that lives while it is open
export default defineBackground({
  async main({ isDev }) {
    const args = process.argv.slice(FIRST_ARGUMENT);
    const { isBackground, dataFolder } = parseLaunchOptions({
      args,
      localAppData: process.env["LOCALAPPDATA"] ?? ""
    });
    const instance = claimInstance({
      key: instanceKeyOf(dataFolder),
      source: createPipeSource(),
      activation: {
        arguments: args,
        workingDirectory: process.cwd()
      },
      runOnUiThread: work => work(),
      onRedirect: () => host.show()
    });
    if (!instance.isPrimary) {
      process.exit(0);
    }

    const host = startHost({
      dataFolder,
      appFolder: import.meta.dirname,
      isDev
    });
    if (!isBackground) {
      host.show();
    }

    // Under `winui dev` a saved host file swaps in place; the window gets the state the new code builds at once
    const stopSwaps = onDevSwap(() => host.republish());

    await host.done;
    stopSwaps();
    host.stop();
    instance.release();
    process.exit(0);
  }
});
