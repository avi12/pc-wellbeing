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

/** Whether two periods are the same one */
function isSamePeriod({ one, other }: { one: Period | null; other: Period }) {
  return one !== null && one.span === other.span && one.first === other.first;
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
  // The period whose summary is being written, and the one the user asked for and could not get
  let writingPeriod: Period | null = null;
  let failedPeriod: Period | null = null;
  // Periods whose summary was started on its own this run, so a failing one is not tried again on every view
  const autoWritten = new Set<string>();

  function isCurrent(period: Period) {
    return isInPeriod({
      period,
      day: dayKeyOf(now())
    });
  }

  async function write(period: Period) {
    writingPeriod = period;
    onChange();
    try {
      return await writer.write(reader.brief(period));
    } finally {
      writingPeriod = null;
      onChange();
    }
  }

  /** Writes, or writes again, the summary of a period that is over */
  async function rewriteSummary(period: Period) {
    const canWrite = !isCurrent(period) && writingPeriod === null && writer.canWrite();
    if (!canWrite) {
      return;
    }

    failedPeriod = null;
    const summary = await write(period).catch((error: unknown) => {
      failedPeriod = period;
      throw error;
    });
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
    const key = `${period.span}:${period.first}`;
    const shouldWrite =
      !hasSummary &&
      setting.isOn() &&
      !isCurrent(period) &&
      writingPeriod === null &&
      writer.canWrite() &&
      !autoWritten.has(key);
    if (!shouldWrite) {
      return;
    }

    autoWritten.add(key);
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
        isWriting: isSamePeriod({
          one: writingPeriod,
          other: period
        }),
        hasWriteFailed: isSamePeriod({
          one: failedPeriod,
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
