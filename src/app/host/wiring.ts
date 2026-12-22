import path from "node:path";

import { createWindowsRegistry } from "winui-svelte/app/activation";

import { createAppGuard } from "#src/app/limits/app-guard.ts";
import { createFocus } from "#src/app/limits/focus.ts";
import { noticeText } from "#src/app/limits/notice-text.ts";
import type { TrayNotice } from "#src/app/limits/notice-text.ts";
import { createInsights } from "#src/app/report/insights.ts";
import { createModelAutoInstall } from "#src/app/report/model-auto-install.ts";
import { createPeriodReader } from "#src/app/report/period-reader.ts";
import { createAutoUpdate } from "#src/app/update/auto-update.ts";
import { createCacheRegistry } from "#src/app/usage/finished-days.ts";
import { createFrontAppReader } from "#src/app/usage/front-app.ts";
import { createMemoryWatch } from "#src/app/usage/memory-watch.ts";
import { createUsageHistory } from "#src/app/usage/usage-history.ts";
import { createUsageRecorder } from "#src/app/usage/usage-recorder.ts";
import type { WellbeingParts } from "#src/app/wellbeing/parts.ts";
import { createWellbeing } from "#src/app/wellbeing/wellbeing.ts";
import { createWindowSession } from "#src/app/window/window-session.ts";
import { isoTimeOf } from "#src/core/duration.ts";
import type { Period } from "#src/core/usage/span/period.ts";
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
import { writeTrayIcons } from "#src/host/system/icons/tray-icons.ts";
import { readMemory } from "#src/host/system/memory.ts";
import { createMinimizer } from "#src/host/system/minimize.ts";
import { isConnectionMetered } from "#src/host/system/network-cost.ts";
import { createRegion } from "#src/host/system/region.ts";
import { createAppDetailsReader } from "#src/host/tracking/apps/app-details.ts";
import { createFrontWindowReader } from "#src/host/tracking/front-window.ts";
import { createNotificationReader } from "#src/host/tracking/notifications.ts";
import { createPresenceReader } from "#src/host/tracking/presence.ts";
import { createLockReader } from "#src/host/tracking/session-lock.ts";

import { createHostTray } from "./tray.ts";

/** The window process under `bun run dev`, which serves the sources and swaps saved files in place */
const DEV_WINDOW_PATH = ["..", "src", "window", "window-dev.ts"];
const WINDOW_PATH = "window-process.js";

function logError(error: unknown) {
  const text = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.stderr.write(`${isoTimeOf(Temporal.Now.instant())} ${text}\n`);
}

function now() {
  return Temporal.Now.zonedDateTimeISO();
}

/** Builds every part of the host and connects them, starting none: the one place that knows them all */
export function wireHost({
  dataFolder,
  appFolder,
  isDev,
  quit
}: {
  dataFolder: DataFolder;
  appFolder: string;
  isDev: boolean;
  quit(): void;
}) {
  const registry = createWindowsRegistry();
  const database = openDatabase(dataFolder);
  const apps = createAppStore(database);
  const events = createEventStore(database);
  const settings = createSettingsStore(database);
  const region = createRegion(registry);
  const { rules } = region;
  const modelPaths = modelPathsIn(modelFolderOf(dataFolder));
  const caches = createCacheRegistry();
  const history = createUsageHistory({
    events,
    caches,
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
    setting: settings.autoUpdate,
    onChange: () => wellbeing.publish(),
    onError: logError
  });
  const installer = createModelInstaller({
    paths: modelPaths,
    onChange: () => wellbeing.publish()
  });

  // The period of the report the last notice told of, opened when it is clicked; any other notice clears it
  let reportedPeriod: Period | null = null;

  function notify(notice: TrayNotice) {
    reportedPeriod = null;
    tray.notify({
      ...notice,
      isSilent: true
    });
  }

  const insights = createInsights({
    reader: createPeriodReader({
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
    notifyReport({ notice, period }) {
      notify(notice);
      reportedPeriod = period;
    },
    onChange: () => wellbeing.publish(),
    onError: logError,
    now
  });
  const model = createModelAutoInstall({
    installer,
    setting: settings.aiSummaries,
    source: settings.summarySource,
    isMetered: isConnectionMetered,
    install: () => insights.installModel(),
    onChange: () => wellbeing.publish(),
    onError: logError
  });
  const parts: WellbeingParts = {
    apps,
    history,
    insights,
    focus,
    insightsSetting: settings.insights,
    aiSummaries: settings.aiSummaries,
    summarySource: settings.summarySource,
    displayLocale: region.displayLocale,
    weekRules: rules,
    model,
    autostart,
    updates,
    now
  };
  const wellbeing = createWellbeing({
    parts,
    quit,
    onError: logError
  });
  const session = createWindowSession({
    processPath: isDev ? path.join(appFolder, ...DEV_WINDOW_PATH) : path.join(appFolder, WINDOW_PATH),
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
  const tray = createHostTray({
    icon: writeTrayIcons(iconFolderOf(dataFolder)),
    session,
    wellbeing,
    parts,
    openNotice() {
      if (reportedPeriod !== null) {
        wellbeing.showPeriod(reportedPeriod);
      }

      session.show();
    },
    updates,
    quit
  });

  return {
    database,
    region,
    memory: createMemoryWatch({
      caches,
      read: readMemory
    }),
    insights,
    model,
    updates,
    wellbeing,
    session,
    recorder,
    tray
  };
}
