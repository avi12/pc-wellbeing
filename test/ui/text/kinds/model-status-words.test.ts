import assert from "node:assert/strict";
import { test } from "node:test";

import { MODEL_STATUSES, ModelStatus } from "#src/core/ai-model/model-status.ts";
import { installLabelOf, modelDescriptionOf } from "#src/ui/text/kinds/model-status-words.ts";

const FACTS = {
  shown: {
    name: "Gemma",
    description: "A small model"
  },
  latestName: "Gemma 2",
  size: "1 GB",
  message: "No network"
};

function describe(status: ModelStatus) {
  return modelDescriptionOf({
    status,
    facts: FACTS
  });
}

test("only a ready model writes, and only a running download shows its progress", () => {
  const writers = Object.values(ModelStatus).filter(status => MODEL_STATUSES[status].canWrite);
  const downloading = Object.values(ModelStatus).filter(status => MODEL_STATUSES[status].isDownloading);
  assert.deepEqual(writers, [ModelStatus.READY]);
  assert.deepEqual(downloading, [ModelStatus.DOWNLOADING]);
});

test("each status words its card: a failed download offers to try again and says why", () => {
  assert.equal(installLabelOf(ModelStatus.FAILED), "Try again");
  assert.equal(installLabelOf(ModelStatus.MISSING), "Download");
  assert.equal(describe(ModelStatus.FAILED), "The download stopped: No network");
  assert.match(describe(ModelStatus.READY), /^A small model\. Writes the summary on this PC/v);
  assert.equal(describe(ModelStatus.MISSING), describe(ModelStatus.DOWNLOADING));
  assert.match(describe(ModelStatus.MISSING), /^Downloads Gemma 2 once, 1 GB\./v);
});
