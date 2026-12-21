import path from "node:path";

import { EXECUTABLE_NAME, PRODUCT_ID, SOURCE_REPOSITORY } from "./product.ts";

/** The base name of each release's zip and of its setup program */
export const RELEASE_NAME = "pc-wellbeing";
/** The file beside the built app that names the version it is, written when a release is built */
export const VERSION_FILE = "release.json";
/** The update feed: the newest GitHub release's `releases.json`, whose zips sit beside it */
export const FEED_URL = `https://github.com/${SOURCE_REPOSITORY}/releases/latest/download/releases.json`;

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
