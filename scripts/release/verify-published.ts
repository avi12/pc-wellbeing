import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { fetchFeed } from "winui-svelte/updater";

import { FEED_URL, feedUrlOfTag, isSoundRelease } from "#src/core/release/release.ts";
import { z } from "#src/core/zod.ts";

// Runs after a release's files are uploaded: reads them back the way an installed copy does, so a tag never ships a
// feed the updater refuses. The tagged release's feed must list this version with a sound digest, its zip must match
// that digest and size, and the latest release's feed, the one installed copies read, must be this release's

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const packageSchema = z.object({
  version: z.string().min(1)
});

const tag = z.string().min(1).parse(process.env["GITHUB_REF_NAME"]);
const { version } = packageSchema.parse(JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8")));

const feedUrl = feedUrlOfTag(tag);
const release = (await fetchFeed({ url: feedUrl })).releases.find(listed => listed.version === version);
if (release === undefined) {
  throw new Error(`${feedUrl} does not list ${version}`);
}

if (!isSoundRelease(release)) {
  throw new Error(
    `${feedUrl} lists ${version} without a plain zip name, a size and a SHA-256, so no copy would take it`
  );
}

const response = await fetch(new URL(release.file, feedUrl));
if (!response.ok) {
  throw new Error(`${release.file} answered HTTP ${response.status}`);
}

const zip = new Uint8Array(await response.arrayBuffer());
const digest = createHash("sha256").update(zip).digest("hex");
const IS_INTACT = zip.byteLength === release.size && digest === release.sha256;
if (!IS_INTACT) {
  throw new Error(
    `${release.file} is ${zip.byteLength} bytes with SHA-256 ${digest}; the feed says ${release.size} and ${release.sha256}`
  );
}

const latest = (await fetchFeed({ url: FEED_URL })).releases.map(listed => listed.version);
if (!latest.includes(version)) {
  throw new Error(`${FEED_URL} lists ${latest.join(", ")}, not ${version}: installed copies will not see this release`);
}

process.stdout.write(
  `${tag}: the feed lists ${release.file}, ${release.size} bytes, SHA-256 ${release.sha256}, and the download matches\n`
);
