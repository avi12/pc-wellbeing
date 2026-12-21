import type { DatabaseSync } from "node:sqlite";

import { DAY_MS } from "#src/core/duration.ts";
import type { Timestamp } from "#src/core/duration.ts";
import { EventType, offsetMinutesAt, usageEventSchema } from "#src/core/usage/events.ts";
import type { UsageEvent } from "#src/core/usage/events.ts";
import { z } from "#src/core/zod.ts";

/** Days events are kept: reports of the past year can still be drawn; older events go */
export const KEPT_DAYS = 400;
const KEPT_MS = KEPT_DAYS * DAY_MS;

const eventsSchema = z.array(usageEventSchema);
const measuredSchema = z.object({ until: usageEventSchema.unwrap().shape.timestamp }).optional();

/** The events, as they happened: the one record all times, opens and counts are worked out from */
export function createEventStore(database: DatabaseSync) {
  const columns = "type, timestamp, offset_minutes AS offsetMinutes, app_id AS appId";
  const insert = database.prepare(
    "INSERT INTO events (type, timestamp, offset_minutes, app_id) VALUES (:type, :timestamp, :offsetMinutes, :appId)"
  );
  const upsertMeasured = database.prepare(
    "INSERT INTO measured (id, until) VALUES (1, :until) ON CONFLICT (id) DO UPDATE SET until = excluded.until"
  );
  const selectMeasured = database.prepare("SELECT until FROM measured");
  // By id and not by time: the order things happened in survives a clock that was set back
  const selectBetween = database.prepare(
    `SELECT ${columns} FROM events WHERE timestamp >= :from AND timestamp < :to ORDER BY id`
  );
  const selectFirst = database.prepare(`SELECT ${columns} FROM events ORDER BY id LIMIT 1`);
  const selectLastFront = database.prepare(
    `SELECT ${columns} FROM events WHERE type IN (${EventType.RESUMED}, ${EventType.PAUSED}) ORDER BY id DESC LIMIT 1`
  );
  const deleteBefore = database.prepare("DELETE FROM events WHERE timestamp < :before");

  function append({ events, measuredUntil }: { events: readonly UsageEvent[]; measuredUntil: Timestamp }) {
    database.exec("BEGIN");
    try {
      for (const { type, timestamp, offsetMinutes, appId } of events) {
        insert.run({
          type,
          timestamp,
          offsetMinutes,
          appId
        });
      }
      upsertMeasured.run({ until: measuredUntil });
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  }

  return {
    append,
    between({ from, to }: { from: Timestamp; to: Timestamp }) {
      return eventsSchema.parse(
        selectBetween.all({
          from,
          to
        })
      );
    },
    first() {
      return usageEventSchema.optional().parse(selectFirst.get());
    },
    /** Ends the app that was in front when the measuring broke off without a goodbye, at the last moment known */
    closeOpenApp() {
      const last = usageEventSchema.optional().parse(selectLastFront.get());
      const measuredUntil = measuredSchema.parse(selectMeasured.get())?.until;
      const isClosed = last?.type !== EventType.RESUMED || measuredUntil === undefined;
      if (isClosed) {
        return;
      }

      append({
        events: [
          {
            type: EventType.PAUSED,
            timestamp: measuredUntil,
            offsetMinutes: offsetMinutesAt(measuredUntil),
            appId: last.appId
          }
        ],
        measuredUntil
      });
    },
    forgetOld(now: Timestamp) {
      deleteBefore.run({ before: now - KEPT_MS });
    }
  };
}

export type EventStore = ReturnType<typeof createEventStore>;
