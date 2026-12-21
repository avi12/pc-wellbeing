import { SECOND_MS, timestampSchema } from "#src/core/duration.ts";
import type { Timestamp } from "#src/core/duration.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { EventType, offsetMinutesAt } from "#src/core/usage/events.ts";
import type { UsageEvent } from "#src/core/usage/events.ts";

/** A longer gap between two looks is the PC asleep, or frozen: nobody knows what was in front */
const MAX_GAP_MS = 15 * SECOND_MS;

function nowInMilliseconds() {
  return Temporal.Now.instant().epochMilliseconds;
}

/** Turns what each look at the PC sees into events, so only changes are stored */
export function createTracker({ now = nowInMilliseconds }: { now?(): number } = {}) {
  let events: UsageEvent[] = [];
  let front: AppId | null = null;
  let isLockedBefore = false;
  let lastLook = timestampSchema.parse(now());

  function record({ type, timestamp, appId = null }: { type: EventType; timestamp: Timestamp; appId?: AppId | null }) {
    events.push({
      type,
      timestamp,
      offsetMinutes: offsetMinutesAt(timestamp),
      appId
    });
  }

  function changeFront({ appId, timestamp }: { appId: AppId | null; timestamp: Timestamp }) {
    if (appId === front) {
      return;
    }

    if (front !== null) {
      record({
        type: EventType.PAUSED,
        timestamp,
        appId: front
      });
    }

    if (appId !== null) {
      record({
        type: EventType.RESUMED,
        timestamp,
        appId
      });
    }

    front = appId;
  }

  return {
    /** Takes in one look, and says how long the app has been in front since the look before */
    look({ appId, isLocked }: { appId: AppId | null; isLocked: boolean }) {
      const timestamp = timestampSchema.parse(now());
      const elapsed = timestamp - lastLook;
      const isGap = elapsed < 0 || elapsed > MAX_GAP_MS;
      if (isGap) {
        changeFront({
          appId: null,
          timestamp: lastLook
        });
      }

      const isUnlock = isLockedBefore && !isLocked;
      if (isUnlock) {
        record({
          type: EventType.UNLOCKED,
          timestamp
        });
      }

      const isStillInFront = appId !== null && appId === front;
      changeFront({
        appId,
        timestamp
      });
      isLockedBefore = isLocked;
      lastLook = timestamp;
      return isStillInFront ? elapsed : 0;
    },
    /** Adds a notification for each arrival time */
    notified(arrivals: readonly Timestamp[]) {
      for (const timestamp of arrivals) {
        record({
          type: EventType.NOTIFICATION,
          timestamp
        });
      }
    },
    /** Hands over the events since the last call, and up to when they are complete */
    take() {
      const taken = {
        events,
        measuredUntil: lastLook
      };
      events = [];
      return taken;
    }
  };
}
