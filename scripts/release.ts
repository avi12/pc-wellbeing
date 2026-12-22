import { copyFile, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { createRelease } from "winui-svelte/updater";
import { buildApp } from "winui-svelte/vite";

import config from "#root/winui.config.ts";
import { EXECUTABLE_NAME, PRODUCT_ID, PRODUCT_NAME } from "#src/core/release/product.ts";
import { ICON_FILE } from "#src/core/release/product.ts";
import { RELEASE_NAME, VERSION_FILE } from "#src/core/release/release.ts";
import { z } from "#src/core/zod.ts";

import { buildSetupProgram } from "./release/setup-program.ts";
import { buildSingleExecutable } from "./release/single-executable.ts";

// Builds what a GitHub release uploads, into release/upload: the setup program, the update zip and releases.json.
// `bun run release` ships the Windows App SDK inside the app (it needs `winapp restore` once, for the runtime package);
// `bun run release --dry-run` skips that, for a quick check that every step runs

const ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT = path.join(ROOT, "release");
const APP_FOLDER = path.join(OUTPUT, "app");
const UPLOAD_FOLDER = path.join(OUTPUT, "upload");
const WORK_FOLDER = path.join(OUTPUT, "work");
// The node.exe copy that buildApp writes for a self-contained app; it becomes the app's own program
const RUNTIME_COPY = "node-runtime.exe";
const TAG_PREFIX = "v";

const packageSchema = z.object({
  version: z.string().min(1)
});

const { values } = parseArgs({
  options: {
    "dry-run": {
      type: "boolean"
    }
  }
});
const IS_DRY_RUN = values["dry-run"] === true;
const { version } = packageSchema.parse(JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8")));
const tag = process.env["GITHUB_REF_NAME"];
const IS_TAG_MISMATCH = tag !== undefined && tag.startsWith(TAG_PREFIX) && tag !== `${TAG_PREFIX}${version}`;
if (IS_TAG_MISMATCH) {
  throw new Error(`The tag ${tag} does not match package.json's version ${version}`);
}

await rm(OUTPUT, {
  recursive: true,
  force: true
});
await buildApp({
  ...config.build,
  root: ROOT,
  outDirectory: APP_FOLDER,
  appId: config.manifest?.id,
  ...(config.vite !== undefined && {
    config: config.vite
  }),
  ...(!IS_DRY_RUN && {
    selfContained: {
      executableName: RUNTIME_COPY
    }
  })
});
await config.hooks?.["build:done"]?.({
  root: ROOT,
  outDirectory: APP_FOLDER
});
await copyFile(path.join(ROOT, "assets", ICON_FILE), path.join(APP_FOLDER, ICON_FILE));
await writeFile(path.join(APP_FOLDER, VERSION_FILE), JSON.stringify({ version }));

const runtimeCopy = path.join(APP_FOLDER, RUNTIME_COPY);
await buildSingleExecutable({
  node: IS_DRY_RUN ? process.execPath : runtimeCopy,
  output: path.join(APP_FOLDER, EXECUTABLE_NAME),
  workFolder: OUTPUT
});
await rm(runtimeCopy, {
  force: true
});

const release = await createRelease({
  appDirectory: APP_FOLDER,
  name: RELEASE_NAME,
  version,
  outputDirectory: UPLOAD_FOLDER
});
await buildSetupProgram({
  zip: path.join(UPLOAD_FOLDER, release.file),
  programName: EXECUTABLE_NAME,
  target: path.join(UPLOAD_FOLDER, `${PRODUCT_ID}-Setup-${version}.exe`),
  title: `${PRODUCT_NAME} setup`,
  workFolder: WORK_FOLDER
});
process.stdout.write(`${PRODUCT_NAME} ${version}${IS_DRY_RUN ? " (dry run)" : ""} is in ${UPLOAD_FOLDER}\n`);
