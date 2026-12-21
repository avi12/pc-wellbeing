import { shortDuration } from "#src/core/duration.ts";
import { APPS_PER_CARD } from "#src/core/report/report.ts";
import type { Report } from "#src/core/report/report.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { countLabel } from "#src/ui/text/amounts.ts";
import { appOpensSentence, appTimeSentence, dayAppOpensSentence, dayAppTimeSentence } from "#src/ui/text/sentences.ts";
import type { AppView } from "#src/ui/view.ts";

/** One day of the report's week chart */
export type ReportDay = Report["days"][number];

type AppsById = ReadonlyMap<AppId, AppView>;

/** What a card is given: the report, the day it is narrowed to (or the whole week), and the apps by id */
interface CardSource {
  report: Report;
  day: ReportDay | null;
  appsById: AppsById;
}

/** The app's name, or its id when the app is not known */
export function appName({ appsById, appId }: { appsById: AppsById; appId: AppId }) {
  return appsById.get(appId)?.name ?? appId;
}

function barOf({
  appsById,
  appId,
  amount,
  label
}: {
  appsById: AppsById;
  appId: AppId;
  amount: number;
  label: string;
}) {
  return {
    id: appId,
    name: appName({
      appsById,
      appId
    }),
    icon: appsById.get(appId)?.icon ?? null,
    amount,
    label
  };
}

function weekTimeCard({ report, appsById }: CardSource) {
  const top = report.topByTime.at(0);
  if (top === undefined) {
    return null;
  }

  return {
    title: appTimeSentence({
      app: top,
      name: appName({
        appsById,
        appId: top.appId
      })
    }),
    bars: report.topByTime.map(app =>
      barOf({
        appsById,
        appId: app.appId,
        amount: app.milliseconds,
        label: shortDuration(app.milliseconds)
      })
    )
  };
}

function dayTimeCard({ day, appsById }: { day: ReportDay; appsById: AppsById }) {
  const apps = day.apps.filter(app => app.milliseconds > 0).slice(0, APPS_PER_CARD);
  const top = apps.at(0);
  if (top === undefined) {
    return null;
  }

  return {
    title: dayAppTimeSentence({
      milliseconds: top.milliseconds,
      name: appName({
        appsById,
        appId: top.appId
      })
    }),
    bars: apps.map(app =>
      barOf({
        appsById,
        appId: app.appId,
        amount: app.milliseconds,
        label: shortDuration(app.milliseconds)
      })
    )
  };
}

function weekOpensCard({ report, appsById }: CardSource) {
  const top = report.topByOpens.at(0);
  if (top === undefined) {
    return null;
  }

  return {
    title: appOpensSentence({
      opensPerDay: top.opensPerDay,
      name: appName({
        appsById,
        appId: top.appId
      })
    }),
    bars: report.topByOpens.map(app =>
      barOf({
        appsById,
        appId: app.appId,
        amount: app.opensPerDay,
        label: `${app.opensPerDay} a day`
      })
    )
  };
}

function dayOpensCard({ day, appsById }: { day: ReportDay; appsById: AppsById }) {
  const apps = day.apps
    .filter(app => app.opens > 0)
    .toSorted((first, second) => second.opens - first.opens)
    .slice(0, APPS_PER_CARD);
  const top = apps.at(0);
  if (top === undefined) {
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
      barOf({
        appsById,
        appId: app.appId,
        amount: app.opens,
        label: countLabel({
          count: app.opens,
          unit: "open"
        })
      })
    )
  };
}

/** The "App time" card: the week's top apps, or the chosen day's; null when there is none */
export function timeCard(source: CardSource) {
  const { day, appsById } = source;
  if (day === null) {
    return weekTimeCard(source);
  }

  return dayTimeCard({
    day,
    appsById
  });
}

/** The "App opens" card: the week's most opened apps, or the chosen day's; null when there is none */
export function opensCard(source: CardSource) {
  const { day, appsById } = source;
  if (day === null) {
    return weekOpensCard(source);
  }

  return dayOpensCard({
    day,
    appsById
  });
}
