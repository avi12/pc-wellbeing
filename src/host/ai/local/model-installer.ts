import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { CURRENT_LOCAL_MODEL, installedModelIn, LOCAL_MODELS } from "#src/core/local-models.ts";
import { ModelStatus, percentSchema } from "#src/core/model-status.ts";
import type { ModelState } from "#src/core/model-status.ts";

import { downloadVerified } from "./download.ts";
import { RUNNER } from "./model-assets.ts";
import type { ModelPaths } from "./model-assets.ts";

const TOTAL_BYTES = RUNNER.bytes + CURRENT_LOCAL_MODEL.bytes;
const PERCENT = 100;

async function unpackRunner(paths: ModelPaths) {
  const unpacking = `${paths.runnerFolder}.partial`;
  await rm(unpacking, {
    recursive: true,
    force: true
  });
  await mkdir(unpacking, { recursive: true });
  const tar = path.join(process.env["SystemRoot"] ?? String.raw`C:\Windows`, "System32", "tar.exe");
  await promisify(execFile)(tar, ["-xf", paths.runnerArchive, "-C", unpacking], { windowsHide: true });
  await rename(unpacking, paths.runnerFolder);
  await rm(paths.runnerArchive, { force: true });
}

/** Deletes the catalog's other models, and what is left of their downloads, once the current one is in place */
async function removeOlderModels(paths: ModelPaths) {
  for (const model of LOCAL_MODELS) {
    if (model.id === CURRENT_LOCAL_MODEL.id) {
      continue;
    }

    const file = paths.modelFileOf(model);
    await rm(file, { force: true });
    await rm(`${file}.partial`, { force: true });
  }
}

/**
 * Brings the current model to the PC when the user asks for it, and tells how
 * far it is. An older model keeps writing until the current one is verified
 */
export function createModelInstaller({ paths, onChange }: { paths: ModelPaths; onChange(): void }) {
  let controller: AbortController | null = null;
  let percent = percentSchema.parse(0);
  let message: string | null = null;

  /** The newest model of the catalog that can run on this PC, or null when none can */
  function installed() {
    if (!existsSync(paths.server)) {
      return null;
    }

    return installedModelIn({
      catalog: LOCAL_MODELS,
      isPresent: model => existsSync(paths.modelFileOf(model))
    });
  }

  function isReady() {
    return installed() !== null;
  }

  function showProgress(received: number) {
    // A server that sends more than it said stops at the whole
    const next = percentSchema.parse(Math.min(PERCENT, Math.floor((received / TOTAL_BYTES) * PERCENT)));
    if (next !== percent) {
      percent = next;
      onChange();
    }
  }

  async function download(signal: AbortSignal) {
    await mkdir(paths.folder, { recursive: true });

    if (!existsSync(paths.server)) {
      await downloadVerified({
        file: RUNNER,
        target: paths.runnerArchive,
        onProgress: showProgress,
        signal
      });
      await unpackRunner(paths);
    }

    const target = paths.modelFileOf(CURRENT_LOCAL_MODEL);
    if (!existsSync(target)) {
      await downloadVerified({
        file: CURRENT_LOCAL_MODEL,
        target,
        onProgress: received => showProgress(RUNNER.bytes + received),
        signal
      });
    }

    await removeOlderModels(paths);
  }

  return {
    installed,
    isReady,
    /** Where the model stands; a failed update leaves the older one ready, with the failure in `message` */
    state() {
      const model = installed();
      if (controller !== null) {
        return {
          status: ModelStatus.DOWNLOADING,
          percent,
          message: null,
          installed: model,
          latest: CURRENT_LOCAL_MODEL
        } satisfies ModelState;
      }

      const missing = message === null ? ModelStatus.MISSING : ModelStatus.FAILED;
      const isInstalled = model !== null;
      return {
        status: isInstalled ? ModelStatus.READY : missing,
        percent,
        message,
        installed: model,
        latest: CURRENT_LOCAL_MODEL
      } satisfies ModelState;
    },
    /** Resolves to whether a model is ready; a failure is in `state` */
    async install() {
      if (controller !== null) {
        return false;
      }

      controller = new AbortController();
      const { signal } = controller;
      percent = percentSchema.parse(0);
      message = null;
      onChange();
      try {
        await download(signal);
      } catch (error) {
        message = signal.aborted ? null : String(error instanceof Error ? error.message : error);
      }
      controller = null;
      onChange();
      return isReady();
    },
    /** Stops a download; the next one goes on from there */
    cancel() {
      controller?.abort();
    }
  };
}

export type ModelInstaller = ReturnType<typeof createModelInstaller>;
