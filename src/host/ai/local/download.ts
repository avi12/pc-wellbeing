import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { rename, rm, stat } from "node:fs/promises";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

import type { RemoteFile } from "#src/core/ai-model/local-models.ts";

const HTTP_PARTIAL_CONTENT = 206;

async function sizeOf(filePath: string) {
  try {
    const { size } = await stat(filePath);
    return size;
  } catch {
    return 0;
  }
}

async function sha256Of(filePath: string) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(filePath), hash);
  return hash.digest("hex");
}

async function fetchInto({
  url,
  target,
  from,
  onProgress,
  signal
}: {
  url: string;
  target: string;
  from: number;
  onProgress(received: number): void;
  signal: AbortSignal;
}) {
  const response = await fetch(url, {
    headers: from === 0 ? {} : { range: `bytes=${from}-` },
    signal
  });
  const { body, ok: isOk, status } = response;
  if (!isOk || body === null) {
    throw new Error(`the server answered ${status}`);
  }

  const isResumed = status === HTTP_PARTIAL_CONTENT;
  let received = isResumed ? from : 0;
  const counter = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      received += chunk.length;
      onProgress(received);
      done(null, chunk);
    }
  });
  await pipeline(body, counter, createWriteStream(target, { flags: isResumed ? "a" : "w" }), { signal });
}

/** Downloads a file next to `target`, goes on where a stopped download left off, and moves it into place only when its checksum matches */
export async function downloadVerified({
  file,
  target,
  onProgress,
  signal
}: {
  file: RemoteFile;
  target: string;
  onProgress(received: number): void;
  signal: AbortSignal;
}) {
  const partial = `${target}.partial`;
  const present = await sizeOf(partial);
  if (present < file.bytes) {
    await fetchInto({
      url: file.url,
      target: partial,
      from: present,
      onProgress,
      signal
    });
  }

  if ((await sha256Of(partial)) !== file.sha256) {
    await rm(partial, { force: true });
    throw new Error("the downloaded file is damaged; try again");
  }

  await rename(partial, target);
}
