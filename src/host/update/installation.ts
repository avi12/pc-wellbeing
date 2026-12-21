import { cp, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";

import { install, uninstall } from "winui-svelte/updater";

import { PRODUCT_ID, PRODUCT_NAME } from "#src/core/product.ts";
import { executableOf, VERSION_FILE, versionFolderOf } from "#src/core/release.ts";
import { z } from "#src/core/zod.ts";

/** The icon the release build copies beside the app, shown in Add or remove programs */
export const ICON_FILE = "icon.ico";

const STAGING_SUFFIX = ".staging";
const versionFileSchema = z.object({
  version: z.string().min(1)
});

/** The version a release build wrote beside the app; undefined for a build that is not a release */
export async function releaseVersionOf(appFolder: string) {
  const text = await readFile(path.join(appFolder, VERSION_FILE), "utf8").catch(() => undefined);
  return text === undefined ? undefined : versionFileSchema.parse(JSON.parse(text)).version;
}

/** Lists the app in Add or remove programs and the Start menu, pointing at one installed version; safe to repeat */
export function registerInstall({ root, version }: { root: string; version: string }) {
  install({
    id: PRODUCT_ID,
    displayName: PRODUCT_NAME,
    publisher: PRODUCT_NAME,
    version,
    root,
    launcher: executableOf({
      root,
      version
    }),
    iconPath: path.join(
      versionFolderOf({
        root,
        version
      }),
      ICON_FILE
    )
  });
}

/** Takes the app out of Add or remove programs and the Start menu and deletes the install root; the usage data stays */
export function removeInstall(root: string) {
  uninstall({
    id: PRODUCT_ID,
    displayName: PRODUCT_NAME,
    root
  });
}

/** Copies a running copy's folder into the install root as one version, renamed into place last so no half copy is ever used */
export async function copyIntoRoot({ appFolder, root, version }: { appFolder: string; root: string; version: string }) {
  const folder = versionFolderOf({
    root,
    version
  });
  const staging = `${folder}${STAGING_SUFFIX}`;
  await rm(staging, {
    recursive: true,
    force: true
  });
  await cp(appFolder, staging, {
    recursive: true
  });
  await rm(folder, {
    recursive: true,
    force: true
  });
  await rename(staging, folder);
}
