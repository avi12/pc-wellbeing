import assert from "node:assert/strict";
import { test } from "node:test";

import { dayName, spanTerms } from "#src/core/insights/period-words.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";

test("a single day tells its amounts as they were, not as daily averages", () => {
  assert.deepEqual(spanTerms(Span.DAY), {
    noun: "day",
    perDay: "",
    averaged: "was"
  });
});

test("a longer span tells its amounts as daily averages", () => {
  assert.deepEqual(spanTerms(Span.WEEK), {
    noun: "week",
    perDay: " a day",
    averaged: "averaged"
  });
});

test("every span has words of its own", () => {
  for (const span of Object.values(Span)) {
    assert.ok(spanTerms(span).noun.length > 0, span);
  }
});

test("a day is named in English for the model, whatever the region", () => {
  assert.equal(dayName(dayKeySchema.parse("2026-12-11")), "Friday, December 11");
});
