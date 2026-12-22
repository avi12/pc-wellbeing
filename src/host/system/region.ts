import type { RegistryBackend } from "winui-svelte/app/activation";

import { displayLocaleOf } from "#src/core/system/display-locale.ts";
import { DAYS_PER_WEEK, weekdaySchema, weekRulesOf } from "#src/core/usage/week.ts";
import type { WeekRules } from "#src/core/usage/week.ts";

const REGION_KEY = String.raw`Control Panel\International`;
const FALLBACK_LOCALE = "en-US";

type Registry = Pick<RegistryBackend, "readString">;

function readRegion(registry: Registry) {
  const locale =
    registry.readString({
      key: REGION_KEY,
      name: "LocaleName"
    }) ?? FALLBACK_LOCALE;
  const firstDayFromMonday = registry.readString({
    key: REGION_KEY,
    name: "iFirstDayOfWeek"
  });
  const rules = weekRulesOf(locale);
  const isPicked = firstDayFromMonday !== undefined && /^[0-6]$/u.test(firstDayFromMonday);
  return {
    displayLocale: displayLocaleOf(locale),
    rules: {
      ...rules,
      firstDay: isPicked ? weekdaySchema.parse((Number(firstDayFromMonday) + 1) % DAYS_PER_WEEK) : rules.firstDay
    } satisfies WeekRules
  };
}

/**
 * Windows' region settings as they are now: the week (the first day the user picked, the weekend of their country) and the
 * locale dates are shown in. `rules` always reads the latest, so whoever holds it follows a change once `refresh` sees it
 */
export function createRegion(registry: Registry) {
  let current = readRegion(registry);
  const rules: WeekRules = {
    get firstDay() {
      return current.rules.firstDay;
    },
    get weekendDays() {
      return current.rules.weekendDays;
    }
  };

  return {
    rules,
    displayLocale: () => current.displayLocale,
    /** Reads the settings again; true when they changed */
    refresh() {
      const next = readRegion(registry);
      const isChanged = JSON.stringify(next) !== JSON.stringify(current);
      current = next;
      return isChanged;
    }
  };
}
