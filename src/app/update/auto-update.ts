import type { RegistryBackend } from "winui-svelte/app/activation";
import type { Release } from "winui-svelte/updater";

import { handOverTo } from "#src/app/update/hand-over.ts";
import { percentOf, percentSchema } from "#src/core/ai-model/model-status.ts";
import { HOUR_MS, isoTimeOf, MINUTE_MS } from "#src/core/duration.ts";
import type { IsoTime } from "#src/core/duration.ts";
import { installationOf } from "#src/core/release/release.ts";
import { UpdateStatus } from "#src/core/release/update-status.ts";
import type { UpdateState } from "#src/core/release/update-status.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";
import { createUpdateFeed } from "#src/host/update/update-feed.ts";

/** How often an installed copy asks the feed, as Edge Plus does */
const CHECK_EVERY_MS = 6 * HOUR_MS;
/** A check that failed, offline or a damaged download, is tried again sooner */
const RETRY_AFTER_MS = 30 * MINUTE_MS;

/** The message a failed check shows: an error's own message, or anything else thrown as text */
function messageOf(error: unknown) {
  const isError = error instanceof Error;
  return isError ? error.message : String(error);
}

/**
 * An installed copy keeps itself current: it asks the feed on start and every few hours, downloads a newer version in
 * the background, checks it against the SHA-256 the feed lists, unpacks it beside this one, and starts it the next time
 * the app restarts, or at once from "Restart to update". A version that fails to start is rolled back and skipped. A
 * dev or portable run never updates; the user can turn it off
 */
export function createAutoUpdate({
  appFolder,
  registry,
  setting,
  onChange,
  onError
}: {
  appFolder: string;
  registry: RegistryBackend;
  setting: SettingsStore["autoUpdate"];
  onChange(): void;
  onError(error: unknown): void;
}) {
  const installation = installationOf(appFolder);
  let status: UpdateStatus = UpdateStatus.CURRENT;
  let latest: Release | undefined;
  let stagedVersion: string | undefined;
  let percent = percentSchema.parse(0);
  let message: string | null = null;
  let checkedAt: IsoTime | null = null;
  let shouldStartStaged = false;
  let timer: NodeJS.Timeout | undefined;
  let isStarted = false;

  const feed =
    installation === undefined
      ? undefined
      : createUpdateFeed({
          ...installation,
          onBytes(received) {
            const next = percentOf({
              part: received,
              whole: latest?.size ?? 0
            });
            if (next !== percent) {
              percent = next;
              onChange();
            }
          }
        });

  function setStatus(next: UpdateStatus) {
    status = next;
    onChange();
  }

  function schedule(delayMs: number) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      check().catch(onError);
    }, delayMs);
    timer.unref();
  }

  async function lookAndStage() {
    if (feed === undefined) {
      return;
    }

    const release = await feed.findNewer();
    checkedAt = isoTimeOf(Temporal.Now.instant());
    const isNothingNew = release === undefined || release.version === stagedVersion;
    if (isNothingNew) {
      const isStaged = stagedVersion !== undefined;
      setStatus(isStaged ? UpdateStatus.READY : UpdateStatus.CURRENT);
      return;
    }

    latest = release;
    percent = percentSchema.parse(0);
    setStatus(UpdateStatus.DOWNLOADING);
    await feed.stage(release);
    stagedVersion = release.version;
    setStatus(UpdateStatus.READY);
  }

  async function check() {
    const isBusy = status === UpdateStatus.CHECKING || status === UpdateStatus.DOWNLOADING;
    const isWanted = feed !== undefined && setting.isOn() && isStarted && !isBusy;
    if (!isWanted) {
      return;
    }

    message = null;
    setStatus(UpdateStatus.CHECKING);
    try {
      await lookAndStage();
      schedule(CHECK_EVERY_MS);
    } catch (error) {
      onError(error);
      message = messageOf(error);
      setStatus(UpdateStatus.FAILED);
      schedule(RETRY_AFTER_MS);
    }
  }

  function statusShown() {
    if (installation === undefined) {
      return UpdateStatus.UNAVAILABLE;
    }

    // A version already downloaded still waits for a restart after updates are turned off
    const isOff = !setting.isOn() && stagedVersion === undefined;
    return isOff ? UpdateStatus.OFF : status;
  }

  return {
    start() {
      if (feed === undefined) {
        return;
      }

      isStarted = true;
      feed.prune().catch(onError);
      check().catch(onError);
    },
    stop() {
      isStarted = false;
      clearTimeout(timer);
    },
    /** Where updates stand, for the window */
    state() {
      return {
        status: statusShown(),
        isOn: setting.isOn(),
        current: installation?.version ?? null,
        latest: stagedVersion ?? latest?.version ?? null,
        percent,
        message,
        checkedAt
      } satisfies UpdateState;
    },
    /** Looks for a newer version now rather than at the next scheduled check */
    checkNow() {
      check().catch(onError);
    },
    /** Turns downloading newer versions on or off; turned on, it looks at once */
    setOn(isOn: boolean) {
      setting.set(isOn);

      if (!isOn) {
        clearTimeout(timer);
        onChange();
        return;
      }

      check().catch(onError);
    },
    /** Whether a newer version is unpacked and waits for a restart */
    isReady: () => stagedVersion !== undefined,
    /** Marks the staged version to start once the app has quit; the caller then quits */
    requestRestart() {
      shouldStartStaged = stagedVersion !== undefined;
    },
    /** Runs after the app let go of its single instance: hands over to the staged version, if one waits */
    async handOver() {
      const version = stagedVersion;
      const isWaiting = installation !== undefined && version !== undefined;
      if (!isWaiting) {
        return;
      }

      await handOverTo({
        registry,
        appFolder,
        root: installation.root,
        version,
        current: installation.version,
        shouldStart: shouldStartStaged
      });
    }
  };
}

/** The update check and the hand-over to a newer version */
export type AutoUpdate = ReturnType<typeof createAutoUpdate>;
