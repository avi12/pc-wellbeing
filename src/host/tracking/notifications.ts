import { existsSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { timestampSchema } from "#src/core/duration.ts";
import type { Timestamp } from "#src/core/duration.ts";
import { z } from "#src/core/zod.ts";

// Windows keeps its recent notifications here. Only when each one came is read, never what it says
const DATABASE_PATH = path.join("Microsoft", "Windows", "Notifications", "wpndatabase.db");
const TICKS_PER_MS = 10_000;
/** From 1601, where Windows file times start, to 1970 */
const EPOCH_GAP_MS = 11_644_473_600_000;

const newestSchema = z.object({ newest: z.number() });
const arrivalsSchema = z.array(
  z.object({
    position: z.number(),
    arrivedAt: timestampSchema
  })
);

/** Says when notifications came since the last call */
export interface NotificationReader {
  read(): readonly Timestamp[];
  close(): void;
}

/** Reads when new notifications came; one that is dismissed between two reads is missed */
export function createNotificationReader(localAppData: string) {
  const file = path.join(localAppData, DATABASE_PATH);
  if (!existsSync(file)) {
    return {
      read: () => [],
      close: () => undefined
    } satisfies NotificationReader;
  }

  const database = new DatabaseSync(file, { readOnly: true });
  const selectNewest = database.prepare(`SELECT COALESCE(MAX("Order"), 0) AS newest FROM Notification`);
  const selectArrivals = database.prepare(
    `
    SELECT "Order" AS position, CAST(ArrivalTime / ${TICKS_PER_MS} AS INTEGER) - ${EPOCH_GAP_MS} AS arrivedAt FROM Notification
    WHERE Type = 'toast' AND "Order" > :after ORDER BY "Order"
  `
  );
  let lastPosition = newestSchema.parse(selectNewest.get()).newest;

  return {
    /** The arrival times since the last call */
    read() {
      const arrivals = arrivalsSchema.parse(selectArrivals.all({ after: lastPosition }));
      lastPosition = arrivals.at(-1)?.position ?? lastPosition;
      return arrivals.map(({ arrivedAt }) => arrivedAt);
    },
    close() {
      database.close();
    }
  } satisfies NotificationReader;
}
