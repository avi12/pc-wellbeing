import { monthStartOf } from "#src/core/usage/calendar/month.ts";
import { isInPeriod } from "#src/core/usage/span/period.ts";
import { periodOf } from "#src/core/usage/span/span-tools.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import { ActionKind } from "#src/ui/view.ts";
import type { ActionOf } from "#src/ui/view.ts";

import type { Selection, WellbeingParts } from "./parts.ts";
import { periodOfSelection } from "./screen-time-view.ts";

/** Applies the window's and the tray's actions to the parts and to what the window looks at */
export function createActionHandler({
  parts,
  selection,
  quit,
  onError
}: {
  parts: WellbeingParts;
  selection: Selection;
  quit(): void;
  onError(error: unknown): void;
}) {
  const {
    apps,
    insights,
    focus,
    model,
    insightsSetting,
    aiSummaries,
    summarySource,
    autostart,
    updates,
    weekRules,
    now
  } = parts;

  /** The period the screen time page shows, as of today */
  function shownPeriod() {
    return periodOfSelection({
      selection,
      rules: weekRules,
      today: dayKeyOf(now())
    });
  }

  function runQuietly(work: Promise<void>) {
    work.catch(onError);
  }

  function onWriterChanged() {
    model.recheck();
    runQuietly(insights.job.check().then(insights.writeWaitingSummaries));
  }

  /** What each action does; a new kind fails to compile until it is here */
  const handlers: { [Kind in ActionKind]: (action: ActionOf<Kind>) => void } = {
    [ActionKind.SHOW_PERIOD](action) {
      const shouldFollowToday = isInPeriod({
        period: periodOf({
          span: action.span,
          day: action.day,
          rules: weekRules
        }),
        day: dayKeyOf(now())
      });
      selection.span = action.span;
      selection.anchor = shouldFollowToday ? null : action.day;
      selection.shownMonth = null;
    },
    [ActionKind.SHOW_MONTH](action) {
      selection.shownMonth = monthStartOf(action.monthStart);
    },
    [ActionKind.REWRITE_SUMMARY]() {
      runQuietly(insights.rewriteSummary(shownPeriod()));
    },
    [ActionKind.CANCEL_SUMMARY]() {
      insights.cancelSummary(shownPeriod());
    },
    [ActionKind.INSTALL_MODEL]() {
      model.installNow();
    },
    [ActionKind.CANCEL_INSTALL]() {
      model.cancel();
    },
    [ActionKind.SET_CATEGORY](action) {
      apps.setCategory(action);
    },
    [ActionKind.SET_RULES](action) {
      apps.changeRules(action);
    },
    [ActionKind.SET_FOCUS](action) {
      focus.set(action.isOn);
    },
    [ActionKind.TAKE_BREAK]() {
      focus.takeBreak();
    },
    [ActionKind.SET_INSIGHTS](action) {
      insightsSetting.set(action.isEnabled);
      runQuietly(insights.job.check());
    },
    [ActionKind.SET_AI_SUMMARIES](action) {
      aiSummaries.set(action.isOn);
      onWriterChanged();
    },
    [ActionKind.SET_SUMMARY_SOURCE](action) {
      summarySource.set(action.source);
      onWriterChanged();
    },
    [ActionKind.SET_AUTOSTART](action) {
      autostart.setEnabled(action.isEnabled);
    },
    [ActionKind.SET_AUTO_UPDATE](action) {
      updates.setOn(action.isOn);
    },
    [ActionKind.CHECK_FOR_UPDATE]() {
      updates.checkNow();
    },
    [ActionKind.RESTART_TO_UPDATE]() {
      if (!updates.isReady()) {
        return;
      }

      updates.requestRestart();
      quit();
    },
    [ActionKind.QUIT]: quit
  };

  return <Kind extends ActionKind>(action: ActionOf<Kind>) => {
    handlers[action.kind](action);
  };
}
