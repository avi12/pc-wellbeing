import type { TrayNotice } from "#src/app/limits/notice-text.ts";
import { isoTimeOf } from "#src/core/duration.ts";
import { nextReportTime } from "#src/core/report/schedule.ts";
import { isInPeriod } from "#src/core/usage/span/period.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { periodOf } from "#src/core/usage/span/span-tools.ts";
import { hasExtra, SCHEDULED_SPANS, SpanExtra } from "#src/core/usage/span/spans.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { ModelInstaller } from "#src/host/ai/local/model-installer.ts";
import type { SummaryWriter } from "#src/host/ai/summary-writer.ts";
import type { ReportStore } from "#src/host/storage/report-store.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

import type { PeriodReader } from "./period-reader.ts";
import { createReportJob } from "./report-job.ts";
import { reportNotice } from "./report-notice.ts";

/** Whether `one` is set and is the same span from the same first day as `other` */
function isSamePeriod({ one, other }: { one: Period | null; other: Period }) {
  return one !== null && one.span === other.span && one.first === other.first;
}

/** One key per period, for the periods a run remembers */
function keyOf(period: Period) {
  return `${period.span}:${period.first}`;
}

/**
 * The insights of a period of any span: its report, the summary written for it on demand or on schedule, and
 * the writing of that summary
 */
export function createInsights({
  reader,
  reports,
  setting,
  installer,
  writer,
  rules,
  notifyReport,
  onChange,
  onError,
  now
}: {
  reader: PeriodReader;
  reports: ReportStore;
  setting: SettingsStore["insights"];
  installer: ModelInstaller;
  writer: SummaryWriter;
  rules: WeekRules;
  /** Tells of a new scheduled report; clicking the notice opens its period */
  notifyReport(report: { notice: TrayNotice; period: Period }): void;
  onChange(): void;
  onError(error: unknown): void;
  now(): Temporal.ZonedDateTime;
}) {
  let summaryInProgress: {
    period: Period;
    controller: AbortController;
  } | null = null;
  let periodWhoseSummaryFailed: Period | null = null;
  // Kept for the whole run, so a failing summary is not tried again on every view
  const periodsAutoWrittenThisRun = new Set<string>();

  function isCurrent(period: Period) {
    return isInPeriod({
      period,
      day: dayKeyOf(now())
    });
  }

  /** The summary of `period`, or null when its writing was cancelled */
  async function write(period: Period) {
    const controller = new AbortController();
    summaryInProgress = {
      period,
      controller
    };
    onChange();
    try {
      return await writer.write({
        brief: reader.brief(period),
        signal: controller.signal
      });
    } catch (error) {
      const isCancelled = controller.signal.aborted;
      if (isCancelled) {
        return null;
      }

      throw error;
    } finally {
      summaryInProgress = null;
      onChange();
    }
  }

  function isWritingPeriod(period: Period) {
    return isSamePeriod({
      one: summaryInProgress?.period ?? null,
      other: period
    });
  }

  /** Stops writing the summary of `period`, saving nothing, and keeps it from being written again on view */
  function cancelSummary(period: Period) {
    if (!isWritingPeriod(period)) {
      return;
    }

    periodsAutoWrittenThisRun.add(keyOf(period));
    summaryInProgress?.controller.abort();
  }

  /** Writes, or writes again, the summary of a period that is over */
  async function rewriteSummary(period: Period) {
    const canWrite = !isCurrent(period) && summaryInProgress === null && writer.canWrite();
    if (!canWrite) {
      return;
    }

    periodWhoseSummaryFailed = null;
    const summary = await write(period).catch((error: unknown) => {
      periodWhoseSummaryFailed = period;
      throw error;
    });
    const isCancelled = summary === null;
    if (isCancelled) {
      return;
    }

    reports.save({
      period,
      summary
    });
    onChange();
  }

  /** Writes the summaries of the latest scheduled reports that went without one while no writer was ready */
  async function writeWaitingSummaries() {
    for (const span of SCHEDULED_SPANS) {
      const latest = reports.ofSpan(span).at(0);
      const isSummaryMissing = latest !== undefined && latest.summary === null;
      if (isSummaryMissing) {
        await rewriteSummary(
          periodOf({
            span,
            day: latest.first,
            rules
          })
        );
      }
    }
  }

  /** Writes the summary of a finished period on view when it has none, once per run, with no click */
  function writeOnView({ period, hasSummary }: { period: Period; hasSummary: boolean }) {
    const key = keyOf(period);
    const shouldWrite =
      !hasSummary &&
      setting.isOn() &&
      !isCurrent(period) &&
      summaryInProgress === null &&
      writer.canWrite() &&
      !periodsAutoWrittenThisRun.has(key);
    if (!shouldWrite) {
      return;
    }

    periodsAutoWrittenThisRun.add(key);
    rewriteSummary(period).catch(onError);
  }

  const job = createReportJob({
    reader,
    reports,
    setting,
    rules,
    now,
    writer: {
      isReady: writer.canWrite,
      write
    },
    onReport({ period, milliseconds, shouldNotify }) {
      onChange();

      if (shouldNotify) {
        notifyReport({
          notice: reportNotice({
            span: period.span,
            milliseconds
          }),
          period
        });
      }
    },
    onError
  });

  return {
    job,
    rewriteSummary,
    cancelSummary,
    writeWaitingSummaries,
    /** Starts the report schedule, and writes a summary that waited for a writer when the host last stopped */
    start() {
      job.start();
      writeWaitingSummaries().catch(onError);
    },
    stop: job.stop,
    /** Downloads the model, then writes the summaries of the latest scheduled reports that were waiting for it */
    async installModel() {
      const isReady = await installer.install();
      if (isReady) {
        await writeWaitingSummaries();
      }
    },
    /** The insights of `period`, set against the period before it */
    view(period: Period) {
      const hasSchedule = hasExtra({
        span: period.span,
        extra: SpanExtra.SCHEDULED_REPORT
      });
      const summary = reports.find(period)?.summary ?? null;
      writeOnView({
        period,
        hasSummary: summary !== null
      });
      return {
        report: reader.report(period),
        summary,
        isCurrent: isCurrent(period),
        isWriting: isWritingPeriod(period),
        hasWriteFailed: isSamePeriod({
          one: periodWhoseSummaryFailed,
          other: period
        }),
        /** When the span's next report comes on its own; null for a span with no schedule */
        nextReportTime: hasSchedule
          ? isoTimeOf(
              nextReportTime({
                span: period.span,
                now: now(),
                rules
              })
            )
          : null,
        isEnabled: setting.isOn()
      };
    }
  };
}

export type Insights = ReturnType<typeof createInsights>;
