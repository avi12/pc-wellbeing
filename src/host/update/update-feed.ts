import { Updater } from "winui-svelte/updater";
import type { Release } from "winui-svelte/updater";

import { MINUTE_MS } from "#src/core/duration.ts";
import { EXECUTABLE_NAME } from "#src/core/release/product.ts";
import { FEED_URL, offeredRelease } from "#src/core/release/release.ts";
import { isBadVersion } from "#src/host/update/bad-versions.ts";

const HTTP_NOT_FOUND = 404;
// A slow line still finishes a zip; a stalled one gives up and is tried again later
const REQUEST_TIMEOUT_MS = 10 * MINUTE_MS;
// "bytes <start>-<end>/<total>": where a resumed download carries on from
const RANGE_START = /^bytes (?<start>\d+)-/v;
const EMPTY_FEED = JSON.stringify({ releases: [] });

function rangeStartOf(response: Response) {
  const start = RANGE_START.exec(response.headers.get("content-range") ?? "")?.groups?.["start"];
  return start === undefined ? 0 : Number(start);
}

/** A body that reports how many bytes of the whole file have arrived, counting a resumed download's start */
function countedBody({ response, onBytes }: { response: Response; onBytes(received: number): void }) {
  let received = rangeStartOf(response);
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      received += chunk.byteLength;
      onBytes(received);
      controller.enqueue(chunk);
    }
  });
  return new Response(response.body?.pipeThrough(counter) ?? null, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

/**
 * The installed copy's side of the update feed: find a newer version, download it with its progress, check it against
 * the size and SHA-256 the feed lists and unpack it beside this one; start it; tidy old ones
 */
export function createUpdateFeed({
  root,
  version,
  onBytes
}: {
  root: string;
  version: string;
  /** Bytes of the zip downloaded so far */
  onBytes(received: number): void;
}) {
  // fetch's own signature, which the updater calls it with
  async function fetchWithProgress(...request: Parameters<typeof fetch>) {
    const [input, init] = request;
    const response = await fetch(input, {
      ...init,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    const isFeed = String(input) === FEED_URL;
    if (!isFeed) {
      return countedBody({
        response,
        onBytes
      });
    }

    // The newest release predates the feed: nothing to offer, rather than a failure
    const isMissing = response.status === HTTP_NOT_FOUND;
    return isMissing ? new Response(EMPTY_FEED) : response;
  }

  const updater = new Updater({
    root,
    feedUrl: FEED_URL,
    currentVersion: version,
    executable: EXECUTABLE_NAME,
    fetch: fetchWithProgress
  });
  return {
    /** A newer, sound release this PC has not seen fail, or undefined */
    async findNewer() {
      return offeredRelease({
        release: await updater.checkForUpdate(),
        isBad: badVersion =>
          isBadVersion({
            root,
            version: badVersion
          })
      });
    },
    /** Downloads, verifies and unpacks a release beside this version; a damaged download throws and is deleted */
    async stage(release: Release) {
      await updater.stage(release);
    },
    /** Deletes the versions that are neither running nor the newest, and downloaded zips */
    prune: () => updater.prune()
  };
}
