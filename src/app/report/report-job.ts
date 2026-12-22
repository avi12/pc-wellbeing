import { HOUR_MS, MINUTE_MS } from "#src/core/duration.ts";
import type { WrittenSummary } from "#src/core/insights/summary.ts";
import { duePeriod, isNoticeFresh, MIN_REPORT_DAILY_MS, SUMMARY_RETRY_DELAYS_MS } from "#src/core/report/schedule.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { SCHEDULED_SPANS } from "#src/core/usage/span/spans.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { ReportStore } from "#src/host/storage/report-store.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

import type { PeriodReader } from "./period-reader.ts";

const CHECK_INTERVAL_MS = 5 * MINUTE_MS;
/** A period this quiet a day has its report, but no notification: seven hours of a week */
const MIN_NOTICE_DAILY_MS = HOUR_MS;

/**
 * Makes the report of each period of a scheduled span when it is due, with the model's words when there is a
 * model, and announces it
 */
export function createReportJob({
  reader,
  reports,
  setting,
  rules,
  now,
  writer,
  onReport,
  onError
}: {
  reader: PeriodReader;
  reports: ReportStore;
  setting: SettingsStore["insights"];
  rules: WeekRules;
  now(): Temporal.ZonedDateTime;
  writer: {
    isReady(): boolean;
    /** Writes the summary of a period; null when the writing was cancelled, and the report goes without one */
    write(period: Period): Promise<WrittenSummary | null>;
  };
  onReport(report: { period: Period; milliseconds: number; shouldNotify: boolean }): void;
  onError(error: unknown): void;
}) {
  let failures = 0;
  let notBefore = 0;
  let isRunning = false;
  let timer: NodeJS.Timeout | undefined = undefined;

  /** The summary, or null when the report should go without one; undefined when it should wait for another try */
  async function tryToWrite(period: Period) {
    if (!writer.isReady()) {
      return null;
    }

    try {
      return await writer.write(period);
    } catch (error) {
      onError(error);
      const delay = SUMMARY_RETRY_DELAYS_MS[failures];
      failures++;

      if (delay === undefined) {
        return null;
      }

      notBefore = now().epochMilliseconds + delay;
      return undefined;
    }
  }

  /** Makes the due report of one period, unless it is made or waiting */
  async function checkPeriod(period: Period) {
    const isWaiting = isRunning || now().epochMilliseconds < notBefore || !setting.isOn();
    const isMade = reports.find(period) !== undefined;
    if (isWaiting || isMade) {
      return;
    }

    const { milliseconds, average } = reader.screenTime(period);
    if (average < MIN_REPORT_DAILY_MS) {
      return;
    }

    isRunning = true;
    const summary = await tryToWrite(period);
    isRunning = false;

    if (summary === undefined) {
      return;
    }

    failures = 0;
    reports.save({
      period,
      summary
    });
    const isFresh = isNoticeFresh({
      now: now(),
      period
    });
    onReport({
      period,
      milliseconds,
      shouldNotify: isFresh && average >= MIN_NOTICE_DAILY_MS
    });
  }

  async function check() {
    for (const span of SCHEDULED_SPANS) {
      await checkPeriod(
        duePeriod({
          span,
          now: now(),
          rules
        })
      );
    }
  }

  function checkQuietly() {
    check().catch(onError);
  }

  return {
    check,
    start() {
      checkQuietly();
      // A short interval and not one long timer: timers stand still while the PC sleeps
      timer = setInterval(checkQuietly, CHECK_INTERVAL_MS);
    },
    stop() {
      clearInterval(timer);
    }
  };
}
