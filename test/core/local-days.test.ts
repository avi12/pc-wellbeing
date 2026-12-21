import assert from "node:assert/strict";
import { test } from "node:test";

import { DAY_MS, instantOf, MINUTE_MS, timestampSchema } from "#src/core/duration.ts";
import { EventType, offsetMinutesOf, offsetZoneOf } from "#src/core/usage/events.ts";
import type { UsageEvent } from "#src/core/usage/events.ts";
import { appSlicesOf, buildPeriods, SliceUnit } from "#src/core/usage/periods.ts";
import type { UsagePeriod } from "#src/core/usage/periods.ts";
import { eventAtTime } from "#test/support/events.ts";

/** Days the clock changes, with a day either side; Kolkata's never does */
const CLOCK_CHANGES = [
  {
    timeZone: "America/New_York",
    day: "2026-03-08"
  },
  {
    timeZone: "America/New_York",
    day: "2026-11-01"
  },
  {
    timeZone: "Europe/London",
    day: "2026-03-29"
  },
  {
    timeZone: "Asia/Kolkata",
    day: "2026-03-08"
  }
] as const;

const EVENT_COUNT = 400;
const MAX_GAP_MINUTES = 240;
const LONG_GAP_MINUTES = 1800;
const LONG_GAP_EVERY = 37;
const TRIP_EVERY = 11;
const TRIP_OFFSET_MINUTES = 330;
const APP_COUNT = 3;
const SEED = 7;
const RANDOM_MULTIPLIER = 16_807;
const RANDOM_MODULUS = 2_147_483_647;

/** Resumes and pauses from the day before `day`, at uneven gaps, some long enough to cross a day and some on a trip */
function eventsAround({ timeZone, day }: { timeZone: string; day: string }) {
  let seed = SEED;
  function nextRandom() {
    seed = (seed * RANDOM_MULTIPLIER) % RANDOM_MODULUS;
    return seed / RANDOM_MODULUS;
  }

  const first = eventAtTime({ time: `${day}T00:00[${timeZone}]` });
  const events: UsageEvent[] = [];
  let timestamp = first.timestamp - DAY_MS;
  for (let i = 0; i < EVENT_COUNT; i++) {
    const isLong = i % LONG_GAP_EVERY === 0;
    timestamp += Math.ceil(nextRandom() * (isLong ? LONG_GAP_MINUTES : MAX_GAP_MINUTES)) * MINUTE_MS;
    const moment = instantOf(timestampSchema.parse(timestamp)).toZonedDateTimeISO(timeZone);
    const isTrip = i % TRIP_EVERY === 0;
    const isPause = i % 2 === 1;
    const appIndex = Math.floor(nextRandom() * APP_COUNT);
    events.push(
      eventAtTime({
        time: moment.toString(),
        type: isPause ? EventType.PAUSED : EventType.RESUMED,
        appId: `app${appIndex}`
      })
    );
    const last = events.at(-1);
    if (isTrip && last !== undefined) {
      events[events.length - 1] = {
        ...last,
        offsetMinutes: TRIP_OFFSET_MINUTES
      };
    }
  }
  return events;
}

/** The slicing as it was first written, with Temporal for every cut, to hold the fast one to */
function referenceSlices({ period, unit, timeZone }: { period: UsagePeriod; unit: SliceUnit; timeZone: string }) {
  const isHere = offsetMinutesOf(instantOf(period.start).toZonedDateTimeISO(timeZone)) === period.offsetMinutes;
  const zone = isHere ? timeZone : offsetZoneOf(period.offsetMinutes);
  const slices: {
    day: string;
    hour: number;
    milliseconds: number;
  }[] = [];
  let start = instantOf(period.start).toZonedDateTimeISO(zone);
  while (start.epochMilliseconds < period.end) {
    const isDay = unit === SliceUnit.DAY;
    const unitEnd = isDay
      ? start.toPlainDate().add({ days: 1 }).toZonedDateTime(zone)
      : start
          .round({
            smallestUnit: "hour",
            roundingMode: "floor"
          })
          .add({ hours: 1 });
    const end = Math.min(unitEnd.epochMilliseconds, period.end);
    slices.push({
      day: start.toPlainDate().toString(),
      hour: start.hour,
      milliseconds: end - start.epochMilliseconds
    });
    start = Temporal.Instant.fromEpochMilliseconds(end).toZonedDateTimeISO(zone);
  }
  return slices;
}

for (const { timeZone, day } of CLOCK_CHANGES) {
  for (const unit of Object.values(SliceUnit)) {
    test(`cutting by ${unit} around ${day} in ${timeZone} matches Temporal at every cut`, () => {
      const events = eventsAround({
        timeZone,
        day
      });
      const periods = buildPeriods({
        events,
        until: events.at(-1)?.timestamp ?? timestampSchema.parse(0)
      });
      const fast = appSlicesOf({
        periods,
        unit,
        timeZone
      }).map(({ day: sliceDay, hour, milliseconds }) => ({
        day: sliceDay,
        hour,
        milliseconds
      }));
      const reference = periods.flatMap(period =>
        referenceSlices({
          period,
          unit,
          timeZone
        })
      );
      assert.ok(reference.length > periods.length);
      assert.deepEqual(fast, reference);
    });
  }
}
