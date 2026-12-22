import path from "node:path";

import { createWindowsRegistry } from "winui-svelte/app/activation";
import { compareVersions, handleLifecycle, installedVersions, LifecycleEvent } from "winui-svelte/updater";

import { START_GRACE_MS } from "#src/app/update/hand-over.ts";
import { EXECUTABLE_NAME } from "#src/core/release/product.ts";
import { executableOf, installationOf, installRootIn } from "#src/core/release/release.ts";
import { createAutostart } from "#src/host/system/autostart.ts";
import { isBadVersion, markBadVersion } from "#src/host/update/bad-versions.ts";
import { startAndConfirm, startDetached } from "#src/host/update/detached.ts";
import { copyIntoRoot, registerInstall, releaseVersionOf, removeInstall } from "#src/host/update/installation.ts";

/** Runs a release build where it was unpacked, without installing it */
const PORTABLE_FLAG = "--portable";

/** Add or remove programs runs the installed program with `--uninstall`: the Run key and the install go, the usage data stays */
async function handleUninstall({ args, appFolder }: { args: readonly string[]; appFolder: string }) {
  return handleLifecycle({
    argv: args,
    handlers: {
      [LifecycleEvent.UNINSTALL]() {
        createAutostart({
          registry: createWindowsRegistry(),
          command: ""
        }).setEnabled(false);
        const installation = installationOf(appFolder);
        if (installation !== undefined) {
          removeInstall(installation.root);
        }
      }
    }
  });
}

/**
 * An older installed version started from an old shortcut hands over to the newest one unpacked beside it that has
 * not failed before. When that one fails to start too, it is marked bad and this version carries on
 */
async function handOverToNewest({ root, version, args }: { root: string; version: string; args: readonly string[] }) {
  const newest = (await installedVersions(root)).find(
    installed =>
      !isBadVersion({
        root,
        version: installed
      })
  );
  const isNewer =
    newest !== undefined &&
    compareVersions({
      left: newest,
      right: version
    }) > 0;
  if (!isNewer) {
    return false;
  }

  const hasStarted = await startAndConfirm({
    program: executableOf({
      root,
      version: newest
    }),
    args,
    graceMs: START_GRACE_MS
  });
  if (!hasStarted) {
    markBadVersion({
      root,
      version: newest
    });
  }

  return hasStarted;
}

/** A release build started from where its setup unpacked it installs itself for this user and starts the installed copy */
async function installSelf({ appFolder, args }: { appFolder: string; args: readonly string[] }) {
  const version = await releaseVersionOf(appFolder);
  const isSetup =
    version !== undefined && path.basename(process.execPath) === EXECUTABLE_NAME && !args.includes(PORTABLE_FLAG);
  if (!isSetup) {
    return false;
  }

  const root = installRootIn(process.env["LOCALAPPDATA"] ?? "");
  await copyIntoRoot({
    appFolder,
    root,
    version
  });
  registerInstall({
    root,
    version
  });
  startDetached({
    program: executableOf({
      root,
      version
    }),
    args: []
  });
  return true;
}

/**
 * What happens before the app claims its single instance: an uninstall, a hand-over to a newer installed version, or
 * the setup's first start. True when this process has nothing left to do and exits
 */
export async function runInstallSteps({
  args,
  appFolder,
  isDev
}: {
  args: readonly string[];
  appFolder: string;
  isDev: boolean;
}) {
  if (isDev) {
    return false;
  }

  if (
    await handleUninstall({
      args,
      appFolder
    })
  ) {
    return true;
  }

  const installation = installationOf(appFolder);
  if (installation === undefined) {
    return installSelf({
      appFolder,
      args
    });
  }

  if (
    await handOverToNewest({
      ...installation,
      args
    })
  ) {
    return true;
  }

  // The Start menu shortcut and Add or remove programs follow the version that runs
  registerInstall(installation);
  return false;
}
