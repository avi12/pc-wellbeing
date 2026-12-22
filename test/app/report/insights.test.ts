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
const LATER = Temporal.ZonedDateTime.from(`2026-12-10T12:00:00[${TEST_TIME_ZONE}]`);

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
