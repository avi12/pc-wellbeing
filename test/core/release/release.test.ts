import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import {
  executableOf,
  installationOf,
  installRootIn,
  isSoundRelease,
  offeredRelease
} from "#src/core/release/release.ts";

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

const SOUND_RELEASE = {
  version: "1.2.4",
  file: "pc-wellbeing-1.2.4.zip",
  sha256: "a".repeat(64),
  size: 1024
};

test("a release is offered only with a plain zip name, a whole size and a SHA-256 to check the download against", () => {
  const cases = [
    {
      change: {},
      isSound: true,
      why: "as published"
    },
    {
      change: {
        sha256: ""
      },
      isSound: false,
      why: "no digest"
    },
    {
      change: {
        sha256: "a".repeat(63)
      },
      isSound: false,
      why: "a short digest"
    },
    {
      change: {
        sha256: "A".repeat(64)
      },
      isSound: false,
      why: "upper case never matches the download's digest"
    },
    {
      change: {
        sha256: "z".repeat(64)
      },
      isSound: false,
      why: "not hex"
    },
    {
      change: {
        file: "../pc-wellbeing.zip"
      },
      isSound: false,
      why: "a way out of the downloads folder"
    },
    {
      change: {
        file: "sub/pc-wellbeing.zip"
      },
      isSound: false,
      why: "a folder"
    },
    {
      change: {
        file: String.raw`sub\pc-wellbeing.zip`
      },
      isSound: false,
      why: "a Windows folder"
    },
    {
      change: {
        file: "https://elsewhere.example/pc-wellbeing.zip"
      },
      isSound: false,
      why: "another host"
    },
    {
      change: {
        file: ".zip"
      },
      isSound: false,
      why: "a hidden name"
    },
    {
      change: {
        file: "pc-wellbeing.exe"
      },
      isSound: false,
      why: "not a zip"
    },
    {
      change: {
        size: 0
      },
      isSound: false,
      why: "an empty file"
    },
    {
      change: {
        size: 1.5
      },
      isSound: false,
      why: "a part of a byte"
    }
  ];
  for (const { change, isSound, why } of cases) {
    assert.equal(
      isSoundRelease({
        ...SOUND_RELEASE,
        ...change
      }),
      isSound,
      why
    );
  }
});

test("a version that failed to start here is skipped, and so is no release at all", () => {
  const badVersions = new Set(["1.2.4"]);
  function isBad(version: string) {
    return badVersions.has(version);
  }

  assert.equal(
    offeredRelease({
      release: SOUND_RELEASE,
      isBad
    }),
    undefined
  );
  assert.equal(
    offeredRelease({
      release: undefined,
      isBad
    }),
    undefined
  );
  const next = {
    ...SOUND_RELEASE,
    version: "1.2.5"
  };
  assert.equal(
    offeredRelease({
      release: next,
      isBad
    }),
    next
  );
});
