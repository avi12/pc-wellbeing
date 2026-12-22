import { shortDuration } from "#src/core/duration.ts";
import { APPS_PER_CARD } from "#src/core/report/report.ts";
import type { Report } from "#src/core/report/report.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { SPANS } from "#src/core/usage/span/spans.ts";
import { appBar, appName } from "#src/ui/shared/app-bars.ts";
import type { AppsById } from "#src/ui/shared/app-bars.ts";
import { opensLabel, perDayLabel } from "#src/ui/text/amounts.ts";
import { datedBefore } from "#src/ui/text/periods.ts";
import {
  appOpensSentence,
  appTimeSentence,
  dayAppOpensSentence,
  dayAppTimeSentence,
  hasTimeChange
} from "#src/ui/text/sentences.ts";

/** One bar of the report's chart: a day of a week or month, or a month of a year */
export type ReportBar = Report["bars"][number];

/** What a card is given: the report, the bar it is narrowed to (or the whole period), and the apps by id */
interface CardSource {
  report: Report;
  bar: ReportBar | null;
  appsById: AppsById;
  /** Whether the period holds today, so the one before it is "yesterday" or "last week" */
  isCurrent: boolean;
  /** The period the report is set against */
  previous: Period;
}

function periodTimeCard({ report, appsById, isCurrent, previous }: CardSource) {
  const top = report.topByTime.at(0);
  const hasTop = top !== undefined;
  if (!hasTop) {
    return null;
  }

  return {
    title: appTimeSentence({
      app: top,
      name: appName({
        appsById,
        appId: top.appId
      }),
      span: report.period.span,
      isCurrent
    }),
    titleEnd: hasTimeChange(top)
      ? datedBefore({
          previous,
          isCurrent
        })
      : null,
    bars: report.topByTime.map(app =>
      appBar({
        appsById,
        appId: app.appId,
        amount: app.milliseconds,
        label: shortDuration(app.milliseconds)
      })
    )
  };
}

function barTimeCard({ bar, appsById }: { bar: ReportBar; appsById: AppsById }) {
  const apps = bar.apps.filter(app => app.milliseconds > 0).slice(0, APPS_PER_CARD);
  const top = apps.at(0);
  const hasTop = top !== undefined;
  if (!hasTop) {
    return null;
  }

  return {
    titleEnd: null,
    title: dayAppTimeSentence({
      milliseconds: top.milliseconds,
      name: appName({
        appsById,
        appId: top.appId
      })
    }),
    bars: apps.map(app =>
      appBar({
        appsById,
        appId: app.appId,
        amount: app.milliseconds,
        label: shortDuration(app.milliseconds)
      })
    )
  };
}

/** The most opened apps, told a day on average over a period of many days, and as they were over a single day */
function periodOpensCard({ report, appsById }: CardSource) {
  const top = report.topByOpens.at(0);
  const hasTop = top !== undefined;
  if (!hasTop) {
    return null;
  }

  const { hasAverage } = SPANS[report.period.span];
  const name = appName({
    appsById,
    appId: top.appId
  });
  return {
    title: hasAverage
      ? appOpensSentence({
          opensPerDay: top.opensPerDay,
          name
        })
      : dayAppOpensSentence({
          opens: top.opensPerDay,
          name
        }),
    bars: report.topByOpens.map(app =>
      appBar({
        appsById,
        appId: app.appId,
        amount: app.opensPerDay,
        label: hasAverage ? perDayLabel(app.opensPerDay) : opensLabel(app.opensPerDay)
      })
    )
  };
}

function barOpensCard({ bar, appsById }: { bar: ReportBar; appsById: AppsById }) {
  const apps = bar.apps
    .filter(app => app.opens > 0)
    .toSorted((first, second) => second.opens - first.opens)
    .slice(0, APPS_PER_CARD);
  const top = apps.at(0);
  const hasTop = top !== undefined;
  if (!hasTop) {
    return null;
  }

  return {
    title: dayAppOpensSentence({
      opens: top.opens,
      name: appName({
        appsById,
        appId: top.appId
      })
    }),
    bars: apps.map(app =>
      appBar({
        appsById,
        appId: app.appId,
        amount: app.opens,
        label: opensLabel(app.opens)
      })
    )
  };
}

/** The "App time" card: the period's top apps, or the chosen bar's; null when there is none */
export function timeCard(source: CardSource) {
  const { bar, appsById } = source;
  const isWholePeriod = bar === null;
  if (isWholePeriod) {
    return periodTimeCard(source);
  }

  return barTimeCard({
    bar,
    appsById
  });
}

/** The "App opens" card: the period's most opened apps, or the chosen bar's; null when there is none */
export function opensCard(source: CardSource) {
  const { bar, appsById } = source;
  const isWholePeriod = bar === null;
  if (isWholePeriod) {
    return periodOpensCard(source);
  }

  return barOpensCard({
    bar,
    appsById
  });
}
