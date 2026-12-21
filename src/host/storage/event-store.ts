import type { DatabaseSync, SQLOutputValue } from "node:sqlite";

import { DAY_MS, MINUTE_MS, SECOND_MS } from "#src/core/duration.ts";
import type { Timestamp } from "#src/core/duration.ts";
import {
  COUNTED_TYPES,
  EVENT_TYPES,
  EventType,
  FRONT_TYPES,
  offsetMinutesAt,
  usageEventSchema
} from "#src/core/usage/events.ts";
import type { UsageEvent } from "#src/core/usage/events.ts";
import { dayCountsSchema } from "#src/core/usage/span/period-summary.ts";
import { z } from "#src/core/zod.ts";

import { MEASURED_ROW, Table } from "./database.ts";

/** Days events are kept: reports of the past year can still be drawn; older events go */
export const KEPT_DAYS = 400;
const KEPT_MS = KEPT_DAYS * DAY_MS;

const eventsSchema = z.array(usageEventSchema);
const dayCountsListSchema = z.array(dayCountsSchema);
const SECONDS_PER_MINUTE = MINUTE_MS / SECOND_MS;
const KNOWN_TYPES = new Set<unknown>(Object.values(EventType));

/** An event as read back with its row id, the order it was written in */
type StoredEvent = UsageEvent & { readonly id: number };

/**
 * A row of our own STRICT events table, which already holds every column to its type and every app to a saved
 * app: only what STRICT cannot promise is checked, so a read parses nothing per row. Writes still pass zod
 */
function isStoredEvent(row: Record<string, SQLOutputValue>): row is Record<string, SQLOutputValue> & StoredEvent {
  const { id, type, timestamp, offsetMinutes, appId } = row;
  const isApp = appId === null || typeof appId === "string";
  return (
    typeof id === "number" &&
    KNOWN_TYPES.has(type) &&
    typeof timestamp === "number" &&
    timestamp >= 0 &&
    typeof offsetMinutes === "number" &&
    isApp
  );
}

/** The events of rows read in time order, put back in the order they were written; nearly sorted, so cheap */
function eventsOfRows(rows: Record<string, SQLOutputValue>[]) {
  const isTrusted = rows.every(row => isStoredEvent(row));
  if (!isTrusted) {
    return eventsSchema.parse(rows);
  }

  return rows
    .toSorted((first, second) => first.id - second.id)
    .map(({ type, timestamp, offsetMinutes, appId }) => ({
      type,
      timestamp,
      offsetMinutes,
      appId
    }));
}
const measuredSchema = z.object({ until: usageEventSchema.unwrap().shape.timestamp }).optional();

/** The events, as they happened: the one record all times, opens and counts are worked out from */
export function createEventStore(database: DatabaseSync) {
  const columns = "type, timestamp, offset_minutes AS offsetMinutes, app_id AS appId";
  const insert = database.prepare(
    `INSERT INTO ${Table.EVENTS} (type, timestamp, offset_minutes, app_id) VALUES (:type, :timestamp, :offsetMinutes, :appId)`
  );
  const upsertMeasured = database.prepare(
    `INSERT INTO ${Table.MEASURED} (id, until) VALUES (${MEASURED_ROW}, :until) ON CONFLICT (id) DO UPDATE SET until = excluded.until`
  );
  const selectMeasured = database.prepare(`SELECT until FROM ${Table.MEASURED}`);
  // In the order of the time index, which saves sqlite a sort; `eventsOfRows` puts them back in written order
  const selectBetween = database.prepare(
    `SELECT id, ${columns} FROM ${Table.EVENTS} WHERE timestamp >= :from AND timestamp < :to ORDER BY timestamp, id`
  );
  // A day as `dayKeyOfEvent` has it: the date where the event happened, by its own offset
  const selectDayCounts = database.prepare(
    `SELECT date(timestamp / ${SECOND_MS} + offset_minutes * ${SECONDS_PER_MINUTE}, 'unixepoch') AS day,
      ${COUNTED_TYPES.map(({ type, countedAs }) => `SUM(type = ${type}) AS ${countedAs}`).join(", ")}
      FROM ${Table.EVENTS} WHERE timestamp >= :from AND timestamp < :to AND type IN (${COUNTED_TYPES.map(({ type }) => type).join(", ")})
      GROUP BY day ORDER BY day`
  );
  const selectFirst = database.prepare(`SELECT ${columns} FROM ${Table.EVENTS} ORDER BY id LIMIT 1`);
  const selectLastFront = database.prepare(
    `SELECT ${columns} FROM ${Table.EVENTS} WHERE type IN (${FRONT_TYPES.join(", ")}) ORDER BY id DESC LIMIT 1`
  );
  const deleteBefore = database.prepare(`DELETE FROM ${Table.EVENTS} WHERE timestamp < :before`);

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
      return eventsOfRows(
        selectBetween.all({
          from,
          to
        })
      );
    },
    /** Unlocks and notifications per local day, of the events between two moments; only days with any are listed */
    countsBetween({ from, to }: { from: Timestamp; to: Timestamp }) {
      return dayCountsListSchema.parse(
        selectDayCounts.all({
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
      const isClosed = last === undefined || !EVENT_TYPES[last.type].opensApp || measuredUntil === undefined;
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
