import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";

import { HOUR_MS, MINUTE_MS, timestampOf, timestampSchema } from "#src/core/duration.ts";
import { iconPathSchema } from "#src/core/usage/app-id.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { seenAppSchema } from "#src/core/usage/app.ts";
import { EventType, offsetMinutesAt } from "#src/core/usage/events.ts";
import type { UsageEvent } from "#src/core/usage/events.ts";
import { addDays, dayKeyOf, plainDateOf, weekdayOf, weekRulesSchema } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";
import { createAppStore } from "#src/host/storage/app-store.ts";
import { dataFolderSchema } from "#src/host/storage/data-folder.ts";
import { openDatabase } from "#src/host/storage/database.ts";
import { createEventStore } from "#src/host/storage/event-store.ts";
import { createAppIconReader } from "#src/host/system/icons/app-icon.ts";

// Fills a data folder with three weeks of made-up usage, so the app has reports
// to show. Run as `bun run demo`; it never touches the real usage

const FIRST_ARGUMENT = 2;
const SEEDED_DAYS = 22;
const DAYS_OF_RISE = 14;
const WEEKEND = weekRulesSchema.unwrap().shape.weekendDays.parse([5, 6]);
const FIRST_HOUR = 8;
const UNLOCK_INTERVAL = 18;
const NOTIFICATION_INTERVAL = 4;

/** An app as the store keeps it, with hours on a weekday and on a weekend day, opens a day, and how much the last two weeks multiply them */
const demoAppSchema = seenAppSchema.unwrap().omit({ icon: true }).extend({
  weekday: z.number().nonnegative(),
  weekend: z.number().nonnegative(),
  opens: z.number().int().nonnegative(),
  growth: z.number().positive()
});

const APPS = z
  .array(demoAppSchema)
  .readonly()
  .parse([
    {
      id: "code.exe",
      name: "Visual Studio Code",
      path: String.raw`C:\Demo\Code.exe`,
      weekday: 3.4,
      weekend: 0.6,
      opens: 34,
      growth: 1
    },
    {
      id: "chrome.exe",
      name: "Google Chrome",
      path: String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`,
      weekday: 1.3,
      weekend: 1.1,
      opens: 41,
      growth: 1.05
    },
    {
      id: "discord.exe",
      name: "Discord",
      path: String.raw`C:\Demo\Discord.exe`,
      weekday: 0.5,
      weekend: 0.9,
      opens: 22,
      growth: 1.3
    },
    {
      id: "hades2.exe",
      name: "Hades II",
      path: String.raw`C:\Demo\steamapps\common\Hades II\Hades2.exe`,
      weekday: 0.4,
      weekend: 2.4,
      opens: 1,
      growth: 1.9
    },
    {
      id: "spotify.exe",
      name: "Spotify",
      path: String.raw`C:\Demo\Spotify.exe`,
      weekday: 0.2,
      weekend: 0.2,
      opens: 7,
      growth: 1
    },
    {
      id: "explorer.exe",
      name: "Windows Explorer",
      path: String.raw`C:\Windows\explorer.exe`,
      weekday: 0.15,
      weekend: 0.1,
      opens: 12,
      growth: 1
    }
  ]);

const folder = dataFolderSchema.parse(path.resolve(process.argv[FIRST_ARGUMENT] ?? ".verify/demo"));
if (existsSync(path.join(folder, "usage.db"))) {
  process.stdout.write(`${folder} already has usage; nothing to do\n`);
  process.exit(0);
}

const database = openDatabase(folder);
const apps = createAppStore(database);
const events = createEventStore(database);
const iconOf = createAppIconReader();
const today = dayKeyOf(Temporal.Now.zonedDateTimeISO());

for (const { id, name, path: executablePath } of APPS) {
  const png = iconOf(executablePath);
  const iconPath = path.join(folder, `${id}.png`);
  if (png !== null) {
    writeFileSync(iconPath, png);
  }

  apps.save({
    id,
    name,
    path: executablePath,
    icon: png === null ? null : iconPathSchema.parse(iconPath)
  });
}

function eventsOf(daysAgo: number) {
  const day = addDays({
    dayKey: today,
    count: -daysAgo
  });
  const isWeekend = WEEKEND.includes(weekdayOf(day));
  const isRising = daysAgo < DAYS_OF_RISE / 2 + 1;
  // Every open becomes a stretch of the app's time, and the stretches take turns through the day
  const stretches = APPS.flatMap(({ id, weekday, weekend, opens, growth }, i) => {
    const factor = isRising ? growth : 1;
    // A wobble that is the same on every run
    const wobble = 1 + Math.sin(daysAgo * (i + 1)) / SEEDED_DAYS;
    const count = Math.max(Math.round(opens * factor * wobble), 1);
    const milliseconds = (isWeekend ? weekend : weekday) * factor * wobble * HOUR_MS;
    return Array.from({ length: count }, (_, turn) => ({
      id,
      milliseconds: Math.round(milliseconds / count),
      order: (turn + (i + 1) / (APPS.length + 1)) / count
    }));
  }).toSorted((first, second) => first.order - second.order);

  let timestamp = plainDateOf(day).toZonedDateTime({
    timeZone: Temporal.Now.timeZoneId(),
    plainTime: {
      hour: FIRST_HOUR
    }
  }).epochMilliseconds;
  const made: UsageEvent[] = [];
  function add({ type, appId = null }: { type: EventType; appId?: AppId | null }) {
    const moment = timestampSchema.parse(timestamp);
    made.push({
      type,
      timestamp: moment,
      offsetMinutes: offsetMinutesAt(moment),
      appId
    });
  }

  for (const [i, { id, milliseconds }] of stretches.entries()) {
    if (i % UNLOCK_INTERVAL === 0) {
      timestamp += HOUR_MS / 2;
      add({ type: EventType.UNLOCKED });
    }

    if (i % NOTIFICATION_INTERVAL === 0) {
      add({ type: EventType.NOTIFICATION });
    }

    add({
      type: EventType.RESUMED,
      appId: id
    });
    timestamp += milliseconds;
    add({
      type: EventType.PAUSED,
      appId: id
    });
    timestamp += MINUTE_MS / 2;
  }
  return made;
}

const now = timestampOf(Temporal.Now.instant());
const seeded = Array.from({ length: SEEDED_DAYS }, (_, i) => eventsOf(SEEDED_DAYS - 1 - i))
  .flat()
  .filter(({ timestamp }) => timestamp < now);
events.append({
  events: seeded,
  measuredUntil: seeded.at(-1)?.timestamp ?? now
});
events.closeOpenApp();
database.close();
process.stdout.write(`seeded ${folder}\n`);
