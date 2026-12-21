import { monthStartOf } from "#src/core/usage/calendar/month.ts";
import { isInPeriod } from "#src/core/usage/span/period.ts";
import { periodOf } from "#src/core/usage/span/span-tools.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import { ActionKind } from "#src/ui/view.ts";
import type { Action } from "#src/ui/view.ts";

import type { Selection, WellbeingParts } from "./parts.ts";
import { weekOfSelection } from "./screen-time-view.ts";

// Quit the host answers itself
type StateAction = Exclude<Action, { kind: typeof ActionKind.QUIT }>;

/** Applies the window's and the tray's actions to the parts and to what the window looks at */
export function createActionHandler({
  parts,
  selection,
  onError
}: {
  parts: WellbeingParts;
  selection: Selection;
  onError(error: unknown): void;
}) {
  const { apps, weekly, focus, installer, insightsSetting, aiSummaries, summarySource, autostart, weekRules, now } =
    parts;

  function runQuietly(work: Promise<void>) {
    work.catch(onError);
  }

  return (action: StateAction) => {
    switch (action.kind) {
      case ActionKind.SHOW_PERIOD: {
        // The period that holds today follows today on when the day changes
        const isCurrent = isInPeriod({
          period: periodOf({
            span: action.span,
            day: action.day,
            rules: weekRules
          }),
          day: dayKeyOf(now())
        });
        selection.span = action.span;
        selection.anchor = isCurrent ? null : action.day;
        selection.shownMonth = null;
        break;
      }
      case ActionKind.SHOW_MONTH:
        selection.shownMonth = monthStartOf(action.monthStart);
        break;
      case ActionKind.REWRITE_SUMMARY:
        runQuietly(
          weekly.rewriteSummary(
            weekOfSelection({
              selection,
              rules: weekRules,
              today: dayKeyOf(now())
            })
          )
        );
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
  };
}
