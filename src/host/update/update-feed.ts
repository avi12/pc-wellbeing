import { Updater } from "winui-svelte/updater";

import { EXECUTABLE_NAME } from "#src/core/product.ts";
import { FEED_URL } from "#src/core/release.ts";

/** The installed copy's side of the update feed: find and unpack a newer version, start it, tidy old ones */
export function createUpdateFeed({ root, version }: { root: string; version: string }) {
  const updater = new Updater({
    root,
    feedUrl: FEED_URL,
    currentVersion: version,
    executable: EXECUTABLE_NAME
  });
  return {
    /** Downloads and unpacks a newer version beside this one; its version, or undefined when this one is the newest */
    async stageNewer() {
      const release = await updater.update();
      return release?.version;
    },
    /** Starts an unpacked version, detached; call it once this process has let go of the single instance */
    start(newVersion: string) {
      updater.restart({
        version: newVersion
      });
    },
    /** Deletes the versions that are neither running nor the newest, and downloaded zips */
    prune: () => updater.prune()
  };
}
