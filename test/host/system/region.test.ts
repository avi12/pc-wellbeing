import assert from "node:assert/strict";
import { test } from "node:test";

import { createRegion } from "#src/host/system/region.ts";

function fakeRegistry(values: Map<string, string>) {
  return {
    readString: ({ name }: { key: string; name: string }) => values.get(name)
  };
}

test("a region change is seen on the next refresh, and the rules handed out follow it", () => {
  const values = new Map([["LocaleName", "en-US"]]);
  const region = createRegion(fakeRegistry(values));
  const { rules } = region;
  assert.equal(region.displayLocale(), "en-US");
  assert.equal(rules.firstDay, 0);
  assert.equal(region.refresh(), false);

  values.set("LocaleName", "en-GB");
  assert.equal(region.refresh(), true);
  assert.equal(region.displayLocale(), "en-GB");
  assert.equal(rules.firstDay, 1);
});
