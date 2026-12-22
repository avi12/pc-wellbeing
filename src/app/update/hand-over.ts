import type { RegistryBackend } from "winui-svelte/app/activation";

import { SECOND_MS } from "#src/core/duration.ts";
import { executableOf, versionFolderOf } from "#src/core/release/release.ts";
import { autostartCommand, createAutostart } from "#src/host/system/autostart.ts";
import { markBadVersion } from "#src/host/update/bad-versions.ts";
import { startAndConfirm, startDetached } from "#src/host/update/detached.ts";

/** How long a new version has to keep running before it counts as started; winui-svelte's launcher waits as long */
export const START_GRACE_MS = 10 * SECOND_MS;

/** Start with Windows follows the app into the new version's folder */
function moveAutostart({
  registry,
  appFolder,
  root,
  version
}: {
  registry: RegistryBackend;
  appFolder: string;
  root: string;
  version: string;
}) {
  const current = createAutostart({
    registry,
    command: autostartCommand({
      executable: process.execPath,
      appFolder
    })
  });
  if (!current.isEnabled()) {
    return;
  }

  createAutostart({
    registry,
    command: autostartCommand({
      executable: executableOf({
        root,
        version
      }),
      appFolder: versionFolderOf({
        root,
        version
      })
    })
  }).setEnabled(true);
}

/**
 * Starts the staged version and watches it start; when it fails, it is marked bad, so it is never started or downloaded
 * again, Start with Windows stays on this version, and this version starts again instead
 */
async function startWithRollback({ root, version, current }: { root: string; version: string; current: string }) {
  const hasStarted = await startAndConfirm({
    program: executableOf({
      root,
      version
    }),
    args: [],
    graceMs: START_GRACE_MS
  });
  if (hasStarted) {
    return true;
  }

  markBadVersion({
    root,
    version
  });
  startDetached({
    program: executableOf({
      root,
      version: current
    }),
    args: []
  });
  return false;
}

/**
 * Runs after the app let go of its single instance, with a newer version staged: Start with Windows moves to it, and
 * when the user asked to restart, it starts, or this version comes back when it does not
 */
export async function handOverTo({
  registry,
  appFolder,
  root,
  version,
  current,
  shouldStart
}: {
  registry: RegistryBackend;
  appFolder: string;
  root: string;
  version: string;
  current: string;
  shouldStart: boolean;
}) {
  const target = {
    root,
    version
  };
  if (!shouldStart) {
    moveAutostart({
      registry,
      appFolder,
      ...target
    });
    return;
  }

  const hasStarted = await startWithRollback({
    ...target,
    current
  });
  if (hasStarted) {
    moveAutostart({
      registry,
      appFolder,
      ...target
    });
  }
}
