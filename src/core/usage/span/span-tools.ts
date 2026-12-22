import { sumOf } from "#src/core/duration.ts";
import type { UsageRow } from "#src/core/usage/week-usage.ts";
import { addDays, dayKeyOf, plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey, WeekRules } from "#src/core/usage/week.ts";

import { daysOfPeriod, isInPeriod } from "./period.ts";
import type { Period } from "./period.ts";
import { SPANS } from "./spans.ts";
import type { Span, SpanDefinition } from "./spans.ts";

const FIRST_DAY_OF_1970 = Temporal.PlainDate.from("1970-01-01");

/**
 * Finds the bar a day falls in. Where the bars' span names its periods by the start of a date key, such as
 * "2026-12" for a month, the key's text says it with no date worked out; otherwise each day of each bar is listed
 */
function barFinder({ bars, keyLength }: { bars: readonly Period<string>[]; keyLength: number | null }) {
  const index = new Map<string, number>();
  if (keyLength !== null) {
    for (const [iBar, bar] of bars.entries()) {
      index.set(bar.first.slice(0, keyLength), iBar);
    }
    return (day: DayKey) => index.get(day.slice(0, keyLength));
  }

  for (const [iBar, bar] of bars.entries()) {
    for (const day of daysOfPeriod(bar)) {
      index.set(day, iBar);
    }
  }
  return (day: DayKey) => index.get(day);
}

/** Periods, their steps and their bars, worked out from nothing but a table of span definitions */
export function spanToolsOf<Name extends string>(table: Readonly<Record<Name, SpanDefinition<Name>>>) {
  /** The day `count` steps of `span` after `day` */
  function stepFrom({ day, span, count }: { day: DayKey; span: Name; count: number }) {
    const { unit, size } = table[span].step;
    return dayKeyOf(plainDateOf(day).add({ [unit]: size * count }));
  }

  /** The period of `span` that holds `day`: from its start to the day before the next one starts */
  function periodOf({ span, day, rules }: { span: Name; day: DayKey; rules: WeekRules }) {
    const first = table[span].startOf({
      day,
      rules
    });
    return {
      span,
      first,
      last: addDays({
        dayKey: stepFrom({
          day: first,
          span,
          count: 1
        }),
        count: -1
      })
    } satisfies Period<Name>;
  }

  /** The period of the same span `count` periods after `period`; a negative count goes back */
  function shiftPeriod({ period, count, rules }: { period: Period<Name>; count: number; rules: WeekRules }) {
    return periodOf({
      span: period.span,
      day: stepFrom({
        day: period.first,
        span: period.span,
        count
      }),
      rules
    });
  }

  /** The periods of its bar span that a period's chart has a bar for, in order; none when its chart is drawn apart */
  function barsOf({ period, rules }: { period: Period<Name>; rules: WeekRules }) {
    const barSpan = table[period.span].bar;
    const bars: Period<Name>[] = [];
    if (barSpan === null) {
      return bars;
    }

    for (
      let bar = periodOf({
        span: barSpan,
        day: period.first,
        rules
      });
      bar.first <= period.last;
      bar = shiftPeriod({
        period: bar,
        count: 1,
        rules
      })
    ) {
      bars.push(bar);
    }
    return bars;
  }

  /** A period's bars, each with the rows of its days; rows outside the period go nowhere */
  function rowsByBar({ period, rows, rules }: { period: Period<Name>; rows: readonly UsageRow[]; rules: WeekRules }) {
    const barSpan = table[period.span].bar;
    if (barSpan === null) {
      return [];
    }

    const bars = barsOf({
      period,
      rules
    });
    const barOf = barFinder({
      bars,
      keyLength: table[barSpan].keyLength
    });
    const barRows = bars.map(() => new Array<UsageRow>());
    for (const row of rows) {
      const iBar = barOf(row.day);
      const isOfBar =
        iBar !== undefined &&
        isInPeriod({
          period,
          day: row.day
        });
      if (isOfBar) {
        barRows[iBar]?.push(row);
      }
    }
    return bars.map((bar, iBar) => ({
      ...bar,
      rows: barRows[iBar] ?? []
    }));
  }

  /** How many periods of its span came before `period` since 1970: a number that counts up by one from each period to the next */
  function periodNumber(period: Period<Name>) {
    const { unit, size } = table[period.span].step;
    const elapsed = plainDateOf(period.first).since(FIRST_DAY_OF_1970, { largestUnit: unit });
    return Math.floor(elapsed[unit] / size);
  }

  /** The time of each of a period's bars */
  function totalsByBar(source: { period: Period<Name>; rows: readonly UsageRow[]; rules: WeekRules }) {
    return rowsByBar(source).map(bar => sumOf(bar.rows.map(({ milliseconds }) => milliseconds)));
  }

  return {
    periodOf,
    shiftPeriod,
    barsOf,
    rowsByBar,
    totalsByBar,
    periodNumber
  };
}

/** The span tools for the app's own spans */
export const { periodOf, shiftPeriod, barsOf, rowsByBar, totalsByBar, periodNumber } = spanToolsOf<Span>(SPANS);
