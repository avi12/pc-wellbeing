import { MessageChannel, Worker } from "node:worker_threads";

import { initWindowsAppSdk } from "winui-svelte/bootstrap";
import { createStdioTransport, reserveStdout } from "winui-svelte/state/host";

// The window's process. This main thread owns the pipes to the host and nothing
// else: the window (window.js) runs on a worker, because WinUI keeps its thread,
// and the two talk over a MessagePort

reserveStdout();
initWindowsAppSdk();

const link = new MessageChannel();
const worker = new Worker(new URL("window.js", import.meta.url), {
  workerData: {
    link: link.port2
  },
  transferList: [link.port2]
});
const hostTransport = createStdioTransport();
const stopListening = hostTransport.listen({
  message(frame) {
    link.port1.postMessage(frame);
  },
  malformed(reason) {
    process.stderr.write(`malformed line from the host: ${reason}\n`);
  },
  closed() {
    process.exit(0);
  }
});
link.port1.on("message", frame => {
  hostTransport.send(frame);
});
worker.on("error", (error: Error) => {
  process.stderr.write(`${error.stack ?? String(error)}\n`);
  process.exitCode = 1;
});
worker.on("exit", code => {
  stopListening();
  link.port1.close();
  process.exitCode = process.exitCode ?? code;
});
