import type { Focus } from "#src/app/limits/focus.ts";
import type { WeeklyReports } from "#src/app/report/weekly-reports.ts";
import { monthViewOf } from "#src/app/usage/month-view.ts";
import type { UsageHistory } from "#src/app/usage/usage-history.ts";
import type { LocaleName } from "#src/core/display-locale.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { monthStartOf } from "#src/core/usage/calendar/month.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import { addDays, dayKeyOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { ModelInstaller } from "#src/host/ai/local/model-installer.ts";
import type { AppStore } from "#src/host/storage/app-store.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";
import type { Autostart } from "#src/host/system/autostart.ts";
import { ActionKind } from "#src/ui/view.ts";
import type { Action, ViewState } from "#src/ui/view.ts";

const LISTED_DAYS = 28;

type Listener = (view: ViewState) => void;

/** The app behind the window and the tray: it answers their actions, and what they show is its `view` */
export function createWellbeing({
  apps,
  history,
  weekly,
  focus,
  insightsSetting,
  aiSummaries,
  summarySource,
  displayLocale,
  weekRules,
  installer,
  autostart,
  quit,
  onError,
  now
}: {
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
  quit(): void;
  onError(error: unknown): void;
  now(): Temporal.ZonedDateTime;
}) {
  const listeners = new Set<Listener>();
  // Null is today, whichever day that is by now
  let pickedDay: DayKey | null = null;
  // The month the calendar shows; null is the picked day's
  let shownMonth: DayKey | null = null;
  let focusRequest = 0;

  function listApps() {
    const today = dayKeyOf(now());
    const times = new Map<AppId, number>();
    const rows = history.between({
      from: addDays({
        dayKey: today,
        count: -LISTED_DAYS
      }),
      to: today
    });
    for (const { appId, milliseconds } of rows) {
      times.set(appId, (times.get(appId) ?? 0) + milliseconds);
    }
    return apps
      .all()
      .map(({ id, name, icon, category, rules }) => ({
        id,
        name,
        icon,
        category,
        rules,
        milliseconds: times.get(id) ?? 0
      }))
      .toSorted((first, second) => second.milliseconds - first.milliseconds);
  }

  function readView() {
    const today = dayKeyOf(now());
    return {
      focusRequest,
      today,
      firstDay: history.firstDay() ?? today,
      day: history.day(pickedDay ?? today),
      month: monthViewOf({
        history,
        rules: weekRules,
        monthStart: shownMonth ?? monthStartOf(pickedDay ?? today),
        today
      }),
      weekly: weekly.view(),
      apps: listApps(),
      focus: focus.state(),
      model: installer.state(),
      isAiSummaryOn: aiSummaries.isOn(),
      summarySource: summarySource.get(),
      locale: displayLocale(),
      isAutostartEnabled: autostart.isEnabled()
    } satisfies ViewState;
  }

  // The day, the month, the week and the app list read many of the same days: one publish loads them once
  function view() {
    return history.sharing(readView);
  }

  function publish() {
    if (listeners.size === 0) {
      return;
    }

    const next = view();
    for (const listener of listeners) {
      listener(next);
    }
  }

  function runQuietly(work: Promise<void>) {
    work.catch(onError);
  }

  function apply(action: Exclude<Action, { kind: typeof ActionKind.QUIT }>) {
    switch (action.kind) {
      case ActionKind.SELECT_DAY:
        pickedDay = action.day === dayKeyOf(now()) ? null : action.day;
        shownMonth = null;
        break;
      case ActionKind.SHOW_MONTH:
        shownMonth = monthStartOf(action.monthStart);
        break;
      case ActionKind.SELECT_WEEK:
        weekly.select(action.weekStart);
        break;
      case ActionKind.REWRITE_SUMMARY:
        runQuietly(weekly.rewriteSummary());
        break;
      case ActionKind.INSTALL_MODEL:
        runQuietly(weekly.installModel());
        break;
      case ActionKind.CANCEL_INSTALL:
        installer.cancel();
        break;
      case ActionKind.SET_CATEGORY:
        apps.setCategory(action);
        break;
      case ActionKind.SET_RULES:
        apps.changeRules(action);
        break;
      case ActionKind.SET_FOCUS:
        focus.set(action.isOn);
        break;
      case ActionKind.TAKE_BREAK:
        focus.takeBreak();
        break;
      case ActionKind.SET_INSIGHTS:
        insightsSetting.set(action.isEnabled);
        runQuietly(weekly.job.check());
        break;
      case ActionKind.SET_AI_SUMMARIES:
        aiSummaries.set(action.isOn);
        // A report waiting for a writer may have one now
        runQuietly(weekly.job.check());
        break;
      case ActionKind.SET_SUMMARY_SOURCE:
        summarySource.set(action.source);
        // A report waiting for a writer may have one now
        runQuietly(weekly.job.check());
        break;
      case ActionKind.SET_AUTOSTART:
        autostart.setEnabled(action.isEnabled);
        break;
    }
  }

  return {
    view,
    publish,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    requestFocus() {
      focusRequest++;
      publish();
    },
    handle(action: Action) {
      if (action.kind === ActionKind.QUIT) {
        quit();
        return;
      }

      apply(action);
      publish();
    }
  };
}

export type Wellbeing = ReturnType<typeof createWellbeing>;
