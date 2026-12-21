import { MessagePort, workerData } from "node:worker_threads";

import { runOnUiThread } from "winui-svelte/thread";

import { z } from "#src/core/zod.ts";

const workerDataSchema = z.object({
  link: z.instanceof(MessagePort)
});

await runOnUiThread(async () => {
  const { link } = workerDataSchema.parse(workerData);
  const { mountControl } = await import("winui-svelte");
  const { runWindow } = await import("winui-svelte/window");
  const { createHostChannel, createMessagePortTransport } = await import("winui-svelte/state");
  const { default: appComponent } = await import("#src/ui/shell/App.svelte");
  await runWindow({
    onStart() {
      const channel = createHostChannel({
        transport: createMessagePortTransport({ port: link })
      });
      mountControl({
        component: appComponent,
        props: {
          channel
        }
      });
    }
  });
});
