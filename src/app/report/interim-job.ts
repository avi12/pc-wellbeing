import { createRepeatingCheck } from "#src/app/repeating-check.ts";
import { isInterim } from "#src/core/insights/interim.ts";
import { SUMMARY_RETRY_DELAYS_MS } from "#src/core/report/schedule.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { isInPeriod } from "#src/core/usage/span/period.ts";
import { periodOf } from "#src/core/usage/span/span-tools.ts";
import { hasExtra, SpanExtra } from "#src/core/usage/span/spans.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";
import type { ReportStore } from "#src/host/storage/report-store.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

/** The failed tries at one period's summary, and when the next may be made, in milliseconds since 1970 */
interface Tries {
  failures: number;
  notBefore: number;
}

/** Writes the summaries asked for while their period was going on again, once that period is over */
export function createInterimJob({
  reports,
  setting,
  rules,
  now,
  canWrite,
  isCancelled,
  rewrite,
  onError
}: {
  reports: ReportStore;
  /** Whether the reports of scheduled spans are made on their own */
  setting: SettingsStore["insights"];
  rules: WeekRules;
  now(): Temporal.ZonedDateTime;
  canWrite(): boolean;
  /** Whether the user stopped this period's summary from being written */
  isCancelled(period: Period): boolean;
  rewrite(period: Period): Promise<void>;
  onError(error: unknown): void;
}) {
  const triesAfter = new Map<string, Tries>();

  function isDue(period: Period) {
    const isOver = !isInPeriod({
      period,
      day: dayKeyOf(now())
    });
    // Its report comes on its own, with a notice, and writes the summary then
    const isLeftToReport =
      setting.isOn() &&
      hasExtra({
        span: period.span,
        extra: SpanExtra.SCHEDULED_REPORT
      });
    return isOver && !isLeftToReport && !isCancelled(period);
  }

  /** The finished periods whose summary still tells only their start */
  function duePeriods() {
    return reports.dated().flatMap(report => {
      const period = periodOf({
        span: report.span,
        day: report.first,
        rules
      });
      // A week kept from when weeks started on another day has no period of its own any more
      const isKnown = period.first === report.first;
      const isStart = isInterim({
        ...report,
        period,
        timeZone: now().timeZoneId
      });
      const shouldRewrite = isKnown && isStart && isDue(period);
      return shouldRewrite ? [period] : [];
    });
  }

  async function tryToRewrite(period: Period) {
    const key = `${period.span}:${period.first}`;
    const { failures, notBefore } = triesAfter.get(key) ?? {
      failures: 0,
      notBefore: 0
    };
    const isWaiting = now().epochMilliseconds < notBefore;
    if (isWaiting) {
      return;
    }

    try {
      await rewrite(period);
    } catch (error) {
      onError(error);
      triesAfter.set(key, {
        failures: failures + 1,
        notBefore: now().epochMilliseconds + (SUMMARY_RETRY_DELAYS_MS[failures] ?? Infinity)
      });
    }
  }

  async function check() {
    if (!canWrite()) {
      return;
    }

    for (const period of duePeriods()) {
      await tryToRewrite(period);
    }
  }

  return {
    check,
    ...createRepeatingCheck({
      check,
      onError
    })
  };
}
