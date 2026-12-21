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
  notify,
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
  notify(notice: TrayNotice): void;
  onChange(): void;
  onError(error: unknown): void;
  now(): Temporal.ZonedDateTime;
}) {
  let selectedWeek = reports.all().at(0)?.weekStart ?? currentWeek();
  let isWriting = false;
  let hasWriteFailed = false;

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
    hasWriteFailed = false;
    onChange();
    try {
      return await writer.write(signals);
    } catch (error) {
      hasWriteFailed = true;
      throw error;
    } finally {
      isWriting = false;
      onChange();
    }
  }

  async function rewriteSummary() {
    const weekStart = selectedWeek;
    const canWrite = reports.find(weekStart) !== undefined && !isWriting && writer.canWrite();
    if (!canWrite) {
      return;
    }

    reports.save({
      weekStart,
      summary: await write(reader.signals(weekStart))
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
      selectedWeek = weekStart;
      onChange();

      if (shouldNotify) {
        notify({
          title: "Your weekly insights",
          body: `You spent ${shortDuration(milliseconds)} on your PC last week`
        });
      }
    },
    onError
  });

  return {
    job,
    rewriteSummary,
    select(weekStart: DayKey) {
      selectedWeek = weekStart;
      hasWriteFailed = false;
    },
    /** Downloads the model, then writes the summary that was waiting for it */
    async installModel() {
      const isReady = await installer.install();
      const isSummaryMissing = reports.find(selectedWeek)?.summary === null;
      if (isReady && isSummaryMissing) {
        await rewriteSummary();
      }
    },
    view() {
      const thisWeek = currentWeek();
      return {
        weeks: [
          {
            weekStart: thisWeek,
            isCurrent: true
          },
          ...reports.all().map(({ weekStart }) => ({
            weekStart,
            isCurrent: false
          }))
        ],
        report: reader.report(selectedWeek),
        summary: reports.find(selectedWeek)?.summary ?? null,
        isCurrentWeek: selectedWeek === thisWeek,
        isWriting,
        hasWriteFailed,
        nextReportTime: isoTimeOf(nextReportTime()),
        isEnabled: setting.isOn()
      };
    }
  };
}

export type WeeklyReports = ReturnType<typeof createWeeklyReports>;
