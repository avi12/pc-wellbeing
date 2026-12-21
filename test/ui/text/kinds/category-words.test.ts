import assert from "node:assert/strict";
import { test } from "node:test";

import { Category } from "#src/core/categories/category.ts";
import { categoryLabel } from "#src/ui/text/kinds/category-words.ts";

test("a category reads as its name, and unknown as uncategorized", () => {
  assert.equal(categoryLabel(Category.GAMING), "Gaming");
  assert.equal(categoryLabel(Category.UNKNOWN), "Uncategorized");
});
