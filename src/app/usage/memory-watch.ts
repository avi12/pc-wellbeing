import { decideCaching } from "#src/core/system/memory-pressure.ts";
import type { MemoryReading } from "#src/core/system/memory-pressure.ts";

import type { CacheRegistry } from "./finished-days.ts";

/** Empties the caches when memory runs low, and lets them fill again once it has recovered */
export function createMemoryWatch({ caches, read }: { caches: CacheRegistry; read(): MemoryReading }) {
  let isLow = false;
  return {
    /** Looks at memory once; call it from a timer that runs anyway */
    check() {
      const decided = decideCaching({
        reading: read(),
        isLowSoFar: isLow
      });
      isLow = decided.isLow;
      caches.apply(decided.action);
    }
  };
}
