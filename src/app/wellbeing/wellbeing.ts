import { Span } from "#src/core/usage/span/period.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { ActionKind } from "#src/ui/view.ts";
import type { Action, ViewState } from "#src/ui/view.ts";

import { createActionHandler } from "./action-handler.ts";
import type { Selection, WellbeingParts } from "./parts.ts";
import { createViewBuilder } from "./view-builder.ts";

type Listener = (view: ViewState) => void;

/** The app behind the window and the tray: it answers their actions, and what they show is its `view` */
export function createWellbeing({
  parts,
  quit,
  onError
}: {
  parts: WellbeingParts;
  quit(): void;
  onError(error: unknown): void;
}) {
  const listeners = new Set<Listener>();
  const selection: Selection = {
    span: Span.DAY,
    anchor: null,
    shownMonth: null
  };
  const requests = {
    focus: 0,
    screenTime: 0
  };
  const view = createViewBuilder({
    parts,
    selection,
    requests: () => requests
  });
  const apply = createActionHandler({
    parts,
    selection,
    onError
  });

  function publish() {
    if (listeners.size === 0) {
      return;
    }

    const next = view();
    for (const listener of listeners) {
      listener(next);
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
      requests.focus++;
      publish();
    },
    /** Puts the screen time page on the week that starts on `weekStart`, as a weekly report's notice asks */
    showWeek(weekStart: DayKey) {
      apply({
        kind: ActionKind.SHOW_PERIOD,
        span: Span.WEEK,
        day: weekStart
      });
      requests.screenTime++;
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

/** The app behind the window and the tray */
export type Wellbeing = ReturnType<typeof createWellbeing>;
