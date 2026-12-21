import { SECOND_MS, timestampOf } from "#src/core/duration.ts";
import type { EventStore } from "#src/host/storage/event-store.ts";
import type { NotificationReader } from "#src/host/tracking/notifications.ts";
import { createTracker } from "#src/host/tracking/tracker.ts";

import type { FrontApp } from "./front-app.ts";

const ACTIVE_LOOK_MS = SECOND_MS;
const AWAY_LOOK_MS = 5 * SECOND_MS;
const SAVE_INTERVAL_MS = 30 * SECOND_MS;

/** Looks at the PC all day and saves the events every half minute; `onUse` runs while an app is in use */
export function createUsageRecorder({
  events,
  notifications,
  readFrontApp,
  isSomeoneHere,
  isLocked,
  onUse,
  onSave,
  onError
}: {
  events: EventStore;
  notifications: NotificationReader;
  readFrontApp(): FrontApp | null;
  isSomeoneHere(): boolean;
  isLocked(): boolean;
  onUse(use: { app: FrontApp; milliseconds: number }): void;
  onSave(): void;
  onError(error: unknown): void;
}) {
  const tracker = createTracker();
  let lookTimer: NodeJS.Timeout | undefined = undefined;
  let saveTimer: NodeJS.Timeout | undefined = undefined;

  function look() {
    const isLockedNow = isLocked();
    const isInUse = !isLockedNow && isSomeoneHere();
    const app = isInUse ? readFrontApp() : null;
    const milliseconds = tracker.look({
      appId: app?.id ?? null,
      isLocked: isLockedNow
    });
    if (app !== null) {
      onUse({
        app,
        milliseconds
      });
    }

    return isInUse ? ACTIVE_LOOK_MS : AWAY_LOOK_MS;
  }

  function keepLooking() {
    let delay = AWAY_LOOK_MS;
    try {
      delay = look();
    } catch (error) {
      onError(error);
    }
    lookTimer = setTimeout(keepLooking, delay);
  }

  function save() {
    tracker.notified(notifications.read());
    events.append(tracker.take());
    onSave();
  }

  function keepSaving() {
    try {
      save();
    } catch (error) {
      onError(error);
    }
  }

  return {
    start() {
      events.closeOpenApp();
      events.forgetOld(timestampOf(Temporal.Now.instant()));
      keepLooking();
      saveTimer = setInterval(keepSaving, SAVE_INTERVAL_MS);
    },
    stop() {
      clearTimeout(lookTimer);
      clearInterval(saveTimer);
      tracker.look({
        appId: null,
        isLocked: false
      });
      save();
      notifications.close();
    }
  };
}
