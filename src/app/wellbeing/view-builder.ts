import { monthViewOf } from "#src/app/usage/month-view.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { monthStartOf } from "#src/core/usage/calendar/month.ts";
import { addDays, dayKeyOf } from "#src/core/usage/week.ts";
import type { ViewState } from "#src/ui/view.ts";

import type { Selection, WellbeingParts } from "./parts.ts";

const LISTED_DAYS = 28;

/** Builds the `ViewState` the window shows from the parts and what the window looks at */
export function createViewBuilder({
  parts,
  selection,
  focusRequest
}: {
  parts: WellbeingParts;
  selection: Selection;
  focusRequest: () => number;
}) {
  const {
    apps,
    history,
    weekly,
    focus,
    installer,
    aiSummaries,
    summarySource,
    displayLocale,
    weekRules,
    autostart,
    now
  } = parts;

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
    const day = selection.pickedDay ?? today;
    return {
      focusRequest: focusRequest(),
      today,
      firstDay: history.firstDay() ?? today,
      day: history.day(day),
      month: monthViewOf({
        history,
        rules: weekRules,
        monthStart: selection.shownMonth ?? monthStartOf(day),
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

  // The day, the month, the week and the app list read many of the same days: one build loads them once
  return () => history.sharing(readView);
}
