import assert from "node:assert/strict";
import { test } from "node:test";

import { ModelStatus } from "#src/core/ai-model/model-status.ts";
import { AutoInstallStep, autoInstallStepOf } from "#src/core/insights/model-auto-install.ts";
import { SummarySource } from "#src/core/insights/summary-source.ts";

const NEEDED = {
  isOn: true,
  source: SummarySource.LOCAL,
  status: ModelStatus.MISSING,
  hasUserStopped: false,
  isMetered: false
} as const;

test("a missing model starts downloading while summaries are on and the local model writes", () => {
  assert.equal(autoInstallStepOf(NEEDED), AutoInstallStep.START);
  assert.equal(
    autoInstallStepOf({
      ...NEEDED,
      status: ModelStatus.WAITING
    }),
    AutoInstallStep.START
  );
});

test("nothing downloads while AI summaries are off", () => {
  assert.equal(
    autoInstallStepOf({
      ...NEEDED,
      isOn: false
    }),
    AutoInstallStep.NONE
  );
  assert.equal(
    autoInstallStepOf({
      ...NEEDED,
      isOn: false,
      isMetered: true
    }),
    AutoInstallStep.NONE
  );
});

test("nothing downloads when Copilot writes", () => {
  assert.equal(
    autoInstallStepOf({
      ...NEEDED,
      source: SummarySource.COPILOT
    }),
    AutoInstallStep.NONE
  );
});

test("an installed or downloading model is left alone", () => {
  for (const status of [ModelStatus.READY, ModelStatus.DOWNLOADING]) {
    assert.equal(
      autoInstallStepOf({
        ...NEEDED,
        status
      }),
      AutoInstallStep.NONE
    );
  }
});

test("a failed or stopped download waits for the user", () => {
  assert.equal(
    autoInstallStepOf({
      ...NEEDED,
      status: ModelStatus.FAILED
    }),
    AutoInstallStep.NONE
  );
  assert.equal(
    autoInstallStepOf({
      ...NEEDED,
      hasUserStopped: true
    }),
    AutoInstallStep.NONE
  );
});

test("a metered connection makes it wait instead of downloading", () => {
  assert.equal(
    autoInstallStepOf({
      ...NEEDED,
      isMetered: true
    }),
    AutoInstallStep.WAIT
  );
  assert.equal(
    autoInstallStepOf({
      ...NEEDED,
      status: ModelStatus.WAITING,
      isMetered: true
    }),
    AutoInstallStep.WAIT
  );
});
