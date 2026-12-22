import assert from "node:assert/strict";
import { test } from "node:test";

import { createInsights } from "#src/app/report/insights.ts";
import { SummarySource } from "#src/core/insights/summary-source.ts";
import { summarySchema } from "#src/core/insights/summary.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { createReportStore } from "#src/host/storage/report-store.ts";
import { openTestDatabase } from "#test/support/database.ts";
import { TEST_TIME_ZONE } from "#test/support/events.ts";
import { MONDAY_WEEK } from "#test/support/weeks.ts";

const SUMMARY = {
  ...summarySchema.parse({
    headline: "A steady day",
    text: "Little changed."
  }),
  source: SummarySource.LOCAL
};

const DAY = dayKeySchema.parse("2026-12-08");
const PERIOD: Period = {
  span: Span.DAY,
  first: DAY,
  last: DAY
};
const LATER = timeOf("2026-12-10T12:00:00");

/** A moment in the tests' time zone, as the host's `now` gives it */
function timeOf(text: string) {
  return Temporal.ZonedDateTime.from(`${text}[${TEST_TIME_ZONE}]`);
}

function unused(): never {
  throw new Error("not used by these tests");
}

/** Insights over a writer whose first write runs until it is cancelled, and whose later writes succeed */
function insightsWith(context: Parameters<typeof openTestDatabase>[0]) {
  const signals: AbortSignal[] = [];
  const errors: unknown[] = [];
  const reports = createReportStore(openTestDatabase(context));
  const insights = createInsights({
    reader: {
      screenTime: unused,
      report: unused,
      brief: period => ({
        span: period.span,
        isOver: true,
        signals: []
      })
    },
    reports,
    setting: {
      isOn: () => true,
      set() {}
    },
    installer: {
      installed: unused,
      isReady: unused,
      state: unused,
      install: unused,
      cancel: unused
    },
    writer: {
      canWrite: () => true,
      async write({ signal }) {
        signals.push(signal);
        const isFirst = signals.length === 1;
        if (isFirst) {
          await new Promise((_resolve, reject) => {
            signal.addEventListener("abort", () => reject(signal.reason));
          });
        }

        return SUMMARY;
      }
    },
    rules: MONDAY_WEEK,
    notifyReport() {},
    onChange() {},
    onError: error => errors.push(error),
    now: () => LATER
  });
  return {
    insights,
    reports,
    signals,
    errors
  };
}

test("a cancelled write saves nothing, fails nothing and frees the writer", async context => {
  const { insights, reports, signals, errors } = insightsWith(context);
  const writing = insights.rewriteSummary(PERIOD);
  insights.cancelSummary(PERIOD);
  await writing;

  assert.ok(signals[0]?.aborted);
  assert.equal(reports.find(PERIOD), undefined);
  assert.deepEqual(errors, []);

  await insights.rewriteSummary(PERIOD);
  assert.deepEqual(reports.find(PERIOD)?.summary, SUMMARY);
});

test("cancelling another period leaves the write running", async context => {
  const { insights, signals } = insightsWith(context);
  const writing = insights.rewriteSummary(PERIOD);
  const otherDay = dayKeySchema.parse("2026-12-09");
  insights.cancelSummary({
    span: Span.DAY,
    first: otherDay,
    last: otherDay
  });
  assert.equal(signals[0]?.aborted, false);

  insights.cancelSummary(PERIOD);
  await writing;
});

/** Insights on a clock the test sets, over a writer that counts what it wrote and fails while told to */
function insightsOnClock({
  context,
  start,
  isReportOn = false
}: {
  context: Parameters<typeof openTestDatabase>[0];
  start: string;
  isReportOn?: boolean;
}) {
  const clock = { now: timeOf(start) };
  const written: string[] = [];
  const reports = createReportStore(openTestDatabase(context));
  const writer = { isFailing: false };
  const insights = createInsights({
    reader: {
      screenTime: unused,
      report: unused,
      brief: period => ({
        span: period.span,
        isOver: true,
        signals: []
      })
    },
    reports,
    setting: {
      isOn: () => isReportOn,
      set() {}
    },
    installer: {
      installed: unused,
      isReady: unused,
      state: unused,
      install: unused,
      cancel: unused
    },
    writer: {
      canWrite: () => true,
      write() {
        written.push(clock.now.toPlainDateTime().toString());
        return writer.isFailing ? Promise.reject(new Error("no network")) : Promise.resolve(SUMMARY);
      }
    },
    rules: MONDAY_WEEK,
    notifyReport() {},
    onChange() {},
    onError() {},
    now: () => clock.now
  });
  return {
    clock,
    insights,
    reports,
    writer,
    written
  };
}

test("a summary of the day so far is written again, once, when the day is over", async context => {
  const { clock, insights, written } = insightsOnClock({
    context,
    start: "2026-12-08T14:30:00"
  });
  await insights.rewriteSummary(PERIOD);
  clock.now = timeOf("2026-12-08T23:30:00");
  await insights.interimJob.check();
  assert.deepEqual(written, ["2026-12-08T14:30:00"]);

  clock.now = timeOf("2026-12-09T00:03:00");
  await insights.interimJob.check();
  await insights.interimJob.check();
  assert.deepEqual(written, ["2026-12-08T14:30:00", "2026-12-09T00:03:00"]);
});

test("a summary written in the day's last minutes is left as it is", async context => {
  const { clock, insights, written } = insightsOnClock({
    context,
    start: "2026-12-08T23:59:00"
  });
  await insights.rewriteSummary(PERIOD);
  clock.now = timeOf("2026-12-09T00:03:00");
  await insights.interimJob.check();
  assert.deepEqual(written, ["2026-12-08T23:59:00"]);
});

test("a rewrite that fails keeps the words there are, and is tried again later", async context => {
  const { clock, insights, reports, writer, written } = insightsOnClock({
    context,
    start: "2026-12-08T14:30:00"
  });
  await insights.rewriteSummary(PERIOD);
  writer.isFailing = true;
  clock.now = timeOf("2026-12-09T00:03:00");
  await insights.interimJob.check();
  clock.now = timeOf("2026-12-09T00:08:00");
  await insights.interimJob.check();
  assert.equal(written.length, 2);
  assert.deepEqual(reports.find(PERIOD)?.summary, SUMMARY);

  writer.isFailing = false;
  clock.now = timeOf("2026-12-09T00:40:00");
  await insights.interimJob.check();
  assert.equal(written.length, 3);
});

test("a scheduled week's summary so far is left to the week's own report", async context => {
  const { clock, insights, written } = insightsOnClock({
    context,
    start: "2026-12-09T14:30:00",
    isReportOn: true
  });
  await insights.rewriteSummary({
    span: Span.WEEK,
    first: dayKeySchema.parse("2026-12-07"),
    last: dayKeySchema.parse("2026-12-13")
  });
  clock.now = timeOf("2026-12-14T00:03:00");
  await insights.interimJob.check();
  assert.equal(written.length, 1);
});
