import path from "node:path";

import { createWindowsRegistry } from "winui-svelte/app/activation";
import { balloons, createStandaloneTray, themedIcon } from "winui-svelte/tray/standalone";

import { createAppGuard } from "#src/app/limits/app-guard.ts";
import { createFocus } from "#src/app/limits/focus.ts";
import { noticeText } from "#src/app/limits/notice-text.ts";
import type { TrayNotice } from "#src/app/limits/notice-text.ts";
import { createWeekReader } from "#src/app/report/week-reader.ts";
import { createWeeklyReports } from "#src/app/report/weekly-reports.ts";
import { createAutoUpdate } from "#src/app/update/auto-update.ts";
import { createFrontAppReader } from "#src/app/usage/front-app.ts";
import { createUsageHistory } from "#src/app/usage/usage-history.ts";
import { createUsageRecorder } from "#src/app/usage/usage-recorder.ts";
import { createTrayMenu } from "#src/app/window/tray-menu.ts";
import { createWindowSession } from "#src/app/window/window-session.ts";
import { isoTimeOf, SECOND_MS } from "#src/core/duration.ts";
import { PRODUCT_NAME } from "#src/core/product.ts";
import { createCopilot } from "#src/host/ai/copilot/copilot.ts";
import { modelPathsIn } from "#src/host/ai/local/model-assets.ts";
import { createModelInstaller } from "#src/host/ai/local/model-installer.ts";
import { createSummarizer } from "#src/host/ai/local/summarizer.ts";
import { createSummaryWriter } from "#src/host/ai/summary-writer.ts";
import { createAppStore } from "#src/host/storage/app-store.ts";
import { iconFolderOf, modelFolderOf } from "#src/host/storage/data-folder.ts";
import type { DataFolder } from "#src/host/storage/data-folder.ts";
import { openDatabase } from "#src/host/storage/database.ts";
import { createEventStore } from "#src/host/storage/event-store.ts";
import { createReportStore } from "#src/host/storage/report-store.ts";
import { createSettingsStore } from "#src/host/storage/settings-store.ts";
import { autostartCommand, createAutostart } from "#src/host/system/autostart.ts";
import { createMinimizer } from "#src/host/system/minimize.ts";
import { createRegion } from "#src/host/system/region.ts";
import { writeTrayIcons } from "#src/host/system/icons/tray-icons.ts";
import { createAppDetailsReader } from "#src/host/tracking/apps/app-details.ts";
import { createFrontWindowReader } from "#src/host/tracking/front-window.ts";
import { createNotificationReader } from "#src/host/tracking/notifications.ts";
import { createPresenceReader } from "#src/host/tracking/presence.ts";
import { createLockReader } from "#src/host/tracking/session-lock.ts";
import { ActionKind } from "#src/ui/view.ts";

import { createWellbeing } from "./wellbeing.ts";

/**
 * How often Windows' region settings are read again. Windows announces a change only to window procedures, which the host
 * has none of, and a read is two registry values, so a slow look is the cheap way to follow it
 */
const REGION_CHECK_MS = 30 * SECOND_MS;

function logError(error: unknown) {
  const text = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.stderr.write(`${isoTimeOf(Temporal.Now.instant())} ${text}\n`);
}

function now() {
  return Temporal.Now.zonedDateTimeISO();
}

