import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import type { ExecutablePath } from "#src/core/usage/app-id.ts";

const STORE_FOLDER = `${path.win32.sep}WindowsApps${path.win32.sep}`;
const MANIFEST = "AppxManifest.xml";
const RESOURCE_PREFIX = "ms-resource:";
/** The sizes a logo comes in, the one closest to an icon of 48 pixels first; the last is a logo in one size */
const LOGO_VARIANTS = [".targetsize-48", ".scale-100", ".scale-200", ""];

/** The folder of a store app's package, or null for any other app */
function packageFolderOf(executablePath: ExecutablePath) {
  const packageAt = executablePath.indexOf(STORE_FOLDER);
  if (packageAt === -1) {
    return null;
  }

  const nameAt = packageAt + STORE_FOLDER.length;
  const [packageName = ""] = executablePath.slice(nameAt).split(path.win32.sep);
  return path.win32.join(executablePath.slice(0, nameAt), packageName);
}

function readLogo(logoPath: string) {
  const { dir, name, ext } = path.win32.parse(logoPath);
  if (!existsSync(dir)) {
    return null;
  }

  const files = new Set(readdirSync(dir));
  const file = LOGO_VARIANTS.map(variant => `${name}${variant}${ext}`).find(candidate => files.has(candidate));
  return file === undefined ? null : readFileSync(path.win32.join(dir, file));
}

/** The name and logo a store app's manifest gives it; null for what it does not say plainly */
export function readStoreApp(executablePath: ExecutablePath) {
  const folder = packageFolderOf(executablePath);
  const manifestPath = path.win32.join(folder ?? "", MANIFEST);
  const isManifestMissing = folder === null || !existsSync(manifestPath);
  if (isManifestMissing) {
    return {
      name: null,
      icon: null
    };
  }

  const manifest = readFileSync(manifestPath, "utf8");
  const name = /<DisplayName>([^<]+)<\/DisplayName>/u.exec(manifest)?.[1];
  const logo = /Square44x44Logo="([^"]+)"/u.exec(manifest)?.[1];
  const isPlainName = name !== undefined && !name.startsWith(RESOURCE_PREFIX);
  return {
    name: isPlainName ? name : null,
    icon: logo === undefined ? null : readLogo(path.win32.join(folder, logo))
  };
}
