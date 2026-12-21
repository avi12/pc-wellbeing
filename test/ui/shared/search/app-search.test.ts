import assert from "node:assert/strict";
import { test } from "node:test";

import { Category } from "#src/core/categories/category.ts";
import { wordsSchema } from "#src/core/insights/summary.ts";
import { searchApps } from "#src/ui/shared/search/app-search.ts";

const LIMIT = 20;

const EDGE = {
  name: wordsSchema.parse("Microsoft Edge"),
  category: Category.BROWSER
};
const DISCORD = {
  name: wordsSchema.parse("Discord"),
  category: Category.SOCIAL
};
const TERMINAL = {
  name: wordsSchema.parse("Windows Terminal"),
  category: Category.DEVELOPMENT
};
const APPS = [EDGE, DISCORD, TERMINAL];

test("an empty search lists the most used apps, up to the page's limit", () => {
  const many = Array.from({ length: LIMIT + 5 }, () => DISCORD);
  assert.equal(
    searchApps({
      apps: many,
      query: "  ",
      limit: LIMIT
    }).length,
    LIMIT
  );
});

test("a search matches the name or the category, ignoring case, and keeps the order", () => {
  assert.deepEqual(
    searchApps({
      apps: APPS,
      query: "DISC",
      limit: LIMIT
    }),
    [DISCORD]
  );
  assert.deepEqual(
    searchApps({
      apps: APPS,
      query: "browser",
      limit: LIMIT
    }),
    [EDGE]
  );
  assert.deepEqual(
    searchApps({
      apps: APPS,
      query: "o",
      limit: LIMIT
    }),
    APPS
  );
});

test("every word must match, and a search that matches nothing lists nothing", () => {
  assert.deepEqual(
    searchApps({
      apps: APPS,
      query: "windows dev",
      limit: LIMIT
    }),
    [TERMINAL]
  );
  assert.deepEqual(
    searchApps({
      apps: APPS,
      query: "spotify",
      limit: LIMIT
    }),
    []
  );
});