/** Puts the parts together and starts them: the one place that knows them all */
export function startHost({
  dataFolder,
  appFolder,
  isDev
}: {
  dataFolder: DataFolder;
  appFolder: string;
  isDev: boolean;
}) {
  const { promise: done, resolve: quit } = Promise.withResolvers<void>();
  const registry = createWindowsRegistry();
  const database = openDatabase(dataFolder);
  const apps = createAppStore(database);
  const events = createEventStore(database);
  const settings = createSettingsStore(database);
  const region = createRegion(registry);
  const { rules } = region;
  const modelPaths = modelPathsIn(modelFolderOf(dataFolder));
  const history = createUsageHistory({
    events,
    now
  });
  const focus = createFocus({
    setting: settings.focus,
    now
  });
  const autostart = createAutostart({
    registry,
    command: autostartCommand({
      executable: process.execPath,
      appFolder
    })
  });
  const updates = createAutoUpdate({
    appFolder,
    registry,
    onError: logError
  });
  const installer = createModelInstaller({
    paths: modelPaths,
    onChange: () => wellbeing.publish()
  });

  function notify(notice: TrayNotice) {
    tray.notify({
      ...notice,
      isSilent: true
    });
  }

  const weekly = createWeeklyReports({
    reader: createWeekReader({
      history,
      apps,
      rules,
      now
    }),
    reports: createReportStore(database),
    setting: settings.insights,
    installer,
    writer: createSummaryWriter({
      setting: settings.aiSummaries,
      source: settings.summarySource,
      isLocalModelReady: installer.isReady,
      local: createSummarizer({
        paths: modelPaths,
        installed: installer.installed
      }),
      copilot: createCopilot({
        pause: settings.copilotPause,
        now
      })
    }),
    rules,
    notify,
    onChange: () => wellbeing.publish(),
    onError: logError,
    now
  });
  const wellbeing = createWellbeing({
    apps,
    history,
    weekly,
    focus,
    insightsSetting: settings.insights,
    aiSummaries: settings.aiSummaries,
    summarySource: settings.summarySource,
    displayLocale: region.displayLocale,
    weekRules: rules,
    installer,
    autostart,
    quit,
    onError: logError,
    now
  });
  const session = createWindowSession({
    // Under `bun run dev` the window serves the sources and swaps saved files in place
    processPath: isDev
      ? path.join(appFolder, "..", "src", "window", "window-dev.ts")
      : path.join(appFolder, "window-process.js"),
    wellbeing,
    onError: logError
  });
  const recorder = createUsageRecorder({
    events,
    notifications: createNotificationReader(process.env["LOCALAPPDATA"] ?? ""),
    readFrontApp: createFrontAppReader({
      apps,
      iconFolder: iconFolderOf(dataFolder),
      readFrontWindow: createFrontWindowReader(),
      detailsOf: createAppDetailsReader(),
      isOwnProcess: session.isWindowProcess
    }),
    isSomeoneHere: createPresenceReader(),
    isLocked: createLockReader(),
    onUse: createAppGuard({
      apps,
      history,
      focus,
      minimize: createMinimizer(),
      tell: message => notify(noticeText(message)),
      now
    }),
    onSave: wellbeing.publish,
    onError: logError
  });
  const tray = createStandaloneTray({
    icon: writeTrayIcons(iconFolderOf(dataFolder)),
    tooltip: PRODUCT_NAME,
    onclick: session.show,
    onballoonclick: session.show,
    menu: createTrayMenu({
      open: session.show,
      switches: [
        {
          id: "focus",
          label: "Focus mode",
          isOn: focus.isOn,
          toggle: () =>
            wellbeing.handle({
              kind: ActionKind.SET_FOCUS,
              isOn: !focus.isOn()
            })
        },
        {
          id: "insights",
          label: "Make a report every week",
          isOn: settings.insights.isOn,
          toggle: () =>
            wellbeing.handle({
              kind: ActionKind.SET_INSIGHTS,
              isEnabled: !settings.insights.isOn()
            })
        },
        {
          id: "startup",
          label: "Start with Windows",
          isOn: autostart.isEnabled,
          toggle: () =>
            wellbeing.handle({
              kind: ActionKind.SET_AUTOSTART,
              isEnabled: !autostart.isEnabled()
            })
        }
      ],
      update: {
        isReady: updates.isReady,
        restart() {
          updates.requestRestart();
          quit();
        }
      },
      quit
    }),
    extras: [balloons, themedIcon]
  });

  recorder.start();
  weekly.job.start();
  updates.start();
  // A changed region changes how dates read and where the week starts: the window shows it at once
  const regionTimer = setInterval(() => {
    if (region.refresh()) {
      wellbeing.publish();
    }
  }, REGION_CHECK_MS);
  regionTimer.unref();

  return {
    done,
    show: session.show,
    /** Sends the window the state again, as the code that builds it is now */
    republish: wellbeing.publish,
    /** After the single instance is released: starts a newer version the user asked for, and moves Start with Windows to it */
    handOver: updates.handOver,
    stop() {
      updates.stop();
      weekly.job.stop();
      recorder.stop();
      clearInterval(regionTimer);
      session.close();
      tray.remove();
      database.close();
    }
  };
}
