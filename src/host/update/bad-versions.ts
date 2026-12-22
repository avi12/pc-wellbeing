import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";

import { BAD_VERSION_MARKER, versionFolderOf } from "#src/core/release/release.ts";

/** Whether an installed version failed to start after an update */
export function isBadVersion({ root, version }: { root: string; version: string }) {
  return existsSync(
    path.join(
      versionFolderOf({
        root,
        version
      }),
      BAD_VERSION_MARKER
    )
  );
}

/** Marks an installed version that failed to start, so it is neither started nor downloaded again */
export function markBadVersion({ root, version }: { root: string; version: string }) {
  writeFileSync(
    path.join(
      versionFolderOf({
        root,
        version
      }),
      BAD_VERSION_MARKER
    ),
    ""
  );
}
