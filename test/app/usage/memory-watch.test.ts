import assert from "node:assert/strict";
import { test } from "node:test";

import { createCacheRegistry } from "#src/app/usage/finished-days.ts";
import { createMemoryWatch } from "#src/app/usage/memory-watch.ts";

const MEGABYTE = 1024 * 1024;
const TOTAL = 16_384 * MEGABYTE;

test("every registered cache empties when memory runs low, and fills again once it recovers", () => {
  const caches = createCacheRegistry();
  const first = new Map([["a", 1]]);
  const second = new Map([["b", 2]]);
  caches.register(first);
  caches.register(second);
  let freeBytes = 8192 * MEGABYTE;
  const watch = createMemoryWatch({
    caches,
    read: () => ({
      freeBytes,
      totalBytes: TOTAL,
      processBytes: 200 * MEGABYTE
    })
  });

  watch.check();
  assert.equal(first.size + second.size, 2, "kept while memory is plenty");
  assert.equal(caches.isPaused(), false);

  freeBytes = 300 * MEGABYTE;
  watch.check();
  assert.equal(first.size + second.size, 0, "both emptied");
  assert.equal(caches.isPaused(), true);

  first.set("a", 1);
  watch.check();
  assert.equal(first.size, 1, "dropped once, not on every look");
  assert.equal(caches.isPaused(), true);

  freeBytes = 8192 * MEGABYTE;
  watch.check();
  assert.equal(caches.isPaused(), false);
});
