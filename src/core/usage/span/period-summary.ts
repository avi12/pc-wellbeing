import { sumOf } from "#src/core/duration.ts";
import { changeShare } from "#src/core/insights/signals/change.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { longestFirst } from "#src/core/usage/week-usage.ts";
import type { DayApp, UsageRow } from "#src/core/usage/week-usage.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import type { DayKey, WeekRules } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

import { isInPeriod, measuredDaysOf } from "./period.ts";
import type { Period } from "./period.ts";
import { rowsByBar } from "./span-tools.ts";

const countSchema = z.number().int().nonnegative();

/** How often one day was unlocked and notified */
export const dayCountsSchema = z
  .object({
    day: dayKeySchema,
    unlocks: countSchema,
    notifications: countSchema
  })
  .readonly();

export type DayCounts = z.infer<typeof dayCountsSchema>;

/** The days the app measured, from the first to today */
interface Measured {
  from: DayKey;
  to: DayKey;
}

/** What a period is summed up in, and set against the period before */
export interface PeriodFigures {
  readonly milliseconds: number;
  /** Time a day over the days that were measured */
  readonly average: number;
  readonly unlocks: number;
  readonly notifications: number;
}

type FigureName = keyof PeriodFigures;

function appsOf(rows: readonly UsageRow[]) {
  const totals = new Map<AppId, DayApp>();
  for (const { appId, milliseconds, opens } of rows) {
    const app = totals.get(appId);
    totals.set(appId, {
      appId,
      milliseconds: (app?.milliseconds ?? 0) + milliseconds,
      opens: (app?.opens ?? 0) + opens
    });
  }
  return longestFirst([...totals.values()].filter(app => app.milliseconds > 0));
}

function timeOf(rows: readonly UsageRow[]) {
  return sumOf(rows.map(({ milliseconds }) => milliseconds));
}

/** A period's figures, or null when none of its days was measured */
export function figuresOf({
  period,
  rows,
  counts,
  measured
}: {
  period: Period<string>;
  rows: readonly UsageRow[];
  counts: readonly DayCounts[];
  measured: Measured;
}) {
  const days = measuredDaysOf({
    period,
    measured
  });
  if (days === null) {
    return null;
  }

  const milliseconds = timeOf(
    rows.filter(({ day }) =>
      isInPeriod({
        period,
        day
      })
    )
  );
  const countsIn = counts.filter(({ day }) =>
    isInPeriod({
      period,
      day
    })
  );
  return {
    milliseconds,
    average: milliseconds / days.count,
    unlocks: sumOf(countsIn.map(({ unlocks }) => unlocks)),
    notifications: sumOf(countsIn.map(({ notifications }) => notifications))
  } satisfies PeriodFigures;
}

/** A period's apps, the longest first, and its bars, each with its own apps to narrow the list to */
export function summarizePeriod({
  period,
  rows,
  rules
}: {
  period: Period;
  rows: readonly UsageRow[];
  rules: WeekRules;
}) {
  return {
    apps: appsOf(
      rows.filter(({ day }) =>
        isInPeriod({
          period,
          day
        })
      )
    ),
    bars: rowsByBar({
      period,
      rows,
      rules
    }).map(bar => ({
      span: bar.span,
      first: bar.first,
      last: bar.last,
      milliseconds: timeOf(bar.rows),
      apps: appsOf(bar.rows)
    }))
  };
}

/** How each figure moved against the period before: its difference and its share of before, null from nothing */
export function changesOf({ now, before }: { now: PeriodFigures; before: PeriodFigures | null }) {
  if (before === null) {
    return null;
  }

  const was = before;
  function changeOf(name: FigureName) {
    return {
      difference: now[name] - was[name],
      share: changeShare({
        now: now[name],
        before: was[name]
      })
    };
  }

  return {
    milliseconds: changeOf("milliseconds"),
    average: changeOf("average"),
    unlocks: changeOf("unlocks"),
    notifications: changeOf("notifications")
  };
}

export type FigureChanges = NonNullable<ReturnType<typeof changesOf>>;
