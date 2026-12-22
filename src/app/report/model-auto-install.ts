import { ModelStatus } from "#src/core/ai-model/model-status.ts";
import type { ModelState } from "#src/core/ai-model/model-status.ts";
import { MINUTE_MS } from "#src/core/duration.ts";
import { AutoInstallStep, autoInstallStepOf } from "#src/core/insights/model-auto-install.ts";
import type { ModelInstaller } from "#src/host/ai/local/model-installer.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

/** How often a waiting download looks at the connection again; Windows' change event does not reach the host */
const CHECK_INTERVAL_MS = MINUTE_MS;

/**
 * Brings the model to the PC without a click once AI summaries need it, through the same download (and the
 * writing of waiting summaries) the install button starts. It holds off over a metered connection, and after
 * the user stops a download until they change the setting, the writer or click install again
 */
export function createModelAutoInstall({
  installer,
  setting,
  source,
  isMetered,
  install,
  onChange,
  onError
}: {
  installer: ModelInstaller;
  setting: SettingsStore["aiSummaries"];
  source: SettingsStore["summarySource"];
  isMetered(): boolean;
  /** Downloads the model, then writes the summaries that waited for it */
  install(): Promise<void>;
  onChange(): void;
  onError(error: unknown): void;
}) {
  let isWaiting = false;
  let hasUserStopped = false;
  let timer: NodeJS.Timeout | undefined = undefined;

  function installQuietly() {
    hasUserStopped = false;
    install().catch(onError);
  }

  function check() {
    const step = autoInstallStepOf({
      isOn: setting.isOn(),
      source: source.get(),
      status: installer.state().status,
      hasUserStopped,
      isMetered: isMetered()
    });
    const isNowWaiting = step === AutoInstallStep.WAIT;
    if (isNowWaiting !== isWaiting) {
      isWaiting = isNowWaiting;
      onChange();
    }

    if (step === AutoInstallStep.START) {
      installQuietly();
    }
  }

  function checkQuietly() {
    try {
      check();
    } catch (error) {
      onError(error);
    }
  }

  return {
    /** Where the model stands, waiting for a connection that is not metered included */
    state() {
      const state = installer.state();
      const isShownWaiting = isWaiting && state.status === ModelStatus.MISSING;
      if (!isShownWaiting) {
        return state;
      }

      return {
        ...state,
        status: ModelStatus.WAITING
      } satisfies ModelState;
    },
    /** Looks again after the setting or the writer changed; a stop by the user no longer holds */
    recheck() {
      hasUserStopped = false;
      checkQuietly();
    },
    /** The user asked for the model: downloads it now, metered or not */
    installNow: installQuietly,
    /** The user stopped the download: it waits for them */
    cancel() {
      hasUserStopped = true;
      installer.cancel();
    },
    start() {
      checkQuietly();
      timer = setInterval(checkQuietly, CHECK_INTERVAL_MS);
      timer.unref();
    },
    stop() {
      clearInterval(timer);
    }
  };
}

export type ModelAutoInstall = ReturnType<typeof createModelAutoInstall>;
