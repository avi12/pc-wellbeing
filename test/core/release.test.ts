import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { executableOf, installationOf, installRootIn } from "#src/core/release.ts";

const ROOT = path.join("C:", "Users", "someone", "AppData", "Local", "Programs", "PcWellbeing");

test("an app-x.y.z folder is an installed version, its parent the install root", () => {
  assert.deepEqual(installationOf(path.join(ROOT, "app-1.2.3")), {
    root: ROOT,
    version: "1.2.3"
  });
  assert.deepEqual(installationOf(path.join(ROOT, "app-2.0.0-beta.1")), {
    root: ROOT,
    version: "2.0.0-beta.1"
  });
});

test("a dev build or an unpacked setup is not installed", () => {
  assert.equal(installationOf(path.join("C:", "code", "pc-wellbeing", "dist-app")), undefined);
  assert.equal(installationOf(path.join(ROOT, "app-1.2")), undefined);
  assert.equal(installationOf(path.join(ROOT, "app-1.2.3.staging")), undefined);
});

test("versions install under Programs, apart from the usage data, each with its own program", () => {
  const root = installRootIn(path.join("C:", "Users", "someone", "AppData", "Local"));
  assert.equal(root, ROOT);
  assert.equal(
    executableOf({
      root,
      version: "1.2.3"
    }),
    path.join(ROOT, "app-1.2.3", "PcWellbeing.exe")
  );
});
