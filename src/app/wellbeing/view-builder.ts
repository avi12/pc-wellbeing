import { monthViewOf, yearPickerOf } from "#src/app/usage/month-view.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { monthStartOf } from "#src/core/usage/calendar/month.ts";
import { addDays, dayKeyOf, plainDateOf } from "#src/core/usage/week.ts";
import type { ViewState } from "#src/ui/view.ts";

import type { Selection, WellbeingParts } from "./parts.ts";
import { createScreenTimeView } from "./screen-time-view.ts";

const LISTED_DAYS = 28;

/** Builds the `ViewState` the window shows from the parts and what the window looks at */
export function createViewBuilder({
  parts,
  selection,
  requests
}: {
  parts: WellbeingParts;
  selection: Selection;
  /** What the host has asked of the window so far, each a count that goes up */
  requests: () => {
    focus: number;
    screenTime: number;
  };
}) {
  const {
    apps,
    history,
    insights,
    focus,
    installer,
    aiSummaries,
    insightsSetting,
    summarySource,
    displayLocale,
    weekRules,
    autostart,
    updates,
    now
  } = parts;

  const screenTime = createScreenTimeView({
    history,
    insights,
    rules: weekRules,
    now
  });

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
    const { focus: focusRequest, screenTime: screenTimeRequest } = requests();
    const firstDay = history.firstDay() ?? today;
    const shownMonth = selection.shownMonth ?? monthStartOf(selection.anchor ?? today);
    return {
      focusRequest,
      screenTimeRequest,
      today,
      firstDay,
      screenTime: screenTime(selection),
      month: monthViewOf({
        history,
        rules: weekRules,
        monthStart: shownMonth,
        today
      }),
      yearPicker: yearPickerOf({
        history,
        rules: weekRules,
        year: plainDateOf(shownMonth).year,
        firstDay,
        today
      }),
      isWeeklyReportOn: insightsSetting.isOn(),
      apps: listApps(),
      focus: focus.state(),
      model: installer.state(),
      isAiSummaryOn: aiSummaries.isOn(),
      summarySource: summarySource.get(),
      locale: displayLocale(),
      isAutostartEnabled: autostart.isEnabled(),
      update: updates.state()
    } satisfies ViewState;
  }

  // The period, the one before, the calendar and the app list read many of the same days: one build loads them once
  return () => history.sharing(readView);
}
