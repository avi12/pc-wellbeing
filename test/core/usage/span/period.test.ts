import assert from "node:assert/strict";
import { test } from "node:test";

import { measuredDaysOf } from "#src/core/usage/span/period.ts";
import { periodOf, shiftPeriod } from "#src/core/usage/span/span-tools.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { MONDAY_WEEK } from "#test/support/weeks.ts";

const MONDAY = dayKeySchema.parse("2026-12-21");

function periodAt(span: Span) {
  return periodOf({
    span,
    day: MONDAY,
    rules: MONDAY_WEEK
  });
}

test("only the days between the first measured one and today count", () => {
  const measured = {
    from: dayKeySchema.parse("2026-12-10"),
    to: MONDAY
  };
  assert.deepEqual(
    measuredDaysOf({
      period: periodAt(Span.MONTH),
      measured
    }),
    {
      from: "2026-12-10",
      to: "2026-12-21",
      count: 12
    }
  );
  const lastYear = shiftPeriod({
    period: periodAt(Span.YEAR),
    count: -1,
    rules: MONDAY_WEEK
  });
  assert.equal(
    measuredDaysOf({
      period: lastYear,
      measured
    }),
    null
  );
});
