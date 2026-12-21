import { isoTimeOf, MINUTE_MS } from "#src/core/duration.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

const BREAK_MS = 5 * MINUTE_MS;

/** Focus mode: on or off, with a short break that ends by itself */
export function createFocus({ setting, now }: { setting: SettingsStore["focus"]; now(): Temporal.ZonedDateTime }) {
  let breakEnd = 0;

  function isOnBreak() {
    return setting.isOn() && now().epochMilliseconds < breakEnd;
  }

  return {
    isOn: setting.isOn,
    isPausingApps() {
      return setting.isOn() && !isOnBreak();
    },
    set(isOn: boolean) {
      breakEnd = 0;
      setting.set(isOn);
    },
    takeBreak() {
      breakEnd = now().epochMilliseconds + BREAK_MS;
    },
    state() {
      return {
        isOn: setting.isOn(),
        breakEnd: isOnBreak() ? isoTimeOf(Temporal.Instant.fromEpochMilliseconds(breakEnd)) : null
      };
    }
  };
}

export type Focus = ReturnType<typeof createFocus>;
