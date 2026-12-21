import assert from "node:assert/strict";
import { test } from "node:test";

import { minutesSchema } from "#src/core/limits/app-rules.ts";
import { createAppStore } from "#src/host/storage/app-store.ts";
import { APP_A, openTestDatabase } from "#test/support/database.ts";

test("changing one rule keeps the others", context => {
  const apps = createAppStore(openTestDatabase(context));
  apps.changeRules({
    appId: APP_A,
    changes: {
      isDistracting: true
    }
  });
  apps.changeRules({
    appId: APP_A,
    changes: {
      hasReminders: true
    }
  });
  apps.changeRules({
    appId: APP_A,
    changes: {
      limitMinutes: minutesSchema.parse(30)
    }
  });
  assert.deepEqual(apps.rulesOf(APP_A), {
    limitMinutes: 30,
    isDistracting: true,
    hasReminders: true
  });
});
