import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { ModelStatus, percentSchema } from "#src/core/model-status.ts";
import type { ModelState } from "#src/core/model-status.ts";

import { downloadVerified } from "./download.ts";
import { MODEL, RUNNER } from "./model-assets.ts";
import type { ModelPaths } from "./model-assets.ts";

const TOTAL_BYTES = RUNNER.bytes + MODEL.bytes;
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

/** Brings the model to the PC when the user asks for it, and tells how far it is */
export function createModelInstaller({ paths, onChange }: { paths: ModelPaths; onChange(): void }) {
  let controller: AbortController | null = null;
  let percent = percentSchema.parse(0);
  let message: string | null = null;

  function isReady() {
    return existsSync(paths.server) && existsSync(paths.model);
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

    if (!existsSync(paths.model)) {
      await downloadVerified({
        file: MODEL,
        target: paths.model,
        onProgress: received => showProgress(RUNNER.bytes + received),
        signal
      });
    }
  }

  return {
    isReady,
    state() {
      if (controller !== null) {
        return {
          status: ModelStatus.DOWNLOADING,
          percent,
          message: null
        } satisfies ModelState;
      }

      const missing = message === null ? ModelStatus.MISSING : ModelStatus.FAILED;
      return {
        status: isReady() ? ModelStatus.READY : missing,
        percent,
        message
      } satisfies ModelState;
    },
    /** Resolves to whether the model is ready; a failure is in `state` */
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
