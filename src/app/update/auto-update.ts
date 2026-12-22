import type { RegistryBackend } from "winui-svelte/app/activation";
import type { Release } from "winui-svelte/updater";

import { createRepeatingCheck } from "#src/app/repeating-check.ts";
import { handOverTo } from "#src/app/update/hand-over.ts";
import { percentOf, percentSchema } from "#src/core/ai-model/model-status.ts";
import { HOUR_MS, isoTimeOf, MINUTE_MS } from "#src/core/duration.ts";
import type { IsoTime } from "#src/core/duration.ts";
import { installationOf } from "#src/core/release/release.ts";
import { UpdateStatus } from "#src/core/release/update-status.ts";
import type { UpdateState } from "#src/core/release/update-status.ts";
import { SOURCE_VERSION } from "#src/core/release/version.ts";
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
 * the app restarts, or at once from "Restart to update". A version that fails to start is rolled back and skipped. The
 * user can turn that off and check by hand instead. A dev or portable run checks too, but leaves installing to the user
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
  const isInstalled = installation !== undefined;
  const current = installation?.version ?? SOURCE_VERSION;
  /** Null until something was looked for: `restingStatus` then says where updates stand */
  let status: UpdateStatus | null = null;
  let latest: Release | undefined;
  let stagedVersion: string | undefined;
  let percent = percentSchema.parse(0);
  let message: string | null = null;
  let checkedAt: IsoTime | null = null;
  let shouldStartStaged = false;
  /** When it checks again by itself; null before the first check, which is then due at once */
  let nextCheckAt: IsoTime | null = null;
  let isStarted = false;

  const feed = createUpdateFeed({
    root: installation?.root ?? appFolder,
    version: current,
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

  function isBusy() {
    return status === UpdateStatus.CHECKING || status === UpdateStatus.DOWNLOADING;
  }

  function restingStatus() {
    return setting.isOn() ? UpdateStatus.CURRENT : UpdateStatus.OFF;
  }

  function setStatus(next: UpdateStatus) {
    status = next;
    onChange();
  }

  function planNextCheck(delayMs: number) {
    nextCheckAt = isoTimeOf(Temporal.Now.instant().add({ milliseconds: delayMs }));
    onChange();
  }

  async function lookAndStage() {
    const release = await feed.findNewer();
    checkedAt = isoTimeOf(Temporal.Now.instant());
    const isNothingNew = release === undefined || release.version === stagedVersion;
    if (isNothingNew) {
      const isStaged = stagedVersion !== undefined;
      setStatus(isStaged ? UpdateStatus.READY : UpdateStatus.CURRENT);
      return;
    }

    latest = release;

    if (!isInstalled) {
      setStatus(UpdateStatus.AVAILABLE);
      return;
    }

    percent = percentSchema.parse(0);
    setStatus(UpdateStatus.DOWNLOADING);
    await feed.stage(release);
    stagedVersion = release.version;
    setStatus(UpdateStatus.READY);
  }

  async function check() {
    const canCheck = isStarted && !isBusy();
    if (!canCheck) {
      return;
    }

    message = null;
    setStatus(UpdateStatus.CHECKING);
    try {
      await lookAndStage();
      planNextCheck(CHECK_EVERY_MS);
    } catch (error) {
      onError(error);
      message = messageOf(error);
      setStatus(UpdateStatus.FAILED);
      planNextCheck(RETRY_AFTER_MS);
    }
  }

  async function checkIfDue() {
    const isAhead = nextCheckAt !== null && Temporal.Instant.compare(Temporal.Now.instant(), nextCheckAt) < 0;
    const isDue = setting.isOn() && !isAhead;
    if (isDue) {
      await check();
    }
  }

  const repeatingCheck = createRepeatingCheck({
    check: checkIfDue,
    onError
  });

  return {
    start() {
      isStarted = true;

      if (isInstalled) {
        feed.prune().catch(onError);
      }

      repeatingCheck.start();
    },
    stop() {
      isStarted = false;
      repeatingCheck.stop();
    },
    /** Where updates stand, for the window */
    state() {
      return {
        status: status ?? restingStatus(),
        isOn: setting.isOn(),
        current,
        latest: stagedVersion ?? latest?.version ?? null,
        percent,
        message,
        checkedAt,
        nextCheckAt: setting.isOn() ? nextCheckAt : null
      } satisfies UpdateState;
    },
    /** Looks for a newer version now, also while updates are turned off; an installed copy downloads what it finds */
    checkNow() {
      check().catch(onError);
    },
    /** Turns downloading newer versions on or off; turned on, it looks at once */
    setOn(isOn: boolean) {
      setting.set(isOn);
      nextCheckAt = null;

      if (isOn) {
        onChange();
        checkIfDue().catch(onError);
        return;
      }

      // A download that is running, or waits for a restart, is still the user's to finish
      const isSettled = !isBusy() && stagedVersion === undefined;
      if (isSettled) {
        status = null;
      }

      onChange();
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
