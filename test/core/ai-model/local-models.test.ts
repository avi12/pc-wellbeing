import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CURRENT_LOCAL_MODEL,
  installedModelIn,
  LOCAL_MODELS,
  localModelSchema,
  sizeLabelOf
} from "#src/core/ai-model/local-models.ts";
import type { LocalModel } from "#src/core/ai-model/local-models.ts";
import { isUpdateOffered, localModelOf, ModelStatus, percentSchema } from "#src/core/ai-model/model-status.ts";
import { storedSummarySourceSchema, SummarySource, summarySourceSchema } from "#src/core/insights/summary-source.ts";

const OLDER = localModelSchema.parse({
  id: "gemma-old",
  name: "Gemma Old",
  fileName: "gemma-old.gguf",
  url: "https://example.com/gemma-old.gguf",
  bytes: 1_000_000_000,
  sha256: "a".repeat(64),
  description: "An older model"
});
const NEWER = localModelSchema.parse({
  ...OLDER,
  id: "gemma-new",
  name: "Gemma New",
  fileName: "gemma-new.gguf",
  url: "https://example.com/gemma-new.gguf",
  description: "A newer model"
});
const CATALOG = [NEWER, OLDER] as const;

function stateWith({ installed, latest }: { installed: LocalModel | null; latest: LocalModel }) {
  return {
    status: installed === null ? ModelStatus.MISSING : ModelStatus.READY,
    percent: percentSchema.parse(0),
    message: null,
    installed,
    latest
  };
}

test("every catalog entry is a whole model, with its own id and file", () => {
  for (const model of LOCAL_MODELS) {
    assert.ok(localModelSchema.safeParse(model).success, model.id);
  }

  assert.equal(new Set(LOCAL_MODELS.map(model => model.id)).size, LOCAL_MODELS.length);
  assert.equal(new Set(LOCAL_MODELS.map(model => model.fileName)).size, LOCAL_MODELS.length);
});

test("the current model is the newest, the first of the catalog", () => {
  assert.equal(CURRENT_LOCAL_MODEL, LOCAL_MODELS[0]);
});

test("the installed model is the newest whose file is on this PC, or none", () => {
  function installedAmong(present: readonly LocalModel[]) {
    return installedModelIn({
      catalog: CATALOG,
      isPresent: model => present.includes(model)
    });
  }

  assert.equal(installedAmong([OLDER, NEWER]), NEWER);
  assert.equal(installedAmong([OLDER]), OLDER);
  assert.equal(installedAmong([]), null);
});

test("an older installed model is offered the update, and writes until then", () => {
  const outdated = stateWith({
    installed: OLDER,
    latest: NEWER
  });
  assert.ok(isUpdateOffered(outdated));
  assert.equal(localModelOf(outdated), OLDER);

  const current = stateWith({
    installed: NEWER,
    latest: NEWER
  });
  assert.ok(!isUpdateOffered(current));

  const missing = stateWith({
    installed: null,
    latest: NEWER
  });
  assert.ok(!isUpdateOffered(missing));
  assert.equal(localModelOf(missing), NEWER);
});

test("a download's size reads in gigabytes", () => {
  assert.equal(sizeLabelOf(3_349_516_256), "3.3 GB");
});

test("the stored gemma writer still loads, as the model on this PC, while the window sends only new values", () => {
  assert.equal(storedSummarySourceSchema.parse("gemma"), SummarySource.LOCAL);
  assert.equal(storedSummarySourceSchema.parse(SummarySource.COPILOT), SummarySource.COPILOT);
  assert.ok(!summarySourceSchema.safeParse("gemma").success);
});
