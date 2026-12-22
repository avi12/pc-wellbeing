import { freemem, totalmem } from "node:os";

import type { MemoryReading } from "#src/core/system/memory-pressure.ts";

/**
 * The machine's free and total memory and what this process holds. libuv reads them from the system in one call each,
 * cheap enough for any timer; winui-svelte offers no low memory notice to a plain Node process
 */
export function readMemory() {
  return {
    freeBytes: freemem(),
    totalBytes: totalmem(),
    processBytes: process.memoryUsage.rss()
  } satisfies MemoryReading;
}
