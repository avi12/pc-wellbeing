import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import { createAutoUpdate } from "#src/app/update/auto-update.ts";
import { UpdateStatus } from "#src/core/release/update-status.ts";
import { SOURCE_VERSION } from "#src/core/release/version.ts";
import { createSettingsStore } from "#src/host/storage/settings-store.ts";
import { openTestDatabase } from "#test/support/database.ts";

const NEWER_VERSION = "999.0.0";
const DEV_FOLDER = path.join("C:", "code", "pc-wellbeing");
const INSTALLED_FOLDER = path.join("C:", "Programs", "PcWellbeing", `app-${NEWER_VERSION}`);

function unused(): never {
  throw new Error("not used by these tests");
}

/** An update check of the copy in `appFolder`, over a feed whose newest release is `NEWER_VERSION` */
function updatesOf({ context, appFolder }: { context: TestContext; appFolder: string }) {
  const fetched = context.mock.method(globalThis, "fetch", () =>
    Promise.resolve(
      Response.json({
        releases: [
          {
            version: NEWER_VERSION,
            file: "pc-wellbeing.zip",
            sha256: "a".repeat(64),
            size: 1
          }
        ]
      })
    )
  );
  const { promise: settled, resolve: settle } = Promise.withResolvers<void>();
  const updates = createAutoUpdate({
    appFolder,
    registry: {
      setString: unused,
      readString: unused,
      hasKey: unused,
      deleteTree: unused,
      deleteValue: unused,
      deleteKeyIfEmpty: unused
    },
    setting: createSettingsStore(openTestDatabase(context)).autoUpdate,
    onChange() {
      const isLooking = updates.state().status === UpdateStatus.CHECKING;
      const hasLooked = fetched.mock.callCount() > 0 && !isLooking;
      if (hasLooked) {
        settle();
      }
    },
    onError() {}
  });
  context.after(updates.stop);
  return {
    updates,
    settled,
    checks: () => fetched.mock.callCount()
  };
}

test("a copy that is not installed checks too, and leaves what it finds to the user", async context => {
  const { updates, settled } = updatesOf({
    context,
    appFolder: DEV_FOLDER
  });
  updates.start();
  await settled;
  const { status, current, latest } = updates.state();
  assert.deepEqual(
    {
      status,
      current,
      latest
    },
    {
      status: UpdateStatus.AVAILABLE,
      current: SOURCE_VERSION,
      latest: NEWER_VERSION
    }
  );
  assert.equal(updates.isReady(), false);
});

test("a copy with updates off checks only when asked", async context => {
  const { updates, settled, checks } = updatesOf({
    context,
    appFolder: INSTALLED_FOLDER
  });
  updates.setOn(false);
  updates.start();
  assert.equal(checks(), 0);
  assert.equal(updates.state().status, UpdateStatus.OFF);

  updates.checkNow();
  await settled;
  assert.equal(updates.state().status, UpdateStatus.CURRENT);

  updates.setOn(false);
  assert.equal(updates.state().status, UpdateStatus.OFF);
  assert.equal(updates.state().nextCheckAt, null);
});

test("an installed copy checks on start, and says when it checks next", async context => {
  const { updates, settled, checks } = updatesOf({
    context,
    appFolder: INSTALLED_FOLDER
  });
  updates.start();
  await settled;
  await new Promise(resolve => {
    setImmediate(resolve);
  });
  assert.equal(checks(), 1);

  const { checkedAt, nextCheckAt } = updates.state();
  assert.ok(checkedAt !== null && nextCheckAt !== null);
  const wait = Temporal.Instant.from(checkedAt).until(nextCheckAt);
  assert.equal(Math.round(wait.total("hours")), 6);
});
