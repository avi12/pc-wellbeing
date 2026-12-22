import path from "node:path";

import { sha256Schema } from "#src/core/ai-model/local-models.ts";

import { EXECUTABLE_NAME, PRODUCT_ID, SOURCE_REPOSITORY } from "./product.ts";

/** The base name of each release's zip and of its setup program */
export const RELEASE_NAME = "pc-wellbeing";
/** The file beside the built app that names the version it is, written when a release is built */
export const VERSION_FILE = "release.json";
/** The file name of the update feed every release publishes beside its zip */
const FEED_FILE = "releases.json";
const RELEASES_URL = `https://github.com/${SOURCE_REPOSITORY}/releases`;
/** The update feed: the newest GitHub release's `releases.json`, whose zips sit beside it */
export const FEED_URL = `${RELEASES_URL}/latest/download/${FEED_FILE}`;

/** Where one tagged release's feed is published, for checking a release once it is up */
export function feedUrlOfTag(tag: string) {
  return `${RELEASES_URL}/download/${tag}/${FEED_FILE}`;
}

/**
 * The file that marks an installed version which failed to start after an update, so it is never started or offered
 * again; the same name winui-svelte's launcher writes
 */
export const BAD_VERSION_MARKER = ".bad-version";

const VERSION_FOLDER = /^app-(?<version>\d+\.\d+\.\d+(?:-[\w.]+)?)$/v;
const PROGRAMS_FOLDER = "Programs";

/** Where versions are installed for the current user: `%LOCALAPPDATA%\Programs\PcWellbeing`, apart from the usage data */
export function installRootIn(localAppData: string) {
  return path.join(localAppData, PROGRAMS_FOLDER, PRODUCT_ID);
}

/** The folder one version is installed into */
export function versionFolderOf({ root, version }: { root: string; version: string }) {
  return path.join(root, `app-${version}`);
}

/** The program that starts one installed version */
export function executableOf({ root, version }: { root: string; version: string }) {
  return path.join(
    versionFolderOf({
      root,
      version
    }),
    EXECUTABLE_NAME
  );
}

/** The install root and version when the app runs from an installed `app-x.y.z` folder; undefined for a dev or portable run */
export function installationOf(appFolder: string) {
  const version = VERSION_FOLDER.exec(path.basename(appFolder))?.groups?.["version"];
  const isInstalled = version !== undefined;
  return isInstalled
    ? {
        root: path.dirname(appFolder),
        version
      }
    : undefined;
}

// A zip beside the feed: no folder, and no leading dot, so no way out of the downloads folder
const PLAIN_ZIP = /^[\w\-][\w.\-]*\.zip$/v;

/** What the feed says of one release */
interface FeedRelease {
  version: string;
  file: string;
  sha256: string;
  size: number;
}

/**
 * Whether a release in the feed can be downloaded at all: a plain zip name beside the feed, a whole positive size and
 * a lower-case SHA-256 the download is checked against. A release without one is never offered
 */
export function isSoundRelease({ file, sha256, size }: FeedRelease) {
  return PLAIN_ZIP.test(file) && sha256Schema.safeParse(sha256).success && Number.isSafeInteger(size) && size > 0;
}

/** The release worth downloading: a sound one that is not a version which already failed to start here */
export function offeredRelease<Release extends FeedRelease>({
  release,
  isBad
}: {
  release: Release | undefined;
  isBad(version: string): boolean;
}) {
  const isOffered = release !== undefined && isSoundRelease(release) && !isBad(release.version);
  return isOffered ? release : undefined;
}
