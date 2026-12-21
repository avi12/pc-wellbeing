import { MONTHS_PER_YEAR } from "#src/core/usage/span/period.ts";
import type { UsageRow } from "#src/core/usage/week-usage.ts";
import { plainDateOf } from "#src/core/usage/week.ts";

/** Years the year picker shows at once, in a block that starts on a multiple of it */
export const YEARS_PER_BLOCK = 12;

/** The first year of the block that holds `year` */
export function yearBlockStartOf(year: number) {
  return Math.floor(year / YEARS_PER_BLOCK) * YEARS_PER_BLOCK;
}

/** Time in each month of `year`, January first */
export function monthTotalsOf({ rows, year }: { rows: readonly UsageRow[]; year: number }) {
  const totals = Array.from({ length: MONTHS_PER_YEAR }, () => 0);
  for (const row of rows) {
    const date = plainDateOf(row.day);
    const isOfYear = date.year === year;
    if (isOfYear) {
      totals[date.month - 1] = (totals[date.month - 1] ?? 0) + row.milliseconds;
    }
  }
  return totals;
}

/** Time in each year of the block that starts on `blockStart` */
export function yearTotalsOf({ rows, blockStart }: { rows: readonly UsageRow[]; blockStart: number }) {
  const totals = Array.from({ length: YEARS_PER_BLOCK }, () => 0);
  for (const row of rows) {
    const iYear = plainDateOf(row.day).year - blockStart;
    const isOfBlock = iYear >= 0 && iYear < YEARS_PER_BLOCK;
    if (isOfBlock) {
      totals[iYear] = (totals[iYear] ?? 0) + row.milliseconds;
    }
  }
  return totals;
}
