import type { IsoTime } from "#src/core/duration.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { plainDateOf } from "#src/core/usage/week.ts";

import type { WrittenSummary } from "./summary.ts";

/** A summary written this close to its period's end already tells all of it, and is not worth writing again */
const TELLS_ALL_WITHIN: Temporal.DurationLike = { minutes: 10 };

/** Whether a report's summary was written while its period still had a while to go, so it tells only the start of it */
export function isInterim({
  period,
  summary,
  writtenAt,
  timeZone
}: {
  period: Period;
  summary: WrittenSummary | null;
  /** Null for a report from before the time was kept, all of which were written after their period */
  writtenAt: IsoTime | null;
  timeZone: string;
}) {
  const isDated = summary !== null && writtenAt !== null;
  if (!isDated) {
    return false;
  }

  const end = plainDateOf(period.last).add({ days: 1 }).toZonedDateTime(timeZone);
  const tellsAllFrom = end.subtract(TELLS_ALL_WITHIN).toInstant();
  return Temporal.Instant.compare(writtenAt, tellsAllFrom) < 0;
}
