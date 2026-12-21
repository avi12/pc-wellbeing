import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";

import type { Wellbeing } from "#src/app/wellbeing/wellbeing.ts";
import type { ProcessId } from "#src/host/tracking/front-window.ts";

import { createWindowLink } from "./window-link.ts";

/** The window is a process of its own while it is open, as WinUI cannot start twice in one process; measuring goes on without it */
export function createWindowSession({
  processPath,
  wellbeing,
  onError
}: {
  processPath: string;
  wellbeing: Wellbeing;
  onError(error: unknown): void;
}) {
  let child: ChildProcess | undefined = undefined;

  function start() {
    const opened = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", processPath], {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true
    });
    const { stdin, stdout, stderr } = opened;
    const link = createWindowLink({
      streams: {
        input: stdout,
        output: stdin
      },
      view: wellbeing.view(),
      handle: wellbeing.handle,
      onError
    });
    const unsubscribe = wellbeing.subscribe(view => link.publish(view));
    stderr.on("data", chunk => onError(String(chunk)));
    stdin.on("error", () => undefined);
    opened.on("exit", () => {
      unsubscribe();
      child = undefined;
    });
    return opened;
  }

  return {
    isWindowProcess(processId: ProcessId) {
      return child?.pid === processId;
    },
    /** Opens the window, or brings the open one to the front */
    show() {
      if (child === undefined) {
        child = start();
        return;
      }

      wellbeing.requestFocus();
    },
    close() {
      child?.kill();
    }
  };
}

/** The window process, started and stopped as the user opens and closes it */
export type WindowSession = ReturnType<typeof createWindowSession>;
