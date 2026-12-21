import type { Focus } from "#src/app/limits/focus.ts";
import type { WeeklyReports } from "#src/app/report/weekly-reports.ts";
import type { UsageHistory } from "#src/app/usage/usage-history.ts";
import type { LocaleName } from "#src/core/display-locale.ts";
import type { DayKey, WeekRules } from "#src/core/usage/week.ts";
import type { ModelInstaller } from "#src/host/ai/local/model-installer.ts";
import type { AppStore } from "#src/host/storage/app-store.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";
import type { Autostart } from "#src/host/system/autostart.ts";

/** What the app behind the window reads and changes */
export interface WellbeingParts {
  apps: AppStore;
  history: UsageHistory;
  weekly: WeeklyReports;
  focus: Focus;
  insightsSetting: SettingsStore["insights"];
  aiSummaries: SettingsStore["aiSummaries"];
  summarySource: SettingsStore["summarySource"];
  /** The locale the window shows dates and times in, as Windows' region has it now */
  displayLocale: () => LocaleName;
  /** The region's week, which the month calendar's rows follow */
  weekRules: WeekRules;
  installer: ModelInstaller;
  autostart: Autostart;
  now(): Temporal.ZonedDateTime;
}

/** The day and month the window looks at, which actions change and the view reads */
export interface Selection {
  /** Null is today, whichever day that is by now */
  pickedDay: DayKey | null;
  /** The month the calendar shows; null is the picked day's */
  shownMonth: DayKey | null;
}
