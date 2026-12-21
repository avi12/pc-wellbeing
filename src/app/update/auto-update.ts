import type { RegistryBackend } from "winui-svelte/app/activation";

import { DAY_MS } from "#src/core/duration.ts";
import { executableOf, installationOf, versionFolderOf } from "#src/core/release.ts";
import { autostartCommand, createAutostart } from "#src/host/system/autostart.ts";
import { createUpdateFeed } from "#src/host/update/update-feed.ts";

/**
 * An installed copy keeps itself current: it asks the feed on start and then daily, unpacks a newer version in the
 * background, and starts it the next time the app restarts, or at once from the tray's "Restart to update". A dev or
 * portable run never updates
 */
export function createAutoUpdate({
  appFolder,
  registry,
  onError
}: {
  appFolder: string;
  registry: RegistryBackend;
  onError(error: unknown): void;
}) {
  const installation = installationOf(appFolder);
  const feed = installation === undefined ? undefined : createUpdateFeed(installation);
  let stagedVersion: string | undefined;
  let shouldStartStaged = false;
  let timer: NodeJS.Timeout | undefined;

  async function check() {
    if (feed === undefined) {
      return;
    }

    try {
      stagedVersion = (await feed.stageNewer()) ?? stagedVersion;
    } catch (error) {
      onError(error);
    }
  }

  /** Start with Windows follows the app into the new version's folder */
  function moveAutostart({ root, version }: { root: string; version: string }) {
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

  return {
    start() {
      if (feed === undefined) {
        return;
      }

      feed.prune().catch(onError);
      check().catch(onError);
      timer = setInterval(() => {
        check().catch(onError);
      }, DAY_MS);
      timer.unref();
    },
    stop() {
      clearInterval(timer);
    },
    /** Whether a newer version is unpacked and waits for a restart */
    isReady: () => stagedVersion !== undefined,
    /** Marks the staged version to start once the app has quit; the caller then quits */
    requestRestart() {
      shouldStartStaged = stagedVersion !== undefined;
    },
    /** Runs after the app let go of its single instance: hands over to the staged version, if one waits */
    handOver() {
      const version = stagedVersion;
      const isWaiting = feed !== undefined && installation !== undefined && version !== undefined;
      if (!isWaiting) {
        return;
      }

      const target = {
        root: installation.root,
        version
      };
      moveAutostart(target);

      if (shouldStartStaged) {
        feed.start(version);
      }
    }
  };
}

/** The update check and the hand-over to a newer version */
export type AutoUpdate = ReturnType<typeof createAutoUpdate>;
