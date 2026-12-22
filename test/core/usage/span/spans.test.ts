import assert from "node:assert/strict";
import { test } from "node:test";

import { BROWSABLE_SPANS, ChangeMeasure, hasExtra, Span, SpanExtra, SPANS } from "#src/core/usage/span/spans.ts";

test("the switch offers day, week, month and year, and not the calendar's block of years", () => {
  assert.deepEqual(BROWSABLE_SPANS, [Span.DAY, Span.WEEK, Span.MONTH, Span.YEAR]);
});

function spansWith(extra: SpanExtra) {
  return Object.values(Span).filter(span =>
    hasExtra({
      span,
      extra
    })
  );
}

test("each span's extras come from its entry, not its name", () => {
  assert.deepEqual(spansWith(SpanExtra.HOURS), [Span.DAY]);
  assert.deepEqual(spansWith(SpanExtra.CALENDAR), [Span.DAY]);
  assert.deepEqual(spansWith(SpanExtra.INSIGHTS), BROWSABLE_SPANS);
  assert.deepEqual(spansWith(SpanExtra.CATEGORY_CHART), [Span.WEEK]);
  assert.deepEqual(spansWith(SpanExtra.SCHEDULED_REPORT), [Span.WEEK]);
});

test("a day tells its changes by how much and has no average; longer spans by share, with an average", () => {
  for (const span of Object.values(Span)) {
    const isDay = span === Span.DAY;
    assert.equal(SPANS[span].hasAverage, !isDay);
    assert.equal(SPANS[span].changeBy, isDay ? ChangeMeasure.DIFFERENCE : ChangeMeasure.SHARE);
  }
});

test("every bar span is a span of the table, and a span's bars are never the span itself", () => {
  for (const span of Object.values(Span)) {
    const { bar } = SPANS[span];
    assert.notEqual(bar, span);
    const isKnown = bar === null || bar in SPANS;
    assert.equal(isKnown, true);
  }
});
