import type { TrayNotice } from "#src/app/limits/notice-text.ts";
import { shortDuration } from "#src/core/duration.ts";
import { isoTimeOf } from "#src/core/duration.ts";
import type { Signal } from "#src/core/insights/signals/signal.ts";
import { reportTimeOf } from "#src/core/report/schedule.ts";
import { nextWeek, weekStartOf } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { ModelInstaller } from "#src/host/ai/local/model-installer.ts";
import type { SummaryWriter } from "#src/host/ai/summary-writer.ts";
import type { ReportStore } from "#src/host/storage/report-store.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

import type { WeekReader } from "./week-reader.ts";
import { createWeeklyJob } from "./weekly-job.ts";

/** The weekly reports: which one is on screen, and the writing of their summaries */
export function createWeeklyReports({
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
  reader: WeekReader;
  reports: ReportStore;
  setting: SettingsStore["insights"];
  installer: ModelInstaller;
  writer: SummaryWriter;
  rules: WeekRules;
  /** Tells of a new report; clicking the notice opens its week */
  notifyReport(report: { notice: TrayNotice; weekStart: DayKey }): void;
  onChange(): void;
  onError(error: unknown): void;
  now(): Temporal.ZonedDateTime;
}) {
  let isWriting = false;
  // The week whose summary the user asked for and could not get
  let failedWeek: DayKey | null = null;

  function currentWeek() {
    return weekStartOf({
      date: now(),
      rules
    });
  }

  function nextReportTime() {
    const time = now();
    const thisWeek = currentWeek();
    const thisWeeksReport = reportTimeOf({
      weekStart: thisWeek,
      timeZone: time.timeZoneId
    });
    const isThisWeeksReportAhead = Temporal.ZonedDateTime.compare(time, thisWeeksReport) < 0;
    if (isThisWeeksReportAhead) {
      return thisWeeksReport;
    }

    return reportTimeOf({
      weekStart: nextWeek(thisWeek),
      timeZone: time.timeZoneId
    });
  }

  async function write(signals: readonly Signal[]) {
    isWriting = true;
    onChange();
    try {
      return await writer.write(signals);
    } finally {
      isWriting = false;
      onChange();
    }
  }

  async function rewriteSummary(weekStart: DayKey) {
    const canWrite = reports.find(weekStart) !== undefined && !isWriting && writer.canWrite();
    if (!canWrite) {
      return;
    }

    failedWeek = null;
    const summary = await write(reader.signals(weekStart)).catch((error: unknown) => {
      failedWeek = weekStart;
      throw error;
    });
    reports.save({
      weekStart,
      summary
    });
    onChange();
  }

  const job = createWeeklyJob({
    reader,
    reports,
    setting,
    rules,
    now,
    writer: {
      isReady: writer.canWrite,
      write
    },
    onReport({ weekStart, milliseconds, shouldNotify }) {
      onChange();

      if (shouldNotify) {
        notifyReport({
          notice: {
            title: "Your weekly insights",
            body: `You spent ${shortDuration(milliseconds)} on your PC last week`
          },
          weekStart
        });
      }
    },
    onError
  });

  return {
    job,
    rewriteSummary,
    /** Downloads the model, then writes the summary that was waiting for it */
    async installModel() {
      const isReady = await installer.install();
      const latestWeek = reports.all().at(0)?.weekStart;
      if (latestWeek === undefined) {
        return;
      }

      const isSummaryMissing = reports.find(latestWeek)?.summary === null;
      if (isReady && isSummaryMissing) {
        await rewriteSummary(latestWeek);
      }
    },
    /** The report of the week that starts on `weekStart` */
    view(weekStart: DayKey) {
      return {
        report: reader.report(weekStart),
        summary: reports.find(weekStart)?.summary ?? null,
        isCurrentWeek: weekStart === currentWeek(),
        isWriting,
        hasWriteFailed: failedWeek === weekStart,
        nextReportTime: isoTimeOf(nextReportTime()),
        isEnabled: setting.isOn()
      };
    }
  };
}

export type WeeklyReports = ReturnType<typeof createWeeklyReports>;
