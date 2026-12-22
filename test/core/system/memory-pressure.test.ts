import assert from "node:assert/strict";
import { test } from "node:test";

import { CacheAction, decideCaching } from "#src/core/system/memory-pressure.ts";

const MEGABYTE = 1024 * 1024;
const TOTAL = 16_384 * MEGABYTE;
const PLENTY = {
  freeBytes: 8192 * MEGABYTE,
  totalBytes: TOTAL,
  processBytes: 200 * MEGABYTE
};

test("plenty of memory keeps the caches", () => {
  assert.deepEqual(
    decideCaching({
      reading: PLENTY,
      isLowSoFar: false
    }),
    {
      isLow: false,
      action: CacheAction.KEEP
    }
  );
});

test("memory running low drops the caches once, then pauses them while it stays low", () => {
  const cases = [
    {
      freeBytes: 400 * MEGABYTE,
      processBytes: 200 * MEGABYTE
    },
    {
      freeBytes: 8192 * MEGABYTE,
      processBytes: 1100 * MEGABYTE
    },
    {
      freeBytes: TOTAL * 0.05,
      processBytes: 200 * MEGABYTE
    }
  ];
  for (const low of cases) {
    const reading = {
      ...low,
      totalBytes: TOTAL
    };
    assert.deepEqual(
      decideCaching({
        reading,
        isLowSoFar: false
      }),
      {
        isLow: true,
        action: CacheAction.DROP
      }
    );
    assert.deepEqual(
      decideCaching({
        reading,
        isLowSoFar: true
      }),
      {
        isLow: true,
        action: CacheAction.PAUSE
      }
    );
  }
});

test("memory counts as recovered only past a margin, so a reading near the line does not flap", () => {
  const nearLine = {
    ...PLENTY,
    freeBytes: TOTAL * 0.1
  };
  assert.equal(
    decideCaching({
      reading: nearLine,
      isLowSoFar: false
    }).isLow,
    false,
    "not low on the way down"
  );
  assert.deepEqual(
    decideCaching({
      reading: nearLine,
      isLowSoFar: true
    }),
    {
      isLow: true,
      action: CacheAction.PAUSE
    }
  );
  assert.deepEqual(
    decideCaching({
      reading: PLENTY,
      isLowSoFar: true
    }),
    {
      isLow: false,
      action: CacheAction.KEEP
    }
  );
});
