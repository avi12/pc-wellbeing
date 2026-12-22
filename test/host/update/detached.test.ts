import assert from "node:assert/strict";
import { test } from "node:test";

import { startAndConfirm } from "#src/host/update/detached.ts";

const GRACE_MS = 1500;
const EVAL_FLAG = "-e";

test("a new version counts as started when it keeps running or hands over cleanly, not when it fails", async () => {
  const cases = [
    {
      script: "setTimeout(() => {}, 4000)",
      hasStarted: true,
      why: "still running after the grace"
    },
    {
      script: "process.exit(0)",
      hasStarted: true,
      why: "a clean hand-over"
    },
    {
      script: "process.exit(1)",
      hasStarted: false,
      why: "a crash on start"
    }
  ];
  for (const { script, hasStarted, why } of cases) {
    assert.equal(
      await startAndConfirm({
        program: process.execPath,
        args: [EVAL_FLAG, script],
        graceMs: GRACE_MS
      }),
      hasStarted,
      why
    );
  }

  assert.equal(
    await startAndConfirm({
      program: `${process.execPath}.missing`,
      args: [],
      graceMs: GRACE_MS
    }),
    false,
    "a program that is not there"
  );
});
