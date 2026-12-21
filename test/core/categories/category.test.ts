import assert from "node:assert/strict";
import { test } from "node:test";

import { Category, FOCUS_CATEGORIES, UNNAMED_CATEGORIES, VAGUE_CATEGORIES } from "#src/core/categories/category.ts";

test("the sets of categories come from each category's entry", () => {
  assert.deepEqual([...VAGUE_CATEGORIES], [Category.TOOLS, Category.UNKNOWN]);
  assert.deepEqual([...UNNAMED_CATEGORIES], [Category.UNKNOWN]);
});

test("the focus categories run from the one people most want less of", () => {
  assert.deepEqual(FOCUS_CATEGORIES, [
    Category.SOCIAL,
    Category.ENTERTAINMENT,
    Category.VIDEO,
    Category.BROWSER,
    Category.GAMING,
    Category.SHOPPING,
    Category.NEWS
  ]);
});
