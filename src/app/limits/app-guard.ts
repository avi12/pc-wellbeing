import type { FrontApp } from "#src/app/usage/front-app.ts";
import type { UsageHistory } from "#src/app/usage/usage-history.ts";
import { MINUTE_MS } from "#src/core/duration.ts";
import { judge } from "#src/core/limits/verdict.ts";
import type { Notice, Progress } from "#src/core/limits/verdict.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import type { AppStore } from "#src/host/storage/app-store.ts";
import type { WindowHandle } from "#src/host/tracking/front-window.ts";

import type { Focus } from "./focus.ts";

/** Away from an app for longer than this, and a new stretch of use begins */
const SESSION_BREAK_MS = MINUTE_MS;

/** Watches the app in front against its timer and focus mode, and puts it away when its time is up */
export function createAppGuard({
  apps,
  history,
  focus,
  minimize,
  tell,
  now
}: {
  apps: AppStore;
  history: UsageHistory;
  focus: Focus;
  minimize(handle: WindowHandle): void;
  tell(message: { appName: string; notice: Notice }): void;
  now(): Temporal.ZonedDateTime;
}) {
  let day: DayKey | null = null;
  let today = new Map<AppId, number>();
  const sessions = new Map<
    AppId,
    {
      milliseconds: number;
      lastSeen: number;
    }
  >();

  // As Android does, the count starts from the history and then runs by itself until midnight
  function startDay(dayKey: DayKey) {
    day = dayKey;
    today = new Map(history.day(dayKey).apps.map(({ appId, milliseconds }) => [appId, milliseconds]));
  }

  function progressToday({ id, milliseconds }: { id: AppId; milliseconds: number }) {
    const dayKey = dayKeyOf(now());
    if (dayKey !== day) {
      startDay(dayKey);
    }

    const before = today.get(id) ?? 0;
    today.set(id, before + milliseconds);
    return {
      before,
      now: before + milliseconds
    } satisfies Progress;
  }

  function progressOfSession({ id, milliseconds }: { id: AppId; milliseconds: number }) {
    const time = now().epochMilliseconds;
    const session = sessions.get(id);
    const isSameSession = session !== undefined && time - session.lastSeen <= SESSION_BREAK_MS;
    const before = isSameSession ? session.milliseconds : 0;
    sessions.set(id, {
      milliseconds: before + milliseconds,
      lastSeen: time
    });
    return {
      before,
      now: before + milliseconds
    } satisfies Progress;
  }

  return function watch({ app, milliseconds }: { app: FrontApp; milliseconds: number }) {
    const { id, handle } = app;
    const use = {
      id,
      milliseconds
    };
    const { isPaused, notice } = judge({
      rules: apps.rulesOf(id),
      today: progressToday(use),
      session: progressOfSession(use),
      isFocusOn: focus.isPausingApps()
    });
    if (isPaused) {
      minimize(handle);
    }

    if (notice !== null) {
      tell({
        appName: apps.find(id)?.name ?? id,
        notice
      });
    }
  };
}
