const BYTES_PER_MB = 1024 * 1024;

/** What the caches of worked-out past data do after a look at memory */
export const CacheAction = {
  /** Keep what is cached, and cache what is worked out */
  KEEP: "keep",
  /** Memory just ran low: let go of everything cached, and cache nothing more */
  DROP: "drop",
  /** Memory is still low: cache nothing more */
  PAUSE: "pause"
} as const;
export type CacheAction = (typeof CacheAction)[keyof typeof CacheAction];

/** How much memory the machine and this process have, in bytes */
export interface MemoryReading {
  freeBytes: number;
  totalBytes: number;
  /** What this process holds in physical memory */
  processBytes: number;
}

/** Where memory counts as low, and where it counts as enough again */
interface Limits {
  /** The least free memory, as a share of all of it */
  freeShare: number;
  /** The least free memory, in bytes, for a machine with a lot of memory */
  freeBytes: number;
  /** The most this process may hold */
  processBytes: number;
}

/** Below any of these, memory is low */
const LOW: Limits = {
  freeShare: 0.08,
  freeBytes: 512 * BYTES_PER_MB,
  processBytes: 1024 * BYTES_PER_MB
};

/** Memory is enough again only past all of these, a margin over `LOW`, so a reading near the line does not flap */
const RECOVERED: Limits = {
  freeShare: 0.12,
  freeBytes: 768 * BYTES_PER_MB,
  processBytes: 768 * BYTES_PER_MB
};

/** Whether a reading is on the safe side of every one of `limits` */
function isClearOf({ reading, limits }: { reading: MemoryReading; limits: Limits }) {
  return (
    reading.freeBytes >= reading.totalBytes * limits.freeShare &&
    reading.freeBytes >= limits.freeBytes &&
    reading.processBytes <= limits.processBytes
  );
}

/**
 * Whether memory is low after `reading`, and what the caches do about it. Low starts below `LOW` and lasts until
 * the reading clears `RECOVERED`
 */
export function decideCaching({ reading, isLowSoFar }: { reading: MemoryReading; isLowSoFar: boolean }) {
  const isLow = !isClearOf({
    reading,
    limits: isLowSoFar ? RECOVERED : LOW
  });
  if (!isLow) {
    return {
      isLow,
      action: CacheAction.KEEP
    };
  }

  return {
    isLow,
    action: isLowSoFar ? CacheAction.PAUSE : CacheAction.DROP
  };
}
