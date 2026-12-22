import type { Insights } from "#src/app/report/insights.ts";
import type { UsageHistory } from "#src/app/usage/usage-history.ts";
import { changesOf, figuresOf, summarizePeriod } from "#src/core/usage/span/period-summary.ts";
import type { PeriodFigures } from "#src/core/usage/span/period-summary.ts";
import { isInPeriod, measuredDaysOf } from "#src/core/usage/span/period.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { periodOf, shiftPeriod } from "#src/core/usage/span/span-tools.ts";
import { hasExtra, SpanExtra } from "#src/core/usage/span/spans.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import type { DayKey, WeekRules } from "#src/core/usage/week.ts";

import type { Selection } from "./parts.ts";

const NO_FIGURES: PeriodFigures = {
  milliseconds: 0,
  average: 0,
  unlocks: 0,
  notifications: 0
};

/** The period a selection shows: of its span, around its day, or today when it follows today */
export function periodOfSelection({
  selection,
  rules,
  today
}: {
  selection: Selection;
  rules: WeekRules;
  today: DayKey;
}) {
  return periodOf({
    span: selection.span,
    day: selection.anchor ?? today,
    rules
  });
}

/** Builds what the screen time page shows of the selected period, and of the one before to set it against */
export function createScreenTimeView({
  history,
  insights,
  rules,
  now
}: {
  history: UsageHistory;
  insights: Insights;
  rules: WeekRules;
  now(): Temporal.ZonedDateTime;
}) {
  return (selection: Selection) => {
    const today = dayKeyOf(now());
    const firstDay = history.firstDay() ?? today;
    const measured = {
      from: firstDay,
      to: today
    };
    const anchor = selection.anchor ?? today;
    const period = periodOfSelection({
      selection,
      rules,
      today
    });

    // Only measured days are read: the others hold nothing, and reading them would push kept days out
    function figuresAndRowsOf(shown: Period) {
      const days = measuredDaysOf({
        period: shown,
        measured
      });
      if (days === null) {
        return null;
      }

      const rows = history.between(days);
      return {
        rows,
        figures: figuresOf({
          period: shown,
          rows,
          counts: history.countsBetween(days),
          measured
        })
      };
    }

    const shown = figuresAndRowsOf(period);
    const figures = shown?.figures ?? NO_FIGURES;
    const previous = shiftPeriod({
      period,
      count: -1,
      rules
    });
    const before = figuresAndRowsOf(previous)?.figures ?? null;
    const next = shiftPeriod({
      period,
      count: 1,
      rules
    });
    const hasHours = hasExtra({
      span: period.span,
      extra: SpanExtra.HOURS
    });
    const hasInsights = hasExtra({
      span: period.span,
      extra: SpanExtra.INSIGHTS
    });
    return {
      period,
      anchor,
      isCurrent: isInPeriod({
        period,
        day: today
      }),
      previous,
      next,
      canGoBack: previous.last >= firstDay,
      canGoOn: next.first <= today,
      figures,
      changes: changesOf({
        now: figures,
        before
      }),
      ...summarizePeriod({
        period,
        rows: shown?.rows ?? [],
        rules
      }),
      /** The day's hours and their apps, for a span that shows them */
      day: hasHours ? history.day(anchor) : null,
      /** The period's insights against the one before, for a span that shows them */
      insights: hasInsights ? insights.view(period) : null
    };
  };
}

export type ScreenTimeView = ReturnType<ReturnType<typeof createScreenTimeView>>;
