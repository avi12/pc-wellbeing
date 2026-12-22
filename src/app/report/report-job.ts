import { HOUR_MS, MINUTE_MS } from "#src/core/duration.ts";
import type { Signal } from "#src/core/insights/signals/signal.ts";
import type { Summary } from "#src/core/insights/summary.ts";
import { dueWeek, isNoticeFresh, MIN_REPORT_MS, SUMMARY_RETRY_DELAYS_MS } from "#src/core/report/schedule.ts";
import { nextWeek } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { ReportStore } from "#src/host/storage/report-store.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

import type { WeekReader } from "./week-reader.ts";

const CHECK_INTERVAL_MS = 5 * MINUTE_MS;
/** A week this quiet has its report, but no notification */
const MIN_NOTICE_MS = 7 * HOUR_MS;

/** Makes each week's report when it is due, with the model's words when there is a model, and announces it */
export function createWeeklyJob({
  reader,
  reports,
  setting,
  rules,
  now,
  writer,
  onReport,
  onError
}: {
  reader: WeekReader;
  reports: ReportStore;
  setting: SettingsStore["insights"];
  rules: WeekRules;
  now(): Temporal.ZonedDateTime;
  writer: {
    isReady(): boolean;
    write(signals: readonly Signal[]): Promise<Summary>;
  };
  onReport(report: { weekStart: DayKey; milliseconds: number; shouldNotify: boolean }): void;
  onError(error: unknown): void;
}) {
  let failures = 0;
  let notBefore = 0;
  let isRunning = false;
  let timer: NodeJS.Timeout | undefined = undefined;

  /** The summary, or null when the report should go without one; undefined when it should wait for another try */
  async function tryToWrite(weekStart: DayKey) {
    if (!writer.isReady()) {
      return null;
    }

    try {
      return await writer.write(reader.signals(weekStart));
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

  async function check() {
    const weekStart = dueWeek({
      now: now(),
      rules
    });
    const isWaiting = isRunning || now().epochMilliseconds < notBefore || !setting.isOn();
    const isMade = reports.find(weekStart) !== undefined;
    if (isWaiting || isMade) {
      return;
    }

    const milliseconds = reader.milliseconds(weekStart);
    if (milliseconds < MIN_REPORT_MS) {
      return;
    }

    isRunning = true;
    const summary = await tryToWrite(weekStart);
    isRunning = false;

    if (summary === undefined) {
      return;
    }

    failures = 0;
    reports.save({
      weekStart,
      summary
    });
    const isFresh = isNoticeFresh({
      now: now(),
      nextWeekStart: nextWeek(weekStart)
    });
    onReport({
      weekStart,
      milliseconds,
      shouldNotify: isFresh && milliseconds >= MIN_NOTICE_MS
    });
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
