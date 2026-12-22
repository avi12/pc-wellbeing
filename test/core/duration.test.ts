import assert from "node:assert/strict";
import { test } from "node:test";

import { durationInWords, HOUR_MS, isoTimeOf, MINUTE_MS, SECOND_MS, shortDuration, sumOf } from "#src/core/duration.ts";

test("a duration in words names hours and minutes, and drops what is zero", () => {
  assert.equal(durationInWords(2 * HOUR_MS + 10 * MINUTE_MS), "2 hours, 10 minutes");
  assert.equal(durationInWords(HOUR_MS), "1 hour");
  assert.equal(durationInWords(MINUTE_MS), "1 minute");
});

test("a duration in words says when there was no time or under a minute", () => {
  assert.equal(durationInWords(0), "no time");
  assert.equal(durationInWords(30 * SECOND_MS), "less than 1 minute");
});

test("a short duration is a label: hours and minutes, or under a minute", () => {
  assert.equal(shortDuration(2 * HOUR_MS + 10 * MINUTE_MS), "2h 10m");
  assert.equal(shortDuration(45 * MINUTE_MS), "45m");
  assert.equal(shortDuration(3 * HOUR_MS), "3h");
  assert.equal(shortDuration(30 * SECOND_MS), "<1m");
  assert.equal(shortDuration(0), "0m");
});

test("a moment is written in UTC with milliseconds, whatever its time zone", () => {
  const moment = Temporal.ZonedDateTime.from("2026-12-21T11:00:00+02:00[Asia/Jerusalem]");
  assert.equal(isoTimeOf(moment), "2026-12-21T09:00:00.000Z");
});

test("the total of no amounts is zero", () => {
  assert.equal(sumOf([]), 0);
  assert.equal(sumOf([1, 2, 3]), 6);
});
