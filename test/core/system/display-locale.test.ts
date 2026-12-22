import assert from "node:assert/strict";
import { test } from "node:test";

import { displayLocaleOf } from "#src/core/system/display-locale.ts";

test("dates follow the region while the words stay English", () => {
  assert.equal(displayLocaleOf("he-IL"), "en-IL");
  assert.equal(displayLocaleOf("en-GB"), "en-GB");
  assert.equal(displayLocaleOf("de-DE"), "en-DE");
});

test("a locale without a region falls back to its likely one", () => {
  assert.equal(displayLocaleOf("fr"), "en-FR");
});
